package com.campusvibe.event;

import com.campusvibe.common.Logs;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.s3.S3Service;
import com.campusvibe.s3.StoredImageResponses;
import com.campusvibe.user.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/** Drafts of events. Every route here is for the club's team, reads included. */
@RestController
@RequestMapping("/api/v1")
public class EventDraftController {

    private static final Logger log = LoggerFactory.getLogger(EventDraftController.class);

    private final EventDraftService draftService;
    private final S3Service s3Service;
    private final MediaBucket mediaBucket;
    private final StoredImageResponses storedImages;

    public EventDraftController(EventDraftService draftService, S3Service s3Service, MediaBucket mediaBucket,
                                StoredImageResponses storedImages) {
        this.draftService = draftService;
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
        this.storedImages = storedImages;
    }

    @GetMapping("/clubs/{clubId}/event-drafts")
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #clubId)")
    public List<EventDraftDTO> list(@PathVariable String clubId) {
        return draftService.listByClub(clubId);
    }

    @PostMapping("/clubs/{clubId}/event-drafts")
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #clubId)")
    public EventDraftDTO create(@PathVariable String clubId, @RequestBody EventDraftFields fields) {
        return draftService.create(clubId, fields);
    }

    /** The drafts of every club the caller runs. A platform admin gets those of their own clubs, not of all. */
    @GetMapping("/users/me/event-drafts")
    public List<EventDraftDTO> listMine(Authentication authentication) {
        return draftService.listForTeamMember(((User) authentication.getPrincipal()).getId());
    }

    /** Events from Instagram that only a platform admin can finish. */
    @GetMapping("/admin/event-drafts")
    @PreAuthorize("hasRole('ADMIN')")
    public List<EventDraftDTO> listForPlatformAdmins() {
        return draftService.listForPlatformAdmins();
    }

    public record DraftClubRequest(String clubId) {}

    /** Says which club an imported event belongs to. */
    @PutMapping("/event-drafts/{id}/club")
    @PreAuthorize("hasRole('ADMIN')")
    public EventDraftDTO chooseClub(@PathVariable Long id, @RequestBody DraftClubRequest request) {
        return draftService.chooseClub(id, request.clubId());
    }

    @GetMapping("/event-drafts/{id}")
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public EventDraftDTO get(@PathVariable Long id) {
        return draftService.get(id);
    }

    @PutMapping("/event-drafts/{id}")
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public EventDraftDTO update(@PathVariable Long id, @RequestBody EventDraftFields fields) {
        return draftService.update(id, fields);
    }

    @DeleteMapping("/event-drafts/{id}")
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public void delete(@PathVariable Long id, Authentication authentication) {
        draftService.delete(id, (User) authentication.getPrincipal()).forEach(key -> deleteObject(id, key));
    }

    /** Puts the event up. Answers with the event, the first one when it repeats. */
    @PostMapping("/event-drafts/{id}/publish")
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public EventDTO publish(@PathVariable Long id, Authentication authentication) {
        EventDraftService.Published published =
                draftService.publish(id, (User) authentication.getPrincipal());
        published.unusedKeys().forEach(key -> deleteObject(id, key));
        return published.event();
    }

    @PostMapping(path = "/event-drafts/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public EventDraftDTO uploadImages(@PathVariable Long id,
                                      @RequestPart("files") List<MultipartFile> files) throws IOException {
        // Checked before anything is stored, as for an event's photos.
        if (draftService.get(id).imageCount() + files.size() > EventService.MAX_EVENT_IMAGES) {
            throw new RequestValidationException(
                    "An event can have up to %d photos".formatted(EventService.MAX_EVENT_IMAGES));
        }
        List<byte[]> contents = new ArrayList<>();
        List<String> keys = new ArrayList<>();
        for (MultipartFile file : files) {
            byte[] bytes = file.getBytes();
            contents.add(bytes);
            keys.add(MediaKeys.eventDraftImage(id, bytes));
        }
        for (int i = 0; i < keys.size(); i++) {
            s3Service.putObject(mediaBucket.name(), keys.get(i), contents.get(i));
        }
        return draftService.addImages(id, keys);
    }

    @GetMapping("/event-drafts/{id}/images/{index}")
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public ResponseEntity<byte[]> image(@PathVariable Long id, @PathVariable int index) {
        ResponseEntity<byte[]> served =
                storedImages.serve(draftService.imageKey(id, index), "Draft [%d]".formatted(id));
        // Public photos may sit in any cache. These may not.
        HttpHeaders headers = new HttpHeaders();
        headers.putAll(served.getHeaders());
        headers.setCacheControl(CacheControl.noStore());
        return new ResponseEntity<>(served.getBody(), headers, served.getStatusCode());
    }

    @DeleteMapping("/event-drafts/{id}/images/{index}")
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public EventDraftDTO deleteImage(@PathVariable Long id, @PathVariable int index) {
        deleteObject(id, draftService.removeImage(id, index));
        return draftService.get(id);
    }

    @PutMapping("/event-drafts/{id}/images/{index}/banner")
    @PreAuthorize("@clubPermissionService.canManageEventDraft(authentication, #id)")
    public EventDraftDTO makeBanner(@PathVariable Long id, @PathVariable int index) {
        return draftService.makeBanner(id, index);
    }

    /** After the row is gone. A failure only leaves an object nobody can reach. */
    private void deleteObject(Long id, String key) {
        try {
            s3Service.deleteObject(mediaBucket.name(), key);
        } catch (RuntimeException e) {
            log.warn("Could not delete photo {} of draft {}; the object is orphaned", Logs.safe(key), id, e);
        }
    }
}
