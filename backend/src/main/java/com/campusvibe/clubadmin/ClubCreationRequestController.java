package com.campusvibe.clubadmin;

import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.MediaCleanup;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.s3.S3Service;
import com.campusvibe.s3.StoredImageResponses;
import com.campusvibe.user.User;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * Proposing a club, and reviewing the proposals.
 *
 * <p>The ordinary user's route to a club since ADR-004 moved
 * {@code POST /api/v1/clubs} behind {@code hasRole('ADMIN')}. Nothing here
 * writes to {@code clubs} except {@code approve}, which creates the club and
 * installs the requester as its owner in one transaction.
 *
 * <p>Sits under its own path rather than {@code /api/v1/clubs/...} on purpose:
 * a proposal is not a club, and the public-GET matcher in
 * {@code SecurityFilterChainConfig} covers {@code /api/v1/clubs/**}.
 */
@RestController
@RequestMapping("/api/v1/club-creation-requests")
public class ClubCreationRequestController {

    private final ClubCreationRequestService requestService;
    private final ClubRequestMailer requestMailer;
    private final S3Service s3Service;
    private final MediaBucket mediaBucket;
    private final MediaCleanup mediaCleanup;
    private final StoredImageResponses storedImages;

    public ClubCreationRequestController(ClubCreationRequestService requestService, ClubRequestMailer requestMailer,
                                         S3Service s3Service, MediaBucket mediaBucket,
                                         MediaCleanup mediaCleanup, StoredImageResponses storedImages) {
        this.requestService = requestService;
        this.requestMailer = requestMailer;
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
        this.mediaCleanup = mediaCleanup;
        this.storedImages = storedImages;
    }

    @PostMapping
    @PreAuthorize("hasRole('USER')")
    public ClubCreationRequestDTO create(@Valid @RequestBody ClubCreationRequestCreateRequest request,
                                         Authentication authentication) {
        User user = (User) authentication.getPrincipal();
        return requestMailer.submitted(requestService.create(user, request));
    }

    /** The requester's logo, while the proposal waits. */
    @PostMapping(path = "/{id}/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('USER')")
    public void uploadLogo(@PathVariable Long id, @RequestPart("file") MultipartFile file,
                           Authentication authentication) throws IOException {
        User user = (User) authentication.getPrincipal();
        String clubId = requestService.requireOpenForMedia(id, user, 0);
        byte[] bytes = file.getBytes();
        String key = MediaKeys.clubLogo(clubId, bytes);
        s3Service.putObject(mediaBucket.name(), key, bytes);
        String previous = requestService.setLogo(id, user, key);
        if (previous != null) mediaCleanup.delete(List.of(previous));
    }

    @PostMapping(path = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('USER')")
    public void uploadImages(@PathVariable Long id, @RequestPart("files") List<MultipartFile> files,
                             Authentication authentication) throws IOException {
        User user = (User) authentication.getPrincipal();
        String clubId = requestService.requireOpenForMedia(id, user, files.size());
        // Every file is checked before any is stored, as for a club's own photos.
        List<byte[]> contents = new ArrayList<>();
        List<String> keys = new ArrayList<>();
        for (MultipartFile file : files) {
            byte[] bytes = file.getBytes();
            contents.add(bytes);
            keys.add(MediaKeys.clubImage(clubId, bytes));
        }
        for (int i = 0; i < keys.size(); i++) {
            s3Service.putObject(mediaBucket.name(), keys.get(i), contents.get(i));
        }
        requestService.addImages(id, user, keys);
    }

    @GetMapping("/{id}/logo")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> logo(@PathVariable Long id) {
        return unpublished(requestService.logoOf(id), id);
    }

    @GetMapping("/{id}/images/{index}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> image(@PathVariable Long id, @PathVariable int index) {
        List<String> images = requestService.imagesOf(id);
        if (index < 0 || index >= images.size()) {
            throw new ResourceNotFoundException("Club creation request [%s] has no image %d".formatted(id, index));
        }
        return unpublished(images.get(index), id);
    }

    /** Nobody has approved these pictures, so no shared cache may keep them. */
    private ResponseEntity<byte[]> unpublished(String key, Long id) {
        ResponseEntity<byte[]> image = storedImages.serve(key, "Club creation request [%s]".formatted(id));
        return ResponseEntity.ok()
                .headers(image.getHeaders())
                .cacheControl(CacheControl.noStore())
                .body(image.getBody());
    }

    /**
     * The review queue. ADMIN only — a proposal names its requester and their
     * address, and an unreviewed one is nobody else's business.
     */
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<ClubCreationRequestDTO> list(@RequestParam(required = false) RequestStatus status) {
        return requestService.list(status);
    }

    /**
     * Approving creates the club and makes the requester its {@code CLUB_OWNER}.
     * The approving admin is recorded on both the request and the assignment.
     */
    @PostMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ClubCreationRequestDTO approve(@PathVariable Long id, Authentication authentication) {
        User actor = (User) authentication.getPrincipal();
        return requestMailer.answered(requestService.approve(id, actor));
    }

    /** Rejecting creates nothing and carries no reason, matching a club-admin request. */
    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ClubCreationRequestDTO reject(@PathVariable Long id, Authentication authentication) {
        User actor = (User) authentication.getPrincipal();
        ClubCreationRequestService.Rejected rejected = requestService.reject(id, actor);
        mediaCleanup.delete(rejected.media());
        return requestMailer.answered(rejected.request());
    }
}
