package com.campusvibe.instagram;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.*;

/**
 * The pure decisions of the import: turning Claude's local dates into instants,
 * judging whether two titles name the same event, and whether a candidate is
 * good enough to publish without a human. No Spring, no database, so every rule
 * here has a unit test.
 */
final class CandidateRules {

    private static final java.util.regex.Pattern HANDLE = java.util.regex.Pattern.compile("[a-z0-9._]{1,30}");
    private static final java.util.regex.Pattern AT_HANDLE = java.util.regex.Pattern.compile("@([A-Za-z0-9._]{1,30})");

    /**
     * The handle of the account hosting a reposted event, or null.
     *
     * <p>Only a handle the story itself shows is accepted: one of its mentions
     * or tags, or one written in the image text or the caption. Claude reads
     * the handle off the poster, but a handle it inferred from a name, or one
     * planted in a caption as an instruction, would otherwise move an event to
     * any club; requiring it in the evidence keeps the choice to what the
     * story says. The posting account is never its own host.
     *
     * @param claimed  the handle Claude returned, with or without @
     * @param hostedBy the host's name as Claude wrote it; an @handle inside it
     *                 is used when {@code claimed} is empty (rows from before V44)
     */
    static String verifiedHostHandle(String claimed, String hostedBy, String postingHandle,
                                     java.util.Collection<String> mentions, String ocrText, String caption) {
        String found = normaliseHandle(claimed);
        if (found == null && hostedBy != null) {
            java.util.regex.Matcher m = AT_HANDLE.matcher(hostedBy);
            if (m.find()) found = normaliseHandle(m.group(1));
        }
        final String handle = found;
        if (handle == null || handle.equals(postingHandle)) return null;
        if (mentions != null && mentions.stream().anyMatch(x -> handle.equals(normaliseHandle(x)))) return handle;
        if (writtenIn(ocrText, handle) || writtenIn(caption, handle)) return handle;
        return null;
    }

    private static String normaliseHandle(String raw) {
        if (raw == null) return null;
        String h = raw.strip().toLowerCase(java.util.Locale.ROOT);
        if (h.startsWith("@")) h = h.substring(1);
        // A handle never ends in a dot; one does when a sentence ends after it.
        while (h.endsWith(".")) h = h.substring(0, h.length() - 1);
        return HANDLE.matcher(h).matches() ? h : null;
    }

    /** The handle as a whole token: not part of a longer handle on either side. */
    private static boolean writtenIn(String text, String handle) {
        if (text == null) return false;
        String t = text.toLowerCase(java.util.Locale.ROOT);
        int from = 0;
        while (true) {
            int i = t.indexOf(handle, from);
            if (i < 0) return false;
            int end = i + handle.length();
            boolean before = i == 0 || !isHandleChar(t.charAt(i - 1));
            // A trailing dot ends a sentence, not the handle.
            boolean after = end == t.length() || !isHandleChar(t.charAt(end))
                    || (t.charAt(end) == '.' && (end + 1 == t.length() || !isHandleChar(t.charAt(end + 1))));
            if (before && after) return true;
            from = i + 1;
        }
    }

    private static boolean isHandleChar(char c) {
        return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '.' || c == '_';
    }

    private CandidateRules() {}

    /** The place of an event whose post says that it is still to be announced. */
    static final String PLACE_TBD = "TBD";
    private static final java.util.regex.Pattern TBD = java.util.regex.Pattern.compile(
            "(?:(?:location|venue|place|room)\\s*:?\\s*)?(?:is\\s+)?(?:tbd|tba|tbc|to be (?:announced|determined|confirmed|decided))\\W*",
            java.util.regex.Pattern.CASE_INSENSITIVE);

    /** Events further out than this are held for review: usually a misread year. */
    static final Duration MAX_LEAD_TIME = Duration.ofDays(180);

    static final Duration MAX_EVENT_LENGTH = Duration.ofDays(14);

