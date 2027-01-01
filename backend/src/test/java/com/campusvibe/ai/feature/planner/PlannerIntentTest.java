package com.campusvibe.ai.feature.planner;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PlannerIntentTest {

    /** Thursday 2026-11-26, 14:30 in Montreal: the day the GDG workshop went missing. */
    private static final Instant NOW = montreal("2026-11-26T14:30");

    private static final List<PlannerIntent.Topic> CATALOGUE = List.of(
            new PlannerIntent.Topic("tech", "Technology", null),
            new PlannerIntent.Topic("software-development", "Software development", "tech"),
            new PlannerIntent.Topic("ai-machine-learning", "AI & machine learning", "tech"),
            new PlannerIntent.Topic("web-development", "Web development", "tech"),
            new PlannerIntent.Topic("data-science", "Data science", "tech"),
            new PlannerIntent.Topic("games", "Games", null),
            new PlannerIntent.Topic("board-games", "Board games", "games"),
            new PlannerIntent.Topic("food-drink", "Food & drink", null),
            new PlannerIntent.Topic("sports-fitness", "Sports & fitness", null),
            new PlannerIntent.Topic("running", "Running", "sports-fitness"),
            new PlannerIntent.Topic("careers", "Careers", "academic-career"),
            new PlannerIntent.Topic("hackathons", "Hackathons", "academic-career"));

    private static Instant montreal(String localDateTime) {
        return LocalDateTime.parse(localDateTime).atZone(PlannerDay.ZONE).toInstant();
    }

    private static PlannerIntent parse(String prompt) {
        return PlannerIntent.parse(prompt, List.of(), CATALOGUE, NOW);
    }

    @Test
    void techNamesTheGroupAndEveryChild() {
        assertThat(parse("suggest tech events happening today").topics()).containsExactlyInAnyOrder(
                "tech", "software-development", "ai-machine-learning", "web-development", "data-science");
    }

    @Test
    void synonymsAndLabelsNameTheirTopic() {
        assertThat(parse("any coding workshops?").topics()).containsExactly("software-development");
        assertThat(parse("AI talks").topics()).containsExactly("ai-machine-learning");
        assertThat(parse("something about machine learning").topics()).containsExactly("ai-machine-learning");
        assertThat(parse("hackathons this month").topics()).containsExactly("hackathons");
        assertThat(parse("career stuff").topics()).containsExactly("careers");
        assertThat(parse("free food").topics()).containsExactly("food-drink");
        assertThat(parse("board game night").topics()).contains("board-games");
    }

    @Test
    void wordsInsideOtherWordsAndAmbiguousLabelsNameNothing() {
        assertThat(parse("what's running right now?").topics()).isEmpty();
        assertThat(parse("anything fun to do?").topics()).isEmpty();
        assertThat(parse("said").topics()).isEmpty();
        assertThat(parse("webinars").topics()).isEmpty();
    }

    @Test
    void todayRunsFromNowToMidnight() {
        assertThat(parse("tech events today").range())
                .isEqualTo(new PlannerIntent.Window(NOW, montreal("2026-11-27T00:00")));
    }

    @Test
    void tonightRunsFromFiveOrNowToFourInTheMorning() {
        assertThat(parse("what's on tonight?").range())
                .isEqualTo(new PlannerIntent.Window(montreal("2026-11-26T17:00"), montreal("2026-11-27T04:00")));
        Instant late = montreal("2026-11-26T21:00");
        assertThat(PlannerIntent.parse("tonight", List.of(), CATALOGUE, late).range())
                .isEqualTo(new PlannerIntent.Window(late, montreal("2026-11-27T04:00")));
    }

    @Test
    void tomorrowIsTheNextMontrealDayAndWinsOverTonight() {
        PlannerIntent.Window tomorrow = new PlannerIntent.Window(montreal("2026-11-27T00:00"), montreal("2026-11-28T00:00"));
        assertThat(parse("anything tomorrow?").range()).isEqualTo(tomorrow);
        assertThat(parse("tomorrow night, not tonight").range())
                .isEqualTo(new PlannerIntent.Window(montreal("2026-11-27T17:00"), montreal("2026-11-28T04:00")));
    }

    @Test
    void thisWeekendIsFridayEveningToMondayAndStartsNowWhenInIt() {
        assertThat(parse("this weekend").range())
                .isEqualTo(new PlannerIntent.Window(montreal("2026-11-27T17:00"), montreal("2026-11-30T00:00")));
        Instant saturday = montreal("2026-11-28T11:00");
        assertThat(PlannerIntent.parse("weekend plans", List.of(), CATALOGUE, saturday).range())
                .isEqualTo(new PlannerIntent.Window(saturday, montreal("2026-11-30T00:00")));
    }

    @Test
    void nextWeekIsNextMondayToTheMondayAfter() {
        assertThat(parse("hackathons next week").range())
                .isEqualTo(new PlannerIntent.Window(montreal("2026-11-30T00:00"), montreal("2026-12-07T00:00")));
    }

    @Test
    void aDayAcrossTheClockChangeIsMontrealsDay() {
        // 2026-11-01 is 25 hours long in Montreal.
        Instant morning = montreal("2026-11-01T00:30");
        PlannerIntent.Window today = PlannerIntent.parse("today", List.of(), CATALOGUE, morning).range();
        assertThat(today.to()).isEqualTo(montreal("2026-11-02T00:00"));
        assertThat(java.time.Duration.between(today.from(), today.to()).toMinutes()).isEqualTo(24 * 60 + 30);
    }

    @Test
    void noPhraseMeansNoRangeAndTheUsualWindow() {
        PlannerIntent intent = parse("tech events");
        assertThat(intent.range()).isNull();
        assertThat(intent.window(NOW)).isEqualTo(new PlannerIntent.Window(NOW, NOW.plus(PlannerLimits.WINDOW)));
    }

    @Test
    void theWindowNeverStartsBeforeNow() {
        PlannerIntent tonight = parse("tonight");
        assertThat(tonight.window(montreal("2026-11-26T19:00")).from()).isEqualTo(montreal("2026-11-26T19:00"));
        PlannerIntent nextWeek = parse("next week");
        assertThat(nextWeek.window(NOW).to()).isEqualTo(montreal("2026-12-07T00:00"));
    }

    @Test
    void aFollowUpKeepsWhatItDoesNotReplace() {
        PlannerIntent tomorrow = PlannerIntent.parse("what about tomorrow?", List.of("tech events today"), CATALOGUE, NOW);
        assertThat(tomorrow.topics()).contains("tech", "ai-machine-learning");
        assertThat(tomorrow.range().from()).isEqualTo(montreal("2026-11-27T00:00"));

        PlannerIntent games = PlannerIntent.parse("any board games instead?", List.of("tech events today"), CATALOGUE, NOW);
        assertThat(games.topics()).contains("board-games").doesNotContain("tech");
        assertThat(games.range().to()).isEqualTo(montreal("2026-11-27T00:00"));
    }

    @Test
    void keywordTextDropsFillerAndKeepsWhatTheStudentIsAfter() {
        assertThat(PlannerIntent.keywordText("Suggest tech events happening today!")).isEqualTo("tech");
        assertThat(PlannerIntent.keywordText("any AI workshops tomorrow?")).isEqualTo("AI workshops");
        assertThat(PlannerIntent.keywordText("events today")).isEmpty();
        assertThat(PlannerIntent.keywordText(null)).isEmpty();
    }

    private static void means(String prompt, String from, String to) {
        assertThat(parse(prompt).range()).as(prompt)
                .isEqualTo(new PlannerIntent.Window(from == null ? NOW : montreal(from), montreal(to)));
    }

    @Test
    void daysWeeksAndMonthsByName() {
        // NOW is a Thursday, November 26.
        means("anything this Sunday", "2026-11-29T00:00", "2026-11-30T00:00");
        means("next Friday", "2026-12-04T00:00", "2026-12-05T00:00");
        means("on thursday", "2026-11-26T00:00", "2026-11-27T00:00");
        means("monday to wednesday", "2026-11-30T00:00", "2026-12-03T00:00");
        means("saturday morning", "2026-11-28T04:00", "2026-11-28T12:00");
        means("this week", null, "2026-11-30T00:00");
        means("next weekend", "2026-12-04T17:00", "2026-12-07T00:00");
        means("this month", null, "2026-12-01T00:00");
        means("next month", "2026-12-01T00:00", "2027-01-01T00:00");
        means("in the next two weeks", null, "2026-12-11T00:00");
        means("in 3 days", "2026-11-29T00:00", "2026-11-30T00:00");
    }

    @Test
    void datesAndMonthsRollIntoNextYear() {
        means("events on December 10", "2026-12-10T00:00", "2026-12-11T00:00");
        means("Dec 10th to 12th", "2026-12-10T00:00", "2026-12-13T00:00");
        means("the 5th of january", "2027-01-05T00:00", "2027-01-06T00:00");
        means("2027-02-25", "2027-02-25T00:00", "2027-02-26T00:00");
        means("anything in January?", "2027-01-01T00:00", "2027-02-01T00:00");
        assertThat(parse("february 30").range()).isNull();
        assertThat(parse("may I ask who runs the march?").range()).isNull();
        assertThat(parse("I sat in the sun").range()).isNull();
    }

    @Test
    void frenchNamesTheSameTimes() {
        means("des événements demain ?", "2026-11-27T00:00", "2026-11-28T00:00");
        means("Qu'est-ce qu'il y a ce soir ?", "2026-11-26T17:00", "2026-11-27T04:00");
        means("aujourd'hui", null, "2026-11-27T00:00");
        means("en fin de semaine", "2026-11-27T17:00", "2026-11-30T00:00");
        means("mercredi", "2026-12-02T00:00", "2026-12-03T00:00");
    }

    @Test
    void onlyAFollowUpKeepsTheDayBeforeIt() {
        for (String fresh : List.of("give me all the events", "find me a hackathon", "which events have I saved?")) {
            assertThat(PlannerIntent.parse(fresh, List.of("tech events today"), CATALOGUE, NOW).range()).as(fresh).isNull();
        }
        PlannerIntent short_ = PlannerIntent.parse("with food", List.of("anything today?"), CATALOGUE, NOW);
        assertThat(short_.range()).isNotNull();
        assertThat(short_.rangeInherited()).isTrue();
    }

    @Test
    void aChainOfFollowUpsReachesTheTopicThatStartedIt() {
        assertThat(PlannerIntent.parse("clubs like these", List.of("more like these", "tech clubs", "career fairs"),
                CATALOGUE, NOW).topics()).contains("tech").doesNotContain("careers");
    }

    /** BUG-084: two cultural events were introduced with the total of all three. */
    @Test
    void allOfAKindIsNotEverything() {
        for (String prompt : List.of("show me all the cultural events", "all free events", "list every spooky event",
                "all tech events", "tous les événements culturels")) {
            assertThat(parse(prompt).everything()).as(prompt).isFalse();
            assertThat(parse(prompt).everyOfKind()).as(prompt).isTrue();
        }
        for (String prompt : List.of("Give me all the events that are available on this platform.", "show me everything",
                "how many events are there?", "list all events this weekend", "all events after 6pm on December 3rd",
                "what is the last event on the calendar?", "tous les événements cette semaine",
                "sign me up for everything this weekend")) {
            assertThat(parse(prompt).everything()).as(prompt).isTrue();
            assertThat(parse(prompt).everyOfKind()).as(prompt).isFalse();
        }
    }

    @Test
    void theKindOfQuestion() {
        assertThat(parse("all the events happening").everything()).isTrue();
        assertThat(parse("happening").everything()).isTrue();
        assertThat(parse("all tech events").everything()).isFalse();
        assertThat(parse("clubs like these").others()).isTrue();
        assertThat(parse("tell me more about it").others()).isFalse();
        assertThat(parse("upcoming events from these clubs").aboutPrevious()).isTrue();
        assertThat(parse("what are the clubs I follow doing?").aboutFollowed()).isTrue();
        assertThat(parse("which clubs do I follow?").aboutFollowed()).isFalse();
        assertThat(parse("something for my interests").byInterests()).isTrue();
        assertThat(parse("people in my program").byProgram()).isTrue();
    }

    @Test
    void clubsAreFoundByNameButNotByAnEnglishWord() {
        List<PlannerClubNames.Named> clubs = List.of(
                new PlannerClubNames.Named("mais", "McGill Artificial Intelligence Society (MAIS)"),
                new PlannerClubNames.Named("mchacks", "McHacks"),
                new PlannerClubNames.Named("compete", "Compete McGill"),
                new PlannerClubNames.Named("books", "Book Club McGill"));
        assertThat(PlannerClubNames.in("tell me about MAIS", clubs)).containsExactly("mais");
        assertThat(PlannerClubNames.in("what is mchacks doing", clubs)).containsExactly("mchacks");
        assertThat(PlannerClubNames.in("suggest a book club", clubs)).containsExactly("books");
        assertThat(PlannerClubNames.in("is Compete any good?", clubs)).containsExactly("compete");
        assertThat(PlannerClubNames.in("Compete in what? I want to compete", clubs)).isEmpty();
        assertThat(PlannerClubNames.in("mais pourquoi", clubs)).isEmpty();
    }

    @Test
    void anHourAfterTheDayNarrowsIt() {
        PlannerIntent.Window evening = parse("what's on this evening after 9?").range();
        assertThat(evening.from().atZone(PlannerDay.ZONE).getHour()).isEqualTo(21);
        assertThat(parse("tomorrow after 10 am").range().from().atZone(PlannerDay.ZONE).getHour()).isEqualTo(10);
        assertThat(parse("after 9 december").range()).isEqualTo(parse("9 december").range());
    }
}
