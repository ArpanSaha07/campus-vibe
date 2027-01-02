package com.campusvibe.event;

import com.campusvibe.common.Logs;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.exception.ResourceNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.S3Service;
import com.campusvibe.s3.StoredImageResponses;
import com.campusvibe.taxonomy.TaxonomyService;
import com.campusvibe.user.User;
import com.campusvibe.search.SearchLimits;
import com.campusvibe.search.SearchService;
import jakarta.validation.constraints.Size;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@RestController
@Validated // needed for constraints on @RequestParam, unlike @Valid on a body
@RequestMapping("/api/v1/events")
public class EventController {

    private static final Logger log = LoggerFactory.getLogger(EventController.class);

    private final EventService eventService;
    private final SearchService searchService;
    private final S3Service s3Service;
    private final MediaBucket mediaBucket;
    private final TaxonomyService taxonomyService;
    private final StoredImageResponses storedImages;
    private final NewEvents newEvents;

    public EventController(EventService eventService, SearchService searchService,
                           S3Service s3Service, MediaBucket mediaBucket,
                           TaxonomyService taxonomyService, StoredImageResponses storedImages,
                           NewEvents newEvents) {
        this.eventService = eventService;
        this.searchService = searchService;
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
        this.taxonomyService = taxonomyService;
        this.storedImages = storedImages;
        this.newEvents = newEvents;
    }

    /**
     * All events, one club's when organizerId is given, or only those that have
     * not ended when upcoming=true.
     *
     * A filter on the existing collection rather than a nested
     * /clubs/{id}/events route: the club dashboard used to fetch every event in
     * the system and filter client-side, which is the only thing this replaces.
     *
     * seriesId answers with the dates of one repeating event that are not over.
     *
     * upcoming is opt-in rather than the default because the manage Events page
     * lists a club's past events too (Arpan, 2026-09-15). The two filters do not
     * combine; the planner, the one caller of upcoming, never names a club.
     */
    @GetMapping
    public List<EventDTO> list(@RequestParam(required = false) String organizerId,
                               @RequestParam(required = false) UUID seriesId,
                               @RequestParam(defaultValue = "false") boolean upcoming) {
        if (seriesId != null) {
            return eventService.listSeries(seriesId);
        }
        if (upcoming) {
            return eventService.listUpcoming();
        }
        return organizerId == null || organizerId.isBlank()
                ? eventService.list()
                : eventService.listByOrganizer(organizerId);
    }

    @GetMapping("/search")
    public List<EventDTO> search(
            @RequestParam @Size(max = SearchLimits.MAX_QUERY_LENGTH) String q,
                                 @RequestParam(defaultValue = "20") int limit) {
        if (q == null || q.isBlank()) {
            return List.of();
        }
        return searchService.searchEvents(q.trim(), Math.clamp(limit, 1, 50));
    }

    @GetMapping("/{id}")
    public EventDTO get(@PathVariable Long id) {
        return eventService.get(id);
    }

    @GetMapping("/by-slug/{slug}")
    public EventDTO getBySlug(@PathVariable String slug) {
        return eventService.getBySlug(slug);
    }

    @PostMapping
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #request.organizerId())")
    public EventDTO create(@RequestBody EventCreateRequest request, Authentication authentication) {
        return eventService.createRepeating(newEvents.from(request), request.organizerId(),
                (User) authentication.getPrincipal(), request.dates());
    }

    /** Puts an event that is up on more dates, and answers with the event itself. */
    @PostMapping("/{id}/dates")
    @PreAuthorize("@clubPermissionService.canManageEvent(authentication, #id)")
    public EventDTO addDates(@PathVariable Long id, @RequestBody EventDatesRequest request,
                             Authentication authentication) {
        return eventService.addDates(id, request, (User) authentication.getPrincipal());
    }