    private static final Set<String> STOPWORDS = Set.of(
            "the", "a", "an", "and", "of", "at", "for", "with", "x", "to", "in", "on", "our", "your",
            "le", "la", "les", "de", "du", "des", "et");

    record Times(Instant start, boolean startTimeKnown, Instant end, boolean endEstimated) {}

    /**
     * Local Montreal date and time strings to instants. A missing start time
     * makes an all-day event (midnight to 23:59) with {@code startTimeKnown=false};
     * the published description then says the time was not announced. A missing
     * end after a known start becomes start plus the default length, flagged as
     * estimated.
     */
    static Times resolveTimes(String startDate, String startTime, String endDate, String endTime,
                              ZoneId zone, Duration defaultDuration) {
        LocalDate sd = parseDate(startDate);
        if (sd == null) {
            return new Times(null, false, null, false);
        }
        LocalTime st = parseTime(startTime);
        Instant start = sd.atTime(st == null ? LocalTime.MIDNIGHT : st).atZone(zone).toInstant();

        LocalDate ed = parseDate(endDate);
        LocalTime et = parseTime(endTime);
        Instant end = null;
        boolean estimated = false;
        if (et != null) {
            end = (ed == null ? sd : ed).atTime(et).atZone(zone).toInstant();
            // "10 PM - 2 AM" with no end date ends the next day.
            if (ed == null && !end.isAfter(start)) {
                end = sd.plusDays(1).atTime(et).atZone(zone).toInstant();
            }
        } else if (ed != null && ed.isAfter(sd)) {
            end = ed.atTime(23, 59).atZone(zone).toInstant();
            estimated = st != null;
        } else if (st == null) {
            end = sd.atTime(23, 59).atZone(zone).toInstant();
        }
        if (end == null || !end.isAfter(start)) {
            end = start.plus(defaultDuration);
            estimated = true;
        }
        return new Times(start, st != null, end, estimated);
    }

