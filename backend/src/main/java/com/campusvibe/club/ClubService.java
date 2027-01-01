package com.campusvibe.club;

import com.campusvibe.clubadmin.AuditEntityType;
import com.campusvibe.clubadmin.ClubAdminService;
import com.campusvibe.clubadmin.ClubAuditAction;
import com.campusvibe.clubadmin.ClubAuditService;
import com.campusvibe.exception.DuplicateResourceException;
import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.search.SearchIndexService;
import com.campusvibe.taxonomy.TaxonomyService;
import com.campusvibe.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
public class ClubService {

    /**
     * Eight, and the cap is load-bearing.
     *
     * <p>A club that tags itself with thirty interests matches every student,
     * which helps that club not at all and quietly degrades recommendations for
     * everybody else. This is the tag-spam failure that ruins the pattern
     * wherever it is left uncapped.
     */
    private static final int MAX_CLUB_INTERESTS = 8;

    /** As many as the homepage shows: {@code FEATURED_CLUBS} in the frontend. */
    private static final int MAX_FEATURED_CLUBS = 4;

    private final ClubRepository clubRepository;
    private final ClubMapper clubMapper;
    private final SearchIndexService searchIndexService;
    private final TaxonomyService taxonomyService;
    private final ClubAdminService clubAdminService;
    private final ClubAuditService clubAuditService;

    public ClubService(ClubRepository clubRepository, ClubMapper clubMapper,
                       SearchIndexService searchIndexService,
                       TaxonomyService taxonomyService,
                       ClubAdminService clubAdminService,
                       ClubAuditService clubAuditService) {
        this.clubRepository = clubRepository;
        this.clubMapper = clubMapper;
        this.searchIndexService = searchIndexService;
        this.taxonomyService = taxonomyService;
        this.clubAdminService = clubAdminService;
        this.clubAuditService = clubAuditService;
    }

    @Transactional(readOnly = true)
    public List<ClubDTO> list() {
        return clubRepository.findAll().stream().map(clubMapper).toList();
    }

    @Transactional(readOnly = true)
    public ClubDTO get(String id) {
        return clubMapper.apply(findClub(id));
    }