    /**
     * Edits an event (CEM-10). Until this existed the only way to change one was
     * to delete and recreate it, which silently discarded every RSVP.
     *
     * <p>Guarded by {@code canManageEvent}, which resolves through the organizing
     * club: its owner, its admins and platform admins. Tags are checked against
     * both vocabularies before anything is written, exactly as on create.
     */
    @PutMapping("/{id}")
    @PreAuthorize("@clubPermissionService.canManageEvent(authentication, #id)")
    public EventDTO update(@PathVariable Long id, @RequestBody EventUpdateRequest request,
                           @RequestParam(defaultValue = "false") boolean following,
                           Authentication authentication) {
        return eventService.update(id, request,
                taxonomyService.requireKnownInterests(request.topics(), NewEvents.MAX_EVENT_TAGS, "topic"),
                taxonomyService.requireKnownEventFormats(request.formats(), NewEvents.MAX_EVENT_TAGS, "format"),
                following, (User) authentication.getPrincipal());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("@clubPermissionService.canManageEvent(authentication, #id)")
    public void delete(@PathVariable Long id, @RequestParam(defaultValue = "false") boolean following,
                       Authentication authentication) {
        eventService.delete(id, following, (User) authentication.getPrincipal());
    }

    /** Shows an event first on the homepage. Platform admins only: the club does not choose this. */
    @PutMapping("/{id}/homepage")
    @PreAuthorize("hasRole('ADMIN')")
    public EventDTO showOnHomepage(@PathVariable Long id) {
        return eventService.setPromoted(id, true);
    }

    @DeleteMapping("/{id}/homepage")
    @PreAuthorize("hasRole('ADMIN')")
    public EventDTO takeOffHomepage(@PathVariable Long id) {
        return eventService.setPromoted(id, false);
    }

    @PostMapping(path = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("@clubPermissionService.canManageEvent(authentication, #id)")
    public void uploadImages(@PathVariable Long id, @RequestPart("files") List<MultipartFile> files,
                             @RequestParam(defaultValue = "false") boolean following) throws IOException {
        // The cap is checked before anything is stored, so an upload that would
        // take the event past ten photos leaves no orphaned objects behind.
        if (eventService.imageCount(id) + files.size() > EventService.MAX_EVENT_IMAGES) {
            throw new RequestValidationException(
                    "An event can have up to %d photos".formatted(EventService.MAX_EVENT_IMAGES));
        }
        // Keys come from MediaKeys, never from the upload's filename (BUG-039).
        // Every file is checked before any is stored, so one refused file does
        // not leave the ones ahead of it uploaded and the request answering 400.
        List<byte[]> contents = new ArrayList<>();
        List<String> keys = new ArrayList<>();
        for (MultipartFile file : files) {
            byte[] bytes = file.getBytes();
            contents.add(bytes);
            keys.add(MediaKeys.eventImage(id, bytes));
        }
        for (int i = 0; i < keys.size(); i++) {
            s3Service.putObject(mediaBucket.name(), keys.get(i), contents.get(i));
        }
        eventService.addImages(id, keys, following);
    }

    /**
     * Removes one of an event's photos, by position, and returns the event.
     *
     * <p>By index, like the read, so a caller can only ever reach this event's
     * own photos. The row is updated first and the object deleted after that
     * commits (s3-media §19), and only a key under this event's own prefix is
     * ever deleted -- never an absolute URL a seeded row holds. A failed delete
     * is logged, not thrown: the photo is already gone from the page. The dates of
     * a repeating event share their photos, so the object stays while one shows it.
     */
    @DeleteMapping("/{id}/images/{index}")
    @PreAuthorize("@clubPermissionService.canManageEvent(authentication, #id)")
    public EventDTO deleteImage(@PathVariable Long id, @PathVariable int index) {
        String removed = eventService.removeImage(id, index);
        if (MediaKeys.belongsToEvent(removed, id) && !eventService.showsImage(removed)) {
            try {
                s3Service.deleteObject(mediaBucket.name(), removed);
            } catch (RuntimeException e) {
                log.warn("Could not delete removed photo {} of event {}; the object is orphaned",
                        Logs.safe(removed), id, e);
            }
        }
        return eventService.get(id);
    }

    /**
     * Makes one photo the event's banner by moving it to the first position.
     * The club's own choice, live on the event page at once (Arpan, 2026-09-15).
     */
    @PutMapping("/{id}/images/{index}/banner")
    @PreAuthorize("@clubPermissionService.canManageEvent(authentication, #id)")
    public EventDTO makeBanner(@PathVariable Long id, @PathVariable int index) {
        return eventService.makeBanner(id, index);
    }

    /**
     * One of an event's photos, as bytes, by position in {@code EventDTO.images}.
     *
     * <p>The read half of {@code uploadImages}, missing until 2026-09-12: an
     * uploaded photo was stored as an object key that nothing served, and the
     * frontend handed that key to next/image, which threw during render and
     * took down every page showing the event (BUG-042). The shape is the club
     * one, deliberately: by index, so a caller can only reach this event's own
     * images and never names a key (ADR-007), streamed through the API so the
     * bucket stays private (ADR-010).
     *
     * <p>Unauthenticated, like the event page. It falls under the
     * {@code GET /api/v1/events/**} permitAll matcher.
     *
     * <p>A banner is not a separate kind of stored object: it will be one of
     * these photos, chosen later and approved by the platform owner.
     */
    @GetMapping("/{id}/images/{index}")
    public ResponseEntity<byte[]> image(@PathVariable Long id, @PathVariable int index) {
        List<String> images = eventService.get(id).images();
        if (index < 0 || index >= images.size()) {
            throw new ResourceNotFoundException(
                    "Event [%d] has no image at position %d".formatted(id, index));
        }
        return storedImages.serve(images.get(index), "Event [%d]".formatted(id));
    }
}