    static LocalDate parseDate(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return LocalDate.parse(s.trim());
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    static LocalTime parseTime(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.trim();
        if (t.matches("\\d:\\d\\d")) t = "0" + t;
        try {
            return LocalTime.parse(t);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    static Integer parseCapacity(String s) {
        if (s == null) return null;
        String digits = s.replaceAll("[^0-9]", "");
        if (digits.isEmpty() || digits.length() > 6) return null;
        try {
            int n = Integer.parseInt(digits);
            return n > 0 ? n : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** "" and whitespace to null, everything else trimmed and length-capped. */
    static String clean(String s, int max) {
        if (s == null) return null;
        String t = s.strip();
        if (t.isEmpty()) return null;
        return t.length() > max ? t.substring(0, max) : t;
    }

    /** The place, with every way of writing that it is not known yet made one. */
    static String cleanPlace(String s) {
        String place = clean(s, 300);
        return place != null && TBD.matcher(place).matches() ? PLACE_TBD : place;
    }

    /** Facts that fit the event page: both halves, at most four, one per heading. */
    static List<StoryExtraction.Note> cleanNotes(List<StoryExtraction.Note> notes) {
        List<StoryExtraction.Note> kept = new ArrayList<>();
        for (StoryExtraction.Note n : notes == null ? List.<StoryExtraction.Note>of() : notes) {
            String title = n == null ? null : shorten(n.title(), 40);
            String text = n == null ? null : shorten(n.text(), 120);
            if (title == null || text == null || kept.size() == 4
                    || kept.stream().anyMatch(had -> had.title().equalsIgnoreCase(title))) continue;
            kept.add(new StoryExtraction.Note(title, text));
        }
        return kept;
    }

    /** Cut after a whole word, with an ellipsis, when it is too long. */
    private static String shorten(String s, int max) {
        String t = clean(s, Integer.MAX_VALUE);
        if (t == null || t.length() <= max) return t;
        int space = t.lastIndexOf(' ', max - 1);
        return t.substring(0, space > 0 ? space : max - 1).stripTrailing() + "…";
    }

    /** The accounts named as running it together, as far as the story itself shows their handles. */
    static List<String> verifiedHandles(List<String> names, String postingHandle,
                                        Collection<String> mentions, String ocrText, String caption) {
        return names.stream().map(name -> verifiedHostHandle(name.startsWith("@") ? name : null, name, postingHandle,
                        mentions, ocrText, caption))
                .filter(Objects::nonNull).distinct().toList();
    }

    /** Only http(s) URLs, so a stored link can never be javascript: or data:. */
    static String cleanUrl(String s) {
        String t = clean(s, 500);
        if (t == null) return null;
        String lower = t.toLowerCase(Locale.ROOT);
        if (!lower.startsWith("https://") && !lower.startsWith("http://")) {
            if (lower.matches("^[a-z0-9.-]+\\.[a-z]{2,}(/.*)?$")) return "https://" + t;
            return null;
        }
        return t;
    }

    // ------------------------------------------------------------- duplicates

    /** 0..1 likeness of two event titles; 1 when one contains the other. */
    static double titleSimilarity(String a, String b) {
        Set<String> ta = tokens(a);
        Set<String> tb = tokens(b);
        if (ta.isEmpty() || tb.isEmpty()) return 0;
        String na = String.join(" ", new TreeSet<>(ta));
        String nb = String.join(" ", new TreeSet<>(tb));
        if (na.equals(nb) || ta.containsAll(tb) || tb.containsAll(ta)) return 1;
        Set<String> inter = new HashSet<>(ta);
        inter.retainAll(tb);
        Set<String> union = new HashSet<>(ta);
        union.addAll(tb);
        return (double) inter.size() / union.size();
    }

    static boolean sameEvent(String titleA, Instant startA, String titleB, Instant startB) {
        return sameEvent(titleA, startA, titleB, startB, false);
    }

    /**
     * {@code dayOnly} when either side has a date but no time: it starts at
     * midnight, so a "TONIGHT" reminder sits 20 hours from the 8 pm show it is
     * about. The window widens to the whole day.
     */
    static boolean sameEvent(String titleA, Instant startA, String titleB, Instant startB, boolean dayOnly) {
        if (startA == null || startB == null) return false;
        long minutes = Math.abs(Duration.between(startA, startB).toMinutes());
        double similarity = titleSimilarity(titleA, titleB);
        if (dayOnly) return minutes <= 24 * 60 && similarity >= 0.5;
        // At the same time, similar titles are one event. Hours apart, only near-identical
        // ones are: "Redbirds Basketball vs Concordia" at 8 is not the 6 pm Martlets game.
        if (minutes <= 30) return similarity >= 0.5;
        return minutes <= 12 * 60 && similarity >= 0.8;
    }

    /**
     * The same time slot at the same place: one poster reshared by several
     * accounts, whose titles OCR reads differently every time.
     */
    static boolean sameSlot(Instant startA, String locationA, Instant startB, String locationB) {
        if (startA == null || startB == null || locationA == null || locationB == null) return false;
        if (Math.abs(Duration.between(startA, startB).toMinutes()) > 30) return false;
        // Two events that are both online, or both somewhere to be announced, share nothing.
        if (NO_PLACE.contains(locationA.toLowerCase(Locale.ROOT))) return false;
        return titleSimilarity(locationA, locationB) >= 0.5;
    }

    private static final Set<String> NO_PLACE = Set.of("tbd", "online", "mcgill", "mcgill university");

    /**
     * Whether two clubs that are known to differ posted one event they run
     * together. Strict, because two clubs often have something on at once: the
     * same time, nearly the same name, and no two places that disagree.
     */
    static boolean sameJointEvent(String titleA, Instant startA, String locationA,
                                  String titleB, Instant startB, String locationB) {
        if (startA == null || startB == null) return false;
        return Math.abs(Duration.between(startA, startB).toMinutes()) <= 30
                && titleSimilarity(titleA, titleB) >= 0.8
                && (locationA == null || locationB == null || titleSimilarity(locationA, locationB) >= 0.5);
    }

    private static Set<String> tokens(String s) {
        Set<String> out = new LinkedHashSet<>();
        if (s == null) return out;
        String norm = java.text.Normalizer.normalize(s.toLowerCase(Locale.ROOT), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("[^a-z0-9 ]", " ");
        for (String t : norm.split("\\s+")) {
            if (t.length() > 1 && !STOPWORDS.contains(t)) out.add(t);
        }
        return out;
    }

    // ----------------------------------------------------------- auto-publish

    /**
     * What a person has to check before this candidate goes up, in words they
     * read on the draft. Empty means it publishes by itself.
     *
     * <p>A post that does not say when it starts or where it is waits for
     * somebody who knows (Arpan, 2026-12-31). One that says the place is still to
     * be announced does not: {@link #PLACE_TBD}. A missing price, end, type or
     * fact never holds an event back; it stays empty.
     */
    static List<String> publishBlockers(InstagramEventCandidate c, boolean autoPublishEnabled,
                                        double minConfidence, Instant now) {
        List<String> reasons = new ArrayList<>();
        if (!autoPublishEnabled) reasons.add("Publishing by itself is turned off");
        String cls = c.getClassification();
        if (!"UPCOMING_EVENT".equals(cls) && !"EVENT_REMINDER".equals(cls)) {
            reasons.add("This may not be an upcoming event");
        }
        if (c.getTitle() == null) reasons.add("The title is missing");
        if (c.getDateTime() == null) {
            reasons.add("The date is missing");
        } else {
            if (c.getEndTime() != null && !c.getEndTime().isAfter(now)) reasons.add("It may be over already");
            if (c.getDateTime().isAfter(now.plus(MAX_LEAD_TIME))) {
                reasons.add("It is more than 6 months away, so the year may be wrong");
            }
            if (c.getEndTime() == null || !c.getEndTime().isAfter(c.getDateTime())
                    || c.getEndTime().isAfter(c.getDateTime().plus(MAX_EVENT_LENGTH))) {
                reasons.add("The end time may be wrong");
            }
        }
        if (!Boolean.TRUE.equals(c.getStartTimeKnown())) reasons.add("The start time is missing");
        if (c.getLocation() == null) reasons.add("The place is missing");
        List<String> unsure = c.getUncertainFields();
        if (c.getDateTime() != null && unsure.contains("startDate")) reasons.add("The date may be wrong");
        if (Boolean.TRUE.equals(c.getStartTimeKnown()) && unsure.contains("startTime")) {
            reasons.add("The start time may be wrong");
        }
        if (c.getLocation() != null && unsure.contains("location")) reasons.add("The place may be wrong");
        if (c.getPrice() != null && unsure.contains("price")) reasons.add("The price may be wrong");
        if (c.getWarnings().stream().anyMatch(w -> w.toLowerCase(Locale.ROOT).contains("cancel"))) {
            reasons.add("It may be cancelled");
        }
        // Last, and only on its own: what is above already says what was unclear.
        if (reasons.isEmpty() && (c.getConfidence() == null || c.getConfidence() < minConfidence)) {
            reasons.add("The post was hard to read, so check every field");
        }
        return reasons;
    }

    static List<String> missingFields(InstagramEventCandidate c) {
        List<String> missing = new ArrayList<>();
        if (c.getTitle() == null) missing.add("title");
        if (c.getDescription() == null) missing.add("description");
        if (c.getDateTime() == null) missing.add("dateTime");
        else if (!Boolean.TRUE.equals(c.getStartTimeKnown())) missing.add("startTime");
        if (Boolean.TRUE.equals(c.getEndTimeEstimated())) missing.add("endTime");
        if (c.getLocation() == null) missing.add("location");
        if (c.getPrice() == null) missing.add("price");
        if (c.getCapacity() == null) missing.add("capacity");
        return missing;
    }
}