    /**
     * Creates a club and installs its first owner, in one transaction.
     *
     * <p>The only way to create a club. There is deliberately no ownerless
     * create: ADR-004 settles that a club is never born without somebody
     * responsible for it, because until now {@code canManageClub} answered 403
     * to the person who had just made the club, and the logo, banner images and
     * social links the create form collects were unsendable as a result.
     *
     * <p>Both creation paths land here. A platform admin creating directly
     * passes themselves; approving a club proposal passes the requester.
     *
     * @param owner the club's first {@code CLUB_OWNER}, or {@code null} to
     *              create the club ownerless. Null exists for one caller --
     *              {@code DevDataSeeder}, which leaves two demo clubs unowned so
     *              the club-admin claim queue has something to act on locally.
     *              Nothing reachable from an HTTP request may pass null.
     * @param createdBy who created the club -- the admin who posted the form,
     *                   or the admin who approved the proposal. Not necessarily
     *                   the owner: approving a proposal creates the club as the
     *                   reviewer and hands it to the requester. Null only for
     *                   the seeder.
     */
    @Transactional
    public ClubDTO createOwnedBy(Club club, String category, List<String> interests,
                                 User owner, User createdBy) {
        if (clubRepository.existsById(club.getId())) {
            throw new DuplicateResourceException("Club with id [%s] already exists".formatted(club.getId()));
        }
        if (Boolean.TRUE.equals(club.getFeatured())) {
            requireFeaturedPlace();
        }
        // Validated and applied before the insert, so a bad slug refuses the whole
        // creation rather than leaving a club that exists but is misclassified.
        // Before, not after, for a second reason: Club.id is assigned rather than
        // generated, so Spring Data sees a non-new entity and saveAndFlush goes
        // through em.merge -- which returns a *different* managed instance. Tagging
        // `club` afterwards would write to the detached copy and persist nothing.
        club.setCategorySlug(taxonomyService.requireKnownClubCategory(category));
        club.getInterestSlugs().addAll(
                taxonomyService.requireKnownInterests(interests, MAX_CLUB_INTERESTS, "interest"));
        // saveAndFlush, not save. Club.id is assigned rather than generated, so
        // Hibernate has no reason to issue the INSERT before the transaction
        // commits. indexClub writes the embedding through a raw JDBC UPDATE,
        // which is not a JPA query and so does not trigger a flush either -- it
        // would match zero rows and report nothing, leaving every club created
        // here invisible to semantic search. Events avoid this by accident:
        // their IDENTITY id forces the INSERT immediately.
        Club saved = clubRepository.saveAndFlush(club);

        // `saved`, never `club`: see above. Handing the detached copy to
        // assignFirstOwner would write an assignment pointing at an instance
        // Hibernate is not managing.
        if (owner != null) {
            clubAdminService.assignFirstOwner(saved, owner, createdBy == null ? null : createdBy.getId());
        }

        // Recorded here rather than at the two call sites, so a club created
        // directly and a club created by approving a proposal produce the same
        // first entry in the club's activity log.
        // The official email rides on this entry rather than getting a
        // CLUB_OFFICIAL_EMAIL_SET of its own. It is a governance fact -- §6
        // expects the log to answer who pointed a club's recovery channel where
        // it points -- but at creation it was nobody's separate act, and a
        // second entry a millisecond after the first would read as one.
        // metadata() drops a null, so a club created without an address simply
        // has no such key.
        clubAuditService.record(saved.getId(), createdBy, ClubAuditAction.CLUB_CREATED,
                AuditEntityType.CLUB, saved.getId(),
                ClubAuditService.metadata(
                        "ownerEmail", owner == null ? null : owner.getEmail(),
                        "officialEmail", saved.getOfficialEmail()));

        searchIndexService.indexClub(saved);
        return clubMapper.apply(saved);
    }

    /** @param actor who changes it, for the club's activity log */
    @Transactional
    public ClubDTO update(String id, ClubUpdateRequest request, User actor) {
        Club club = findClub(id);
        PageWords before = PageWords.of(club);
        boolean renamed = false;
        if (request.name() != null && !request.name().isBlank()) {
            renamed = !request.name().equals(club.getName());
            club.setName(request.name());
        }
        if (request.description() != null) {
            club.setDescription(request.description());
        }
        if (request.socialLinks() != null) {
            // Normalised, not stored as sent. These three links reach an href on
            // the public club page, and until this call existed nothing checked
            // their scheme on either side -- so a stored `javascript:` link was
            // a script on the club's page (BUG-048). An empty object clears the
            // column, which is how the editor removes the last link.
            club.setSocialLinks(ClubSocialLinks.normalise(request.socialLinks()));
        }
        if (request.category() != null) {
            club.setCategorySlug(taxonomyService.requireKnownClubCategory(request.category()));
        }
        if (request.interests() != null) {
            // Replace rather than merge: the form sends the whole set, so an
            // absent slug means removed. Cleared and refilled rather than
            // reassigned -- swapping the PersistentSet out makes Hibernate
            // delete and reinsert every row.
            Set<String> next = taxonomyService.requireKnownInterests(
                    request.interests(), MAX_CLUB_INTERESTS, "interest");
            club.getInterestSlugs().clear();
            club.getInterestSlugs().addAll(next);
        }
        // Only a change is checked, so a club already featured can always be saved.
        if (request.featured() != null && !request.featured().equals(club.getFeatured())) {
            if (request.featured()) {
                requireFeaturedPlace();
            }
            club.setFeatured(request.featured());
        }
        // Re-indexed after the tags change, not before: the embedded text
        // includes them, so indexing first would describe the club as it was.
        searchIndexService.indexClub(club);
        String changed = before.changedIn(PageWords.of(club));
        if (!changed.isEmpty()) {
            record(club, actor, ClubAuditAction.CLUB_UPDATED, "changed", changed);
        }
        // Each event's embedding carries its organizer's name (BUG-006).
        if (renamed) {
            searchIndexService.indexEventsByOrganizer(club.getId());
        }
        return clubMapper.apply(club);
    }

