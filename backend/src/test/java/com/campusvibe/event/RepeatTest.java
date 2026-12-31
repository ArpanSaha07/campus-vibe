package com.campusvibe.event;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RepeatTest {

    private static List<String> dates(Repeat repeat, String first, String until) {
        return repeat.datesFrom(LocalDate.parse(first), LocalDate.parse(until)).stream().map(LocalDate::toString).toList();
    }

    @Test
    void weeksCountFromTheFirstDayAndTheLastDayIsIncluded() {
        assertThat(dates(Repeat.WEEKLY, "2027-01-12", "2027-01-26"))
                .containsExactly("2027-01-12", "2027-01-19", "2027-01-26");
        assertThat(dates(Repeat.BIWEEKLY, "2027-01-12", "2027-02-08"))
                .containsExactly("2027-01-12", "2027-01-26");
    }

    @Test
    void aMonthKeepsItsWeekday() {
        // The second Tuesday.
        assertThat(dates(Repeat.MONTHLY, "2027-01-12", "2027-04-30"))
                .containsExactly("2027-01-12", "2027-02-09", "2027-03-09", "2027-04-13");
        // The fifth Friday, which February does not have, so its last one.
        assertThat(dates(Repeat.MONTHLY, "2027-01-29", "2027-03-31"))
                .containsExactly("2027-01-29", "2027-02-26", "2027-03-26");
    }
}
