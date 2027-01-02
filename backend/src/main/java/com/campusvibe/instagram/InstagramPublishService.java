package com.campusvibe.instagram;

import com.campusvibe.club.Club;
import com.campusvibe.common.Logs;
import com.campusvibe.event.Event;
import com.campusvibe.event.EventDTO;
import com.campusvibe.event.EventDraftFields;
import com.campusvibe.event.EventDraftService;
import com.campusvibe.event.EventExtras;
import com.campusvibe.event.EventNote;
import com.campusvibe.event.EventRepository;
import com.campusvibe.event.EventService;
import com.campusvibe.event.EventSource;
import com.campusvibe.search.SearchIndexService;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.s3.S3Service;
import com.campusvibe.taxonomy.TaxonomyService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns a candidate into a public event, or into a draft for a person to
 * finish. Publishing has no human step: it goes through
 * {@link EventService#create}, so it gets the same validation and search
 * indexing as an event typed into the form, then the poster becomes its banner
 * and the event remembers its Instagram link.
 *
 * <p>The club is the one {@link InstagramClubMatcher} was certain of. This never
 * makes a club (ADR-042).
 *
 * <p>Idempotent and safe under concurrent calls: the candidate row is locked for
 * the whole transaction, and an already-published candidate returns as is.
 */
@Service
public class InstagramPublishService {

    private static final Logger log = LoggerFactory.getLogger(InstagramPublishService.class);
    private static final int MAX_EVENT_TAGS = 8;
    /** The credit line that ended every imported description until 2026-12-29. */
    private static final Pattern CREDIT_LINE =
            Pattern.compile("(?:^|\\n)From @[A-Za-z0-9._]+'s Instagram (?:post|story)\\.\\s*\\z");
    private static final Pattern INSTAGRAM_LINK =
            Pattern.compile("https://(?:www\\.)?instagram\\.com/[A-Za-z0-9._/?=&%-]*");
    private static final ZoneId MONTREAL = ZoneId.of("America/Toronto");

    private final InstagramEventCandidateRepository candidates;
    private final EventService eventService;
    private final TaxonomyService taxonomyService;
    private final EventDraftService draftService;
    private final InstagramClubMatcher clubMatcher;
    private final S3Service s3Service;
    private final MediaBucket mediaBucket;
    private final EventRepository eventRepository;
    private final SearchIndexService searchIndexService;

    public InstagramPublishService(InstagramEventCandidateRepository candidates,
                                   EventService eventService,
                                   TaxonomyService taxonomyService,
                                   EventDraftService draftService,
                                   InstagramClubMatcher clubMatcher,
                                   S3Service s3Service,
                                   MediaBucket mediaBucket,
                                   EventRepository eventRepository,
                                   SearchIndexService searchIndexService) {
        this.candidates = candidates;
        this.eventService = eventService;
        this.taxonomyService = taxonomyService;
        this.draftService = draftService;
        this.clubMatcher = clubMatcher;
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
        this.eventRepository = eventRepository;
        this.searchIndexService = searchIndexService;
    }

    @Transactional
    public InstagramEventCandidate publish(Long candidateId) {
        InstagramEventCandidate c = candidates.findByIdForUpdate(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("No import candidate " + candidateId));
        if (c.getStatus() != InstagramEventCandidate.Status.PENDING_REVIEW) {
            return c;
        }
        if (c.getTitle() == null || c.getDateTime() == null) {
            throw new RequestValidationException("An event needs a title and a date");
        }
        InstagramSource source = c.getSource();
        InstagramStory media = c.getStory();
        if (c.getClubId() == null) {
            throw new RequestValidationException("It is not certain which club runs it");
        }

        Event event = new Event();
        event.setTitle(c.getTitle());
        event.setDescription(composeDescription(c, true));
        event.setDateTime(c.getDateTime());
        event.setEndTime(c.getEndTime());
        event.setLocation(c.getLocation());
        event.setPrice(c.getPrice());
        event.setCapacity(c.getCapacity());
        event.getTopicSlugs().addAll(taxonomyService.requireKnownInterests(c.getTopics(), MAX_EVENT_TAGS, "topic"));
        event.getFormatSlugs().addAll(taxonomyService.requireKnownEventFormats(c.getFormats(), MAX_EVENT_TAGS, "format"));
        event.replaceGoodToKnow(c.getGoodToKnow().stream().map(n -> new EventNote(n.title(), n.text())).toList());
        sourceOf(source, media).applyTo(event);
        EventDTO created = eventService.create(event, c.getClubId(), null);

        attachBanner(created.id(), media);

        c.setStatus(InstagramEventCandidate.Status.PUBLISHED);
        c.setEventId(created.id());
        c.setAutoPublished(true);
        c.setReviewedAt(Instant.now());
        c.setReviewReasons(new ArrayList<>());
        source.setEventsFound(source.getEventsFound() + 1);
        return c;
    }

    /**
     * Keeps a candidate as a draft for a person to finish, with what was read,
     * the poster and what to check. It goes to the club's drafts, or to the
     * platform admins when the club is not certain. What the post did not say
     * stays empty, a guessed end time included.
     */
    @Transactional
    public void draft(Long candidateId, List<String> reasons) {
        InstagramEventCandidate c = candidates.findByIdForUpdate(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("No import candidate " + candidateId));
        if (c.getStatus() != InstagramEventCandidate.Status.PENDING_REVIEW) return;
        long draftId = draftService.createImported(c.getClubId(), draftFields(c),
                sourceOf(c.getSource(), c.getStory()), reasons);
        attachPoster(draftId, c.getStory());
        c.setDraftId(draftId);
        c.setReviewReasons(new ArrayList<>(reasons));
        c.setStatus(InstagramEventCandidate.Status.DRAFTED);
    }

    /**
     * Publishes a candidate that says clearly what an earlier one, still a
     * draft, did not. The draft goes, unless a person has started on it.
     *
     * @return the draft's photos, for the caller to delete once this commits
     */
    @Transactional
    public List<String> publishInsteadOfDraft(Long candidateId, Long draftedId) {
        Long eventId = publish(candidateId).getEventId();
        InstagramEventCandidate earlier = candidates.findByIdForUpdate(draftedId).orElseThrow();
        Long draftId = earlier.getDraftId();
        earlier.setStatus(InstagramEventCandidate.Status.DUPLICATE);
        earlier.setDuplicateOfEventId(eventId);
        earlier.setDraftId(null);
        // Flushed first: deleting the draft is JDBC (BUG-034).
        candidates.saveAndFlush(earlier);
        return draftId == null ? List.of() : draftService.delete(draftId, null);
    }

    static EventDraftFields draftFields(InstagramEventCandidate c) {
        ZonedDateTime start = c.getDateTime() == null ? null : c.getDateTime().atZone(MONTREAL);
        boolean timed = start != null && Boolean.TRUE.equals(c.getStartTimeKnown());
        return new EventDraftFields(
                c.getTitle(),
                composeDescription(c, false),
                timed ? c.getDateTime() : null,
                timed && !Boolean.TRUE.equals(c.getEndTimeEstimated()) ? c.getEndTime() : null,
                c.getLocation(), c.getPrice(), c.getCapacity(), c.getTopics(), c.getFormats(),
                null, null, null,
                c.getGoodToKnow().stream().map(n -> new EventNote(n.title(), n.text())).toList(),
                null, null, null, null,
                start == null || timed ? null : start.toLocalDate(), null, null, null, null);
    }

    /**
     * Another story or post about an event already published: fills what the
     * first one did not say (place, price, spots, banner) and adds facts it did
     * not have. Never overwrites, and only touches events this import created, from a
     * story of the same club.
     */
    @Transactional
    public void enrich(Long eventId, Long duplicateCandidateId) {
        Event e = eventRepository.findById(eventId).orElse(null);
        InstagramEventCandidate dup = candidates.findById(duplicateCandidateId).orElse(null);
        if (e == null || dup == null || e.getSourceUrl() == null) return;
        if (!e.getOrganizer().getId().equals(dup.getClubId())) return;
        boolean changed = false;
        boolean noPlaceYet = e.getLocation() == null || CandidateRules.PLACE_TBD.equals(e.getLocation());
        if (noPlaceYet && dup.getLocation() != null && !dup.getLocation().equals(e.getLocation())) {
            e.setLocation(dup.getLocation());
            changed = true;
        }
        if (e.getPrice() == null && dup.getPrice() != null) {
            e.setPrice(dup.getPrice());
            changed = true;
        }
        if (e.getCapacity() == null && dup.getCapacity() != null) {
            e.setCapacity(dup.getCapacity());
            changed = true;
        }
        String description = e.getDescription() == null ? "" : withoutCreditLine(e.getDescription());
        List<EventNote> notes = new ArrayList<>(e.getGoodToKnow());
        for (StoryExtraction.Note n : dup.getGoodToKnow()) {
            if (notes.size() < EventExtras.MAX_NOTES
                    && notes.stream().noneMatch(had -> had.title().equalsIgnoreCase(n.title()))) {
                notes.add(new EventNote(n.title(), n.text()));
            }
        }
        if (notes.size() > e.getGoodToKnow().size()) {
            e.replaceGoodToKnow(notes);
            changed = true;
        }
        if (dup.getRegistrationUrl() != null && !description.contains(dup.getRegistrationUrl())) {
            String text = description.stripTrailing();
            e.setDescription((text.isEmpty() ? "" : text + "\n") + "• Register: " + dup.getRegistrationUrl());
            changed = true;
        }
        if (e.getImages().isEmpty()) {
            attachBanner(e.getId(), dup.getStory());
        }
        if (changed) {
            eventRepository.saveAndFlush(e);
            searchIndexService.indexEvent(e);
        }
    }

    /**
     * Takes the old credit line off an event this import published.
     *
     * @return true when the description changed
     */
    @Transactional
    public boolean removeCreditLine(Long eventId) {
        Event e = eventRepository.findById(eventId).orElse(null);
        if (e == null || e.getSourceUrl() == null || e.getDescription() == null) return false;
        String text = withoutCreditLine(e.getDescription());
        if (text.equals(e.getDescription())) return false;
        e.setDescription(text.isEmpty() ? null : text);
        // Flushed before indexing: the index write is JDBC (BUG-034).
        searchIndexService.indexEvent(eventRepository.saveAndFlush(e));
        return true;
    }

    /** The text without its closing credit line; text that has none comes back unchanged. */
    static String withoutCreditLine(String description) {
        Matcher m = CREDIT_LINE.matcher(description);
        return m.find() ? description.substring(0, m.start()).stripTrailing() : description;
    }

    /**
     * A post links to itself forever. A story links to itself while it is up,
     * then to the post it reshared, or to the account's profile.
     */
    static EventSource sourceOf(InstagramSource source, InstagramStory media) {
        boolean post = media.getKind() == InstagramStory.Kind.POST;
        String permanent = instagramOrNull(post ? media.getPermalink() : media.getFeedPostUrl());
        return new EventSource(source.getHandle(), permanent != null ? permanent : source.profileUrl(),
                post ? null : instagramOrNull(media.getPermalink()), post ? null : media.getExpiresAt());
    }

    /** The fetcher is not trusted to choose where a link on our pages goes. */
    private static String instagramOrNull(String url) {
        return url != null && INSTAGRAM_LINK.matcher(url).matches() ? url : null;
    }

    // ------------------------------------------------------------------ hosts

    /**
     * Moves an event published before V44 from the club that reposted it to
     * its host's club, once. Checks the host against the story the same way a
     * new candidate is checked. Leaves alone an event someone already moved,
     * or one whose host has no club page.
     *
     * @return true when the event moved
     */
    @Transactional
    public boolean checkHost(Long candidateId) {
        InstagramEventCandidate c = candidates.findByIdForUpdate(candidateId).orElse(null);
        if (c == null || Boolean.TRUE.equals(c.getHostChecked())) return false;
        InstagramSource source = c.getSource();
        InstagramStory story = c.getStory();
        String handle = CandidateRules.verifiedHostHandle(null, c.getHostedBy(), source.getHandle(),
                story.getMentions(), story.getOcrText(), story.getCaption());
        c.setHostHandle(handle);
        boolean moved = false;
        Club host = handle == null ? null : clubMatcher.clubOf(handle);
        if (host != null && c.getStatus() == InstagramEventCandidate.Status.PUBLISHED && c.getEventId() != null) {
            Event event = eventRepository.findById(c.getEventId()).orElse(null);
            Club posting = source.getClub();
            if (event != null && posting != null && posting.getId().equals(event.getOrganizer().getId())) {
                if (!host.getId().equals(posting.getId())) {
                    event.setOrganizer(host);
                    // Flushed before indexing: the index write is JDBC (BUG-034), and
                    // the event's embedded text names its organizer (BUG-006).
                    Event saved = eventRepository.saveAndFlush(event);
                    searchIndexService.indexEvent(saved);
                    moved = true;
                    log.info("Moved event {} from [{}] to its host [{}]", saved.getId(), posting.getId(), host.getId());
                }
            }
        }
        c.setHostChecked(true);
        return moved;
    }

    // ------------------------------------------------------------------ media and text

    /** The poster, copied under the draft's own key, as {@link #attachBanner} does for an event. */
    private void attachPoster(long draftId, InstagramStory media) {
        if (media.getImageKey() == null) return;
        try {
            byte[] bytes = s3Service.getObject(mediaBucket.name(), media.getImageKey());
            String key = MediaKeys.eventDraftImage(draftId, bytes);
            s3Service.putObject(mediaBucket.name(), key, bytes);
            draftService.addImages(draftId, List.of(key));
        } catch (RuntimeException e) {
            log.warn("Could not attach Instagram poster to draft {}: {}", draftId, Logs.safe(e.getMessage()));
        }
    }

    /** The poster, copied at full quality under the event's own key so the event owns it. */
    private void attachBanner(Long eventId, InstagramStory media) {
        if (media.getImageKey() == null) return;
        try {
            byte[] bytes = s3Service.getObject(mediaBucket.name(), media.getImageKey());
            String key = MediaKeys.eventImage(eventId, bytes);
            s3Service.putObject(mediaBucket.name(), key, bytes);
            eventService.addImages(eventId, List.of(key), false);
        } catch (RuntimeException e) {
            // The event is still worth publishing without its picture.
            log.warn("Could not attach Instagram banner to event {}: {}", eventId, Logs.safe(e.getMessage()));
        }
    }

    /**
     * The event page's description: the card sentence, the details, then the
     * facts as bullets. Plain text with line breaks, which the event page
     * keeps. It does not say which account it came from (Arpan, 2026-12-29).
     */
    static String composeDescription(InstagramEventCandidate c, boolean publishing) {
        StringBuilder sb = new StringBuilder();
        if (c.getSummary() != null) sb.append(c.getSummary().strip()).append("\n\n");
        if (c.getDescription() != null && !c.getDescription().equals(c.getSummary())) {
            sb.append(c.getDescription().strip()).append("\n\n");
        }
        List<String> bullets = new ArrayList<>();
        if (c.getAudience() != null) bullets.add("For: " + c.getAudience());
        if (c.getHostedBy() != null) bullets.add("Hosted by " + c.getHostedBy());
        if (!c.getCollaborators().isEmpty()) bullets.add("With " + String.join(", ", c.getCollaborators()));
        if (c.getRegistrationUrl() != null) bullets.add("Register: " + c.getRegistrationUrl());
        // Only where the estimate shows: a draft leaves the end empty.
        if (publishing && Boolean.TRUE.equals(c.getEndTimeEstimated())) {
            bullets.add("End time not announced; the one shown is an estimate");
        }
        for (String b : bullets) sb.append("• ").append(b).append("\n");
        String text = sb.toString().strip();
        return text.isEmpty() ? null : text;
    }
}
