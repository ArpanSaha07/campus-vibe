package com.campusvibe.instagram;

import com.campusvibe.club.Club;
import com.campusvibe.club.ClubRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Finds whose event a story is about, among the clubs that already have a page.
 * It never makes a club (Arpan, 2026-12-31), and it does not guess: when it is
 * not certain it says what is unclear, and a person picks the club. ADR-042.
 */
@Component
public class InstagramClubMatcher {

    private static final Pattern INSTAGRAM_HANDLE = Pattern.compile("instagram\\.com/([A-Za-z0-9._]{1,30})");
    /** As older rows hold it: links were not always made into URLs when saved. */
    private static final Pattern BARE_HANDLE = Pattern.compile("\"instagram\"\\s*:\\s*\"@?([A-Za-z0-9._]{1,30})\"");

    private final InstagramSourceRepository sources;
    private final ClubRepository clubs;

    public InstagramClubMatcher(InstagramSourceRepository sources, ClubRepository clubs) {
        this.sources = sources;
        this.clubs = clubs;
    }

    /** One of the two is null: the club's id, or why it is not certain. */
    public record Match(String clubId, String doubt) {
        static Match sure(Club club) {
            return new Match(club.getId(), null);
        }

        static Match unsure(String why) {
            return new Match(null, why);
        }
    }

    /**
     * What a story says about whose event it is. Every handle here was seen in
     * the story itself ({@link CandidateRules#verifiedHostHandle}).
     *
     * @param hostHandle the account hosting the event, when it is not the one that posted
     * @param hostedBy   that host as Claude wrote it, which may have no handle
     * @param cohosts    accounts named as running it together
     * @param mentions   every account the story mentions or tags
     */
    public record Evidence(String hostHandle, String hostedBy, boolean repost,
                           Collection<String> cohosts, Collection<String> mentions) {}

    @Transactional
    public Match match(Long sourceId, Evidence evidence) {
        InstagramSource source = sources.findWithClubById(sourceId).orElseThrow();
        List<Club> all = clubs.findAll();
        String poster = "@" + source.getHandle();

        if (evidence.hostHandle() != null) {
            return byHandle(evidence.hostHandle(), all, "%s shared this event by @%s, which has no club page here"
                    .formatted(poster, evidence.hostHandle()));
        }
        Match posted = byHandle(source.getHandle(), all, null);
        if (evidence.repost() || namesAnotherHost(evidence.hostedBy(), source, posted, all)) {
            return Match.unsure(evidence.hostedBy() == null
                    ? "%s shared this from somebody else, and it does not say who".formatted(poster)
                    : "%s shared this event by %s. Check which club that is".formatted(poster, evidence.hostedBy()));
        }
        if (posted.clubId() != null || posted.doubt() != null) return posted;

        // An account without a page, such as a faculty's, announcing something with one club.
        List<Club> cohosts = clubsOf(evidence.cohosts(), all);
        if (cohosts.size() == 1) return Match.sure(cohosts.getFirst());
        List<Club> named = cohosts.isEmpty() ? clubsOf(evidence.mentions(), all) : cohosts;
        return Match.unsure(named.isEmpty()
                ? "%s has no club page here".formatted(poster)
                : "%s has no club page here. The post names %s".formatted(poster,
                        String.join(" and ", named.stream().map(Club::getName).limit(3).toList())));
    }

    /** The one club that uses this account, or null when there is none or more than one. */
    @Transactional
    public Club clubOf(String handle) {
        List<Club> all = clubs.findAll();
        String id = byHandle(handle, all, null).clubId();
        return all.stream().filter(club -> club.getId().equals(id)).findFirst().orElse(null);
    }

    /** @param ifNone the doubt when no club uses the account; null leaves both halves null */
    private Match byHandle(String handle, List<Club> all, String ifNone) {
        InstagramSource source = sources.findByHandle(handle).orElse(null);
        if (source != null && source.getClub() != null) return Match.sure(source.getClub());
        List<Club> found = all.stream()
                .filter(club -> handle.equals(instagramHandleOf(club.getSocialLinks()))).toList();
        if (found.size() > 1) {
            return Match.unsure("More than one club page lists @%s: %s".formatted(handle,
                    String.join(" and ", found.stream().map(Club::getName).limit(3).toList())));
        }
        if (found.isEmpty()) return new Match(null, ifNone);
        // Remembered, so the club's dashboard shows the account as connected.
        if (source != null && source.getClubDeletedAt() == null) source.setClub(found.getFirst());
        return Match.sure(found.getFirst());
    }

    private List<Club> clubsOf(Collection<String> handles, List<Club> all) {
        return handles.stream().map(handle -> byHandle(handle, all, null).clubId()).filter(Objects::nonNull)
                .distinct().flatMap(id -> all.stream().filter(club -> club.getId().equals(id))).toList();
    }

    /** False when the host Claude wrote is the posting account under its own name. */
    private static boolean namesAnotherHost(String hostedBy, InstagramSource source, Match posted, List<Club> all) {
        if (hostedBy == null) return false;
        String host = hostedBy.strip();
        return !host.equalsIgnoreCase(source.getDisplayName())
                && !host.toLowerCase(Locale.ROOT).contains(source.getHandle())
                && all.stream().noneMatch(club -> club.getId().equals(posted.clubId())
                        && host.equalsIgnoreCase(club.getName()));
    }

    public static String instagramHandleOf(String socialLinksJson) {
        if (socialLinksJson == null) return null;
        Matcher m = INSTAGRAM_HANDLE.matcher(socialLinksJson);
        if (m.find()) return m.group(1).toLowerCase(Locale.ROOT);
        m = BARE_HANDLE.matcher(socialLinksJson);
        return m.find() ? m.group(1).toLowerCase(Locale.ROOT) : null;
    }
}
