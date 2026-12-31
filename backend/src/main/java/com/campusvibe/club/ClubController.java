package com.campusvibe.club;

import com.campusvibe.common.Logs;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.S3Service;
import com.campusvibe.s3.StoredImageResponses;
import com.campusvibe.search.SearchLimits;
import com.campusvibe.search.SearchService;
import com.campusvibe.user.User;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.campusvibe.exception.ResourceNotFoundException;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@RestController
@Validated // needed for constraints on @RequestParam, unlike @Valid on a body
@RequestMapping("/api/v1/clubs")
public class ClubController {

    private static final Logger log = LoggerFactory.getLogger(ClubController.class);

    private final ClubService clubService;
    private final SearchService searchService;
    private final S3Service s3Service;
    private final MediaBucket mediaBucket;
    private final StoredImageResponses storedImages;
    private final ClubDeletionService clubDeletionService;
    private final ClubDeletionMailer clubDeletionMailer;

    public ClubController(ClubService clubService, SearchService searchService,
                          S3Service s3Service, MediaBucket mediaBucket,
                          StoredImageResponses storedImages,
                          ClubDeletionService clubDeletionService,
                          ClubDeletionMailer clubDeletionMailer) {
        this.clubService = clubService;
        this.searchService = searchService;
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
        this.storedImages = storedImages;
        this.clubDeletionService = clubDeletionService;
        this.clubDeletionMailer = clubDeletionMailer;
    }

    @GetMapping
    public List<ClubDTO> list() {
        return clubService.list();
    }

    @GetMapping("/search")
    public List<ClubDTO> search(
            @RequestParam @Size(max = SearchLimits.MAX_QUERY_LENGTH) String q,
                                @RequestParam(defaultValue = "20") int limit) {
        if (q == null || q.isBlank()) {
            return List.of();
        }
        return searchService.searchClubs(q.trim(), Math.clamp(limit, 1, 50));
    }

    // GET /my-club is gone. It could only ever answer with one club, and it
    // gated on the platform-wide ROLE_CLUB_ADMIN, which no longer exists.
    // Its replacement is GET /api/v1/users/me/managed-clubs in
    // ClubAdminController: a list, with the caller's role in each club.

    @GetMapping("/{id}")
    public ClubDTO get(@PathVariable String id) {
        return clubService.get(id);
    }

    /**
     * A platform admin creates a club and becomes its owner.
     *
     * <p>ADMIN, not USER, since 2026-09-09. This is no longer the path an
     * ordinary user takes -- they propose through
     * {@code POST /api/v1/club-creation-requests}, which an admin approves --
     * and leaving it open would be a second, unreviewed way to create a club
     * (ADR-004).
     *
     * <p>The creating admin becomes the club's CLUB_OWNER in the same
     * transaction, so the logo, banner and social-link calls that follow this
     * one pass {@code canManageClub} by assignment rather than only by the
     * platform-admin bypass. To create a club for somebody else, invite them as
     * a CLUB_ADMIN and hand over through the ownership-transfer flow; there is
     * deliberately no ownerEmail on this payload.
     */
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ClubDTO create(@Valid @RequestBody ClubCreateRequest request,
                          Authentication authentication) {
        User creator = (User) authentication.getPrincipal();
        Club club = new Club();
        club.setId(request.id());
        club.setName(request.name());
        club.setDescription(request.description());
        // Set on this instance, before createOwnedBy, like every other field:
        // Club.id is assigned rather than generated, so saveAndFlush merges and
        // returns a different instance, and anything set afterwards would be
        // written to a detached copy (BUG-037, ADR-002). It leaves
        // official_email_verified_at at its default of NULL, which is the whole
        // of ADR-006 that applies here -- there is no stamp yet to clear.
        club.setOfficialEmail(ClubSocialLinks.normaliseOfficialEmail(request.officialEmail()));
        club.setFeatured(Boolean.TRUE.equals(request.featured()));
        return clubService.createOwnedBy(club, request.category(), request.interests(),
                creator, creator);
    }

    @PutMapping("/{id}")
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #id)")
    public ClubDTO update(@PathVariable String id, @RequestBody ClubUpdateRequest request,
                          Authentication authentication) {
        return clubService.update(id, request, (User) authentication.getPrincipal());
    }

