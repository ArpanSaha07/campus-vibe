package com.campusvibe.event;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;

/** How often an event comes back. */
public enum Repeat {
    WEEKLY,
    BIWEEKLY,
    /** On the same weekday of the month: the second Tuesday stays the second Tuesday. */
    MONTHLY,
    /** On dates the club picked, which follow no rule. */
    CUSTOM;

    /** Every day it happens, from {@code first} up to and including {@code until}. */
    List<LocalDate> datesFrom(LocalDate first, LocalDate until) {
        List<LocalDate> dates = new ArrayList<>();
        LocalDate date = first;
        for (int i = 1; !date.isAfter(until); i++) {
            dates.add(date);
            date = switch (this) {
                case WEEKLY -> first.plusWeeks(i);
                case BIWEEKLY -> first.plusWeeks(2L * i);
                case MONTHLY -> sameWeekday(first, first.withDayOfMonth(1).plusMonths(i));
                case CUSTOM -> throw new IllegalStateException("Custom dates follow no rule");
            };
        }
        return dates;
    }

    private static LocalDate sameWeekday(LocalDate first, LocalDate month) {
        DayOfWeek day = first.getDayOfWeek();
        int nth = (first.getDayOfMonth() - 1) / 7 + 1;
        // Not every month has a fifth one, so the fifth means the last.
        return month.with(nth == 5
                ? TemporalAdjusters.lastInMonth(day)
                : TemporalAdjusters.dayOfWeekInMonth(nth, day));
    }
}