    /**
     * Points the club at a new logo and returns the key it held before, or null.
     *
     * <p>The caller deletes that object, and only once this has returned: the
     * transaction commits on return, so deleting inside it would leave the row
     * pointing at a deleted object whenever the commit failed.
     */
    @Transactional
    public String updateLogo(String id, String logoKey, User actor) {
        Club club = findClub(id);
        String previous = club.getLogo();
        club.setLogo(logoKey);
        clubRepository.save(club);
        record(club, actor, ClubAuditAction.CLUB_LOGO_CHANGED);
        return previous;
    }

    @Transactional
    public void addImages(String id, List<String> keys, User actor) {
        Club club = findClub(id);
        club.getImages().addAll(keys);
        clubRepository.save(club);
        record(club, actor, ClubAuditAction.CLUB_PHOTOS_ADDED, "count", String.valueOf(keys.size()));
    }

    /**
     * Takes the photo at {@code index} off the club page and returns its key, so
     * the caller deletes the object only after this commits (s3-media §19).
     */
    @Transactional
    public String removeImage(String id, int index, User actor) {
        Club club = findClub(id);
        requireImageAt(club, index);
        String removed = club.getImages().remove(index);
        record(club, actor, ClubAuditAction.CLUB_PHOTO_REMOVED);
        return removed;
    }

    /** The first photo is the banner, so choosing one moves it to the front. */
    @Transactional
    public ClubDTO makeBanner(String id, int index) {
        Club club = findClub(id);
        requireImageAt(club, index);
        if (index > 0) {
            club.getImages().add(0, club.getImages().remove(index));
        }
        return clubMapper.apply(clubRepository.saveAndFlush(club));
    }

    /** Two statements: the count must see what the transaction it waited for wrote. */
    private void requireFeaturedPlace() {
        clubRepository.lockFeatured();
        if (clubRepository.countByFeaturedTrue() >= MAX_FEATURED_CLUBS) {
            throw new DuplicateResourceException("Maximum reached. Contact the platform admin "
                    + "if you want to show your club on the homepage.");
        }
    }

    private static void requireImageAt(Club club, int index) {
        if (index < 0 || index >= club.getImages().size()) {
            throw new ResourceNotFoundException(
                    "Club [%s] has no image at position %d".formatted(club.getId(), index));
        }
    }

    private void record(Club club, User actor, ClubAuditAction action, String... metadata) {
        clubAuditService.record(club.getId(), actor, action, AuditEntityType.CLUB, club.getId(),
                ClubAuditService.metadata(metadata));
    }

    /** What the editor can change, held for a moment to say what did. */
    private record PageWords(String name, String description, String links, String category, Set<String> interests,
                             Boolean featured) {
        static PageWords of(Club club) {
            return new PageWords(club.getName(), club.getDescription(), club.getSocialLinks(),
                    club.getCategorySlug(), Set.copyOf(club.getInterestSlugs()), club.getFeatured());
        }

        String changedIn(PageWords after) {
            List<String> changed = new ArrayList<>();
            if (!Objects.equals(name, after.name)) changed.add("name");
            if (!Objects.equals(description, after.description)) changed.add("description");
            if (!Objects.equals(category, after.category)) changed.add("category");
            if (!interests.equals(after.interests)) changed.add("interests");
            if (!Objects.equals(links, after.links)) changed.add("links");
            if (!Objects.equals(featured, after.featured)) changed.add("homepage spot");
            return String.join(",", changed);
        }
    }

    private Club findClub(String id) {
        return clubRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Club with id [%s] not found".formatted(id)));
    }
}
