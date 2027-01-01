package com.campusvibe.ai.feature.planner;

import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The stretch of time a prompt names, in Montreal days: <em>tonight</em>,
 * <em>this Sunday</em>, <em>December 10</em>, <em>in the next two weeks</em>,
 * <em>ce soir</em>. Text arrives through {@link PlannerIntent#normalise}: lower
 * case, no accents, every other character a space.
 *
 * <p>The most exact reading wins, so a date is tried before a weekday and a
 * weekday before a week. A word with a common other sense (<em>may</em>,
 * <em>march</em>, <em>sun</em>, <em>sat</em>) counts only after a word that
 * makes it a date.
 */
final class PlannerDates {

    private static final LocalTime EVENING = LocalTime.of(17, 0);
    private static final LocalTime LATE_NIGHT_END = LocalTime.of(4, 0);

    private static final String MONTH = "(january|february|march|april|may|june|july|august|september|october"
            + "|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec"
            + "|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)";
    private static final List<String> MONTH_STARTS = List.of(
            "jan", "feb fev", "mar", "apr avr", "may mai", "jun juin", "jul juil", "aug aou", "sep", "oct", "nov", "dec");
    private static final String NTH = "(\\d{1,2})(?:st|nd|rd|th|er)?";

    private static final Pattern ISO = Pattern.compile("\\b(20\\d\\d) (\\d{1,2}) (\\d{1,2})\\b");
    private static final Pattern MONTH_DAY = Pattern.compile(
            "\\b" + MONTH + " (?:the )?" + NTH + "\\b(?: (?:to|until|through) (?:" + MONTH + " )?" + NTH + "\\b)?");
    private static final Pattern DAY_MONTH = Pattern.compile("\\b" + NTH + " (?:of )?" + MONTH + "\\b");
    private static final Pattern WHOLE_MONTH = Pattern.compile(
            "\\b(?:in|during|for|of|this|next|en|early|late|mid|all) " + MONTH + "\\b");

    private static final String WEEKDAY = "(monday|tuesday|wednesday|thursday|friday|saturday|sunday"
            + "|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|tues|thurs|thur|thu|fri)s?";
    private static final Map<String, DayOfWeek> WEEKDAYS = Map.ofEntries(
            Map.entry("mon", DayOfWeek.MONDAY), Map.entry("lun", DayOfWeek.MONDAY),
            Map.entry("tue", DayOfWeek.TUESDAY), Map.entry("mar", DayOfWeek.TUESDAY),
            Map.entry("wed", DayOfWeek.WEDNESDAY), Map.entry("mer", DayOfWeek.WEDNESDAY),
            Map.entry("thu", DayOfWeek.THURSDAY), Map.entry("jeu", DayOfWeek.THURSDAY),
            Map.entry("fri", DayOfWeek.FRIDAY), Map.entry("ven", DayOfWeek.FRIDAY),
            Map.entry("sat", DayOfWeek.SATURDAY), Map.entry("sam", DayOfWeek.SATURDAY),
            Map.entry("sun", DayOfWeek.SUNDAY), Map.entry("dim", DayOfWeek.SUNDAY));
    private static final Pattern NAMED_DAY = Pattern.compile("\\b(?:(next) )?" + WEEKDAY + "\\b");
    private static final Pattern SHORT_DAY = Pattern.compile("\\b(next|this|on) (mon|tue|wed|sat|sun)\\b");

    private static final Pattern TOMORROW = Pattern.compile("\\b(tomorrow|tommorow|tomorow|tmrw|tmr|tmw|demain)\\b");
    private static final Pattern TONIGHT = Pattern.compile("\\b(tonight|tonite|2nite|this evening|ce soir)\\b");
    private static final Pattern TODAY = Pattern.compile(
            "\\b(today|2day|this morning|this afternoon|aujourd hui|aujourdhui|cet apres midi|ce matin)\\b");
    private static final Pattern NEXT_WEEKEND = Pattern.compile("\\b(next weekend|next week end|weekend after)\\b");
    private static final Pattern WEEKEND = Pattern.compile("\\b(weekends?|week end|wknd|fin de semaine)\\b");
    private static final Pattern NEXT_WEEK = Pattern.compile("\\b(next week|semaine prochaine)\\b");
    private static final Pattern THIS_WEEK = Pattern.compile("\\b(this week|rest of the week|cette semaine)\\b");
    private static final Pattern NEXT_MONTH = Pattern.compile("\\b(next month|mois prochain)\\b");
    private static final Pattern THIS_MONTH = Pattern.compile("\\b(this month|ce mois|ce mois ci)\\b");
    private static final Pattern COMING = Pattern.compile("\\b(?:next|coming|within|following) "
            + "(?:the next )?(\\d{1,2}|couple of|couple|few|two|three|four|five|six|seven|ten) (day|week|month)s?\\b");
    private static final Pattern FROM_NOW = Pattern.compile(
            "\\bin (\\d{1,2}|a|two|three|four|five|six|seven|ten) (day|week)s?\\b");
    private static final Map<String, Integer> NUMBERS = Map.ofEntries(
            Map.entry("a", 1), Map.entry("couple", 2), Map.entry("couple of", 2), Map.entry("two", 2),
            Map.entry("few", 3), Map.entry("three", 3), Map.entry("four", 4), Map.entry("five", 5),
            Map.entry("six", 6), Map.entry("seven", 7), Map.entry("ten", 10));

    private static final Pattern MORNING = Pattern.compile("\\b(morning|matin)\\b");
    private static final Pattern AFTERNOON = Pattern.compile("\\b(afternoon|apres midi)\\b");
    private static final Pattern NIGHT = Pattern.compile("\\b(night|evening|soir|soiree)\\b");

    private static final Pattern AFTER_HOUR = Pattern.compile(
            "\\b(?:after|past|apres) (\\d{1,2})(?: ?(am|pm|h))?\\b(?! " + MONTH + ")");

    private PlannerDates() {}

    static Optional<PlannerIntent.Window> rangeIn(String text, Instant now) {
        return dayIn(text, now).map(window -> afterHour(text, window));
    }

    /** <em>Tonight after 9</em>: the same day, from that hour. Before noon is read as the evening unless it says am. */
    private static PlannerIntent.Window afterHour(String text, PlannerIntent.Window window) {
        Matcher after = AFTER_HOUR.matcher(text);
        if (!after.find()) {
            return window;
        }
        int hour = Integer.parseInt(after.group(1));
        String half = after.group(2);
        if (hour < 12 && !"am".equals(half)) {
            hour += 12;
        } else if (hour == 12 && "am".equals(half)) {
            hour = 0;
        }
        Instant from = hour > 23 ? window.from() : at(PlannerDay.of(window.from()), LocalTime.of(hour, 0));
        return from.isAfter(window.from()) && from.isBefore(window.to())
                ? new PlannerIntent.Window(from, window.to()) : window;
    }

    private static Optional<PlannerIntent.Window> dayIn(String text, Instant now) {
        if (text.isBlank()) {
            return Optional.empty();
        }
        ZonedDateTime local = now.atZone(PlannerDay.ZONE);
        LocalDate day = local.toLocalDate();

        Optional<LocalDate[]> dates = datesIn(text, day);
        if (dates.isPresent()) {
            LocalDate[] range = dates.get();
            return Optional.of(range[1].equals(range[0].plusDays(1))
                    ? partOf(text, range[0]) : days(range[0], range[1]));
        }
        if (TOMORROW.matcher(text).find()) {
            return Optional.of(partOf(text, day.plusDays(1)));
        }
        if (TONIGHT.matcher(text).find()) {
            Instant evening = at(day, EVENING);
            return Optional.of(new PlannerIntent.Window(evening.isAfter(now) ? evening : now,
                    at(day.plusDays(1), LATE_NIGHT_END)));
        }
        if (TODAY.matcher(text).find()) {
            PlannerIntent.Window part = partOf(text, day);
            return Optional.of(part.to().isAfter(now) && !part.equals(days(day, day.plusDays(1)))
                    ? new PlannerIntent.Window(part.from().isAfter(now) ? part.from() : now, part.to())
                    : new PlannerIntent.Window(now, at(day.plusDays(1), LocalTime.MIDNIGHT)));
        }
        if (NEXT_WEEKEND.matcher(text).find()) {
            LocalDate friday = weekendOf(day).plusWeeks(1);
            return Optional.of(new PlannerIntent.Window(at(friday, EVENING), at(friday.plusDays(3), LocalTime.MIDNIGHT)));
        }
        Optional<PlannerIntent.Window> weekday = weekdayIn(text, day);
        if (weekday.isPresent()) {
            return weekday;
        }
        if (WEEKEND.matcher(text).find()) {
            LocalDate friday = weekendOf(day);
            Instant start = at(friday, EVENING);
            return Optional.of(new PlannerIntent.Window(start.isAfter(now) ? start : now,
                    at(friday.plusDays(3), LocalTime.MIDNIGHT)));
        }
        Matcher coming = COMING.matcher(text);
        if (coming.find()) {
            LocalDate end = plus(day, number(coming.group(1)), coming.group(2)).plusDays(1);
            return Optional.of(new PlannerIntent.Window(now, at(end, LocalTime.MIDNIGHT)));
        }
        Matcher fromNow = FROM_NOW.matcher(text);
        if (fromNow.find()) {
            LocalDate then = plus(day, number(fromNow.group(1)), fromNow.group(2));
            if (fromNow.group(2).equals("day")) {
                return Optional.of(partOf(text, then));
            }
            LocalDate monday = then.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            return Optional.of(days(monday, monday.plusDays(7)));
        }
        LocalDate nextMonday = day.with(TemporalAdjusters.next(DayOfWeek.MONDAY));
        boolean thisWeek = THIS_WEEK.matcher(text).find();
        if (NEXT_WEEK.matcher(text).find()) {
            return Optional.of(thisWeek ? new PlannerIntent.Window(now, at(nextMonday.plusDays(7), LocalTime.MIDNIGHT))
                    : days(nextMonday, nextMonday.plusDays(7)));
        }
        if (thisWeek) {
            return Optional.of(new PlannerIntent.Window(now, at(nextMonday, LocalTime.MIDNIGHT)));
        }
        LocalDate nextMonth = day.with(TemporalAdjusters.firstDayOfNextMonth());
        if (NEXT_MONTH.matcher(text).find()) {
            return Optional.of(days(nextMonth, nextMonth.plusMonths(1)));
        }
        if (THIS_MONTH.matcher(text).find()) {
            return Optional.of(new PlannerIntent.Window(now, at(nextMonth, LocalTime.MIDNIGHT)));
        }
        return Optional.empty();
    }

    /** The first day and the day after the last, for a prompt that names a date or a month. */
    private static Optional<LocalDate[]> datesIn(String text, LocalDate today) {
        try {
            Matcher iso = ISO.matcher(text);
            if (iso.find()) {
                LocalDate date = LocalDate.of(Integer.parseInt(iso.group(1)), Integer.parseInt(iso.group(2)),
                        Integer.parseInt(iso.group(3)));
                return Optional.of(new LocalDate[] {date, date.plusDays(1)});
            }
            Matcher monthDay = MONTH_DAY.matcher(text);
            if (monthDay.find()) {
                LocalDate first = next(month(monthDay.group(1)), Integer.parseInt(monthDay.group(2)), today);
                LocalDate last = first;
                if (monthDay.group(4) != null) {
                    int month = monthDay.group(3) == null ? first.getMonthValue() : month(monthDay.group(3));
                    last = next(month, Integer.parseInt(monthDay.group(4)), first);
                }
                return Optional.of(new LocalDate[] {first, last.plusDays(1)});
            }
            Matcher dayMonth = DAY_MONTH.matcher(text);
            if (dayMonth.find()) {
                LocalDate date = next(month(dayMonth.group(2)), Integer.parseInt(dayMonth.group(1)), today);
                return Optional.of(new LocalDate[] {date, date.plusDays(1)});
            }
        } catch (DateTimeException e) {
            // February 30: not a date, so nothing was named.
            return Optional.empty();
        }
        Matcher whole = WHOLE_MONTH.matcher(text);
        if (whole.find()) {
            int month = month(whole.group(1));
            LocalDate first = LocalDate.of(today.getYear() + (month < today.getMonthValue() ? 1 : 0), month, 1);
            return Optional.of(new LocalDate[] {first, first.plusMonths(1)});
        }
        return Optional.empty();
    }

    /** One weekday, or from the first named to the last: <em>Monday to Wednesday</em>. */
    private static Optional<PlannerIntent.Window> weekdayIn(String text, LocalDate today) {
        List<LocalDate> named = new ArrayList<>();
        for (Pattern pattern : List.of(NAMED_DAY, SHORT_DAY)) {
            Matcher matcher = pattern.matcher(text);
            while (matcher.find()) {
                DayOfWeek weekday = WEEKDAYS.get(matcher.group(2).substring(0, 3));
                // Next Friday, said on a Thursday, is the one in next week.
                named.add("next".equals(matcher.group(1))
                        ? today.with(TemporalAdjusters.next(DayOfWeek.MONDAY)).with(TemporalAdjusters.nextOrSame(weekday))
                        : today.with(TemporalAdjusters.nextOrSame(weekday)));
            }
        }
        if (named.isEmpty()) {
            return Optional.empty();
        }
        LocalDate first = named.get(0);
        LocalDate last = named.get(named.size() - 1);
        if (last.isBefore(first)) {
            last = last.plusWeeks(1);
        }
        return Optional.of(first.equals(last) ? partOf(text, first) : days(first, last.plusDays(1)));
    }

    /** The morning, afternoon or evening of a day when the text names one, else all of it. */
    private static PlannerIntent.Window partOf(String text, LocalDate day) {
        if (MORNING.matcher(text).find()) {
            return new PlannerIntent.Window(at(day, LATE_NIGHT_END), at(day, LocalTime.NOON));
        }
        if (AFTERNOON.matcher(text).find()) {
            return new PlannerIntent.Window(at(day, LocalTime.NOON), at(day, EVENING));
        }
        if (NIGHT.matcher(text).find()) {
            return new PlannerIntent.Window(at(day, EVENING), at(day.plusDays(1), LATE_NIGHT_END));
        }
        return days(day, day.plusDays(1));
    }

    /** The Friday of the weekend under way, or of the next one. */
    private static LocalDate weekendOf(LocalDate day) {
        DayOfWeek weekday = day.getDayOfWeek();
        boolean inIt = weekday == DayOfWeek.FRIDAY || weekday == DayOfWeek.SATURDAY || weekday == DayOfWeek.SUNDAY;
        return day.with(inIt ? TemporalAdjusters.previousOrSame(DayOfWeek.FRIDAY)
                : TemporalAdjusters.nextOrSame(DayOfWeek.FRIDAY));
    }

    private static int month(String name) {
        for (int i = 0; i < MONTH_STARTS.size(); i++) {
            for (String start : MONTH_STARTS.get(i).split(" ")) {
                if (name.startsWith(start)) return i + 1;
            }
        }
        throw new IllegalArgumentException("Not a month: " + name);
    }

    /** The first such date that is not before {@code from}. */
    private static LocalDate next(int month, int dayOfMonth, LocalDate from) {
        LocalDate date = LocalDate.of(from.getYear(), month, dayOfMonth);
        return date.isBefore(from) ? date.plusYears(1) : date;
    }

    private static int number(String word) {
        return NUMBERS.containsKey(word) ? NUMBERS.get(word) : Integer.parseInt(word);
    }

    private static LocalDate plus(LocalDate day, int count, String unit) {
        return switch (unit) {
            case "day" -> day.plusDays(count);
            case "week" -> day.plusWeeks(count);
            default -> day.plusMonths(count);
        };
    }

    private static PlannerIntent.Window days(LocalDate first, LocalDate end) {
        return new PlannerIntent.Window(at(first, LocalTime.MIDNIGHT), at(end, LocalTime.MIDNIGHT));
    }

    private static Instant at(LocalDate day, LocalTime time) {
        return day.atTime(time).atZone(PlannerDay.ZONE).toInstant();
    }
}