    /**
     * Deletes a club, its events and their pictures, for good (ADR-036).
     *
     * <p>{@code hasRole('ADMIN')}, not {@code canManageClub}: an owner cannot
     * delete their own club. The team is told, and the objects go, after the commit.
     */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable String id, Authentication authentication) {
        ClubDeletionService.DeletedClub deleted =
                clubDeletionService.delete(id, (User) authentication.getPrincipal());
        clubDeletionMailer.tellTeam(deleted);
        deleted.media().forEach(key -> deleteObject(id, key));
        return ResponseEntity.noContent().build();
    }

    /**
     * A club's logo, as bytes.
     *
     * <p>The read half of {@code uploadLogo}. It exists because
     * {@code clubs.logo} holds an S3 <em>object key</em> — {@code
     * clubs/{id}/logos/{uuid}.png}, or {@code clubs/{id}/logo-{filename}} for
     * one stored before 2026-09-11 — and a key is not something a browser can
     * fetch. Until this endpoint existed, a club whose logo had been uploaded
     * rendered a broken image: the key went to the browser untouched, and
     * next/image threw {@code Failed to construct 'URL': Invalid URL} on it.
     *
     * <p>Serving the bytes through the API rather than handing out a presigned
     * or public S3 URL keeps the bucket private, and is the same decision that
     * governs writes (ADR-007 for reads, ADR-010 for uploads). It works
     * identically against S3Mock locally and real S3 in production, because both
     * are reached by the same client through the same calls (ADR-011, ADR-026).
     *
     * <p>Unauthenticated, like the club page it appears on. It falls under the
     * {@code GET /api/v1/clubs/**} permitAll matcher and needs no entry of its
     * own.
     */
    @GetMapping("/{id}/logo")
    public ResponseEntity<byte[]> logo(@PathVariable String id) {
        return storedImages.serve(clubService.get(id).logo(), "Club [%s]".formatted(id));
    }

    /**
     * One of a club's banner images, by position in {@code ClubDTO.images}.
     *
     * <p>By index rather than by key on purpose: an endpoint that took a key
     * from the caller would read any object in the bucket it was pointed at.
     * The index is resolved against this club's own list, so the caller can
     * only ever reach that club's images.
     *
     * <p>Positions shift if an image is ever removed, which nothing can do
     * today — there is no delete endpoint. When one is added, this becomes a
     * reason to give images stable ids.
     */
    @GetMapping("/{id}/images/{index}")
    public ResponseEntity<byte[]> image(@PathVariable String id, @PathVariable int index) {
        List<String> images = clubService.get(id).images();
        if (index < 0 || index >= images.size()) {
            throw new ResourceNotFoundException(
                    "Club [%s] has no image at position %d".formatted(id, index));
        }
        // The response, its content-type allowlist and nosniff are shared with
        // events in StoredImageResponses, so the SVG guard exists once.
        return storedImages.serve(images.get(index), "Club [%s]".formatted(id));
    }

    /**
     * Replaces the club's logo.
     *
     * <p>The key is generated by {@link MediaKeys}, never taken from the
     * upload's filename (BUG-039), so a new logo is a new object rather than
     * an overwrite. The old one is therefore deleted here, in the order
     * {@code s3-media/reference.md} §19 asks for: store the new object, point
     * the row at it, and only then delete what it pointed at before.
     */
    @PostMapping(path = "/{id}/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #id)")
    public void uploadLogo(@PathVariable String id, @RequestPart("file") MultipartFile file,
                           Authentication authentication) throws IOException {
        byte[] bytes = file.getBytes();
        String key = MediaKeys.clubLogo(id, bytes);
        s3Service.putObject(mediaBucket.name(), key, bytes);
        // If this throws, the object just stored is orphaned. Accepted: S3 and
        // PostgreSQL are not one transaction (§21), and an orphan is harmless.
        String previous = clubService.updateLogo(id, key, (User) authentication.getPrincipal());
        deleteOwnObject(id, previous);
    }

    /**
     * Deletes the object of a replaced logo or a removed photo, after the row has committed.
     *
     * <p>Only one of this club's own stored objects is ever deleted -- never
     * the absolute URL a seeded demo club holds, never another club's key. A
     * failure is logged, not thrown: the page already shows the change, and
     * failing the request would tell the user it had not.
     */
    private void deleteOwnObject(String clubId, String previousKey) {
        if (!MediaKeys.belongsToClub(previousKey, clubId)) {
            return;
        }
        deleteObject(clubId, previousKey);
    }

    private void deleteObject(String clubId, String key) {
        try {
            s3Service.deleteObject(mediaBucket.name(), key);
        } catch (RuntimeException e) {
            log.warn("Could not delete {} of club {}; the object is orphaned",
                    Logs.safe(key), Logs.safe(clubId), e);
        }
    }

    @PostMapping(path = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #id)")
    public void uploadImages(@PathVariable String id, @RequestPart("files") List<MultipartFile> files,
                             Authentication authentication) throws IOException {
        // Every file is checked before any is stored, so one refused file does
        // not leave the ones ahead of it uploaded and the request answering 400.
        List<byte[]> contents = new ArrayList<>();
        List<String> keys = new ArrayList<>();
        for (MultipartFile file : files) {
            byte[] bytes = file.getBytes();
            contents.add(bytes);
            keys.add(MediaKeys.clubImage(id, bytes));
        }
        for (int i = 0; i < keys.size(); i++) {
            s3Service.putObject(mediaBucket.name(), keys.get(i), contents.get(i));
        }
        clubService.addImages(id, keys, (User) authentication.getPrincipal());
    }

    /** Removes one of the club's photos, by position, and returns the club. */
    @DeleteMapping("/{id}/images/{index}")
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #id)")
    public ClubDTO deleteImage(@PathVariable String id, @PathVariable int index, Authentication authentication) {
        deleteOwnObject(id, clubService.removeImage(id, index, (User) authentication.getPrincipal()));
        return clubService.get(id);
    }

    /** Makes one photo the banner of the club page by moving it to the front. */
    @PutMapping("/{id}/images/{index}/banner")
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #id)")
    public ClubDTO makeBanner(@PathVariable String id, @PathVariable int index) {
        return clubService.makeBanner(id, index);
    }
}
