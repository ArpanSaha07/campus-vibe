package com.campusvibe.ai.feature.planner;

import com.campusvibe.ai.feature.planner.PlannerAsks.Own;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class PlannerAsksTest {

    private static Set<String> tools(String prompt) {
        return PlannerAsks.tools(prompt, List.of());
    }

    /** BUG-082: the model followed a club it was only asked about. */
    @Test
    void onlyTheQuestionsThatAskForAnActionGetTools() throws Exception {
        for (JsonNode question : new ObjectMapper().readTree(new ClassPathResource("planner-questions.json").getInputStream())) {
            String ask = question.path("ask").asString();
            boolean action = question.path("group").asString().equals("Actions") && !ask.startsWith("buy me");
            List<String> earlier = new java.util.ArrayList<>();
            question.path("after").forEach(turn -> earlier.add(0, turn.path("ask").asString()));
            assertThat(!PlannerAsks.tools(ask, earlier).isEmpty()).as(ask).isEqualTo(action);
        }
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            Follow the chess club please        | follow_club
            can you follow McHacks for me       | follow_club
            I want to join the boxing club      | follow_club
            Actually, unfollow it               | unfollow_club
            sign me up for the career fair      | rsvp_event
            I'm going to the simul              | rsvp_event
            I want to go to the jazz night      | rsvp_event
            I can't make it to the hike         | cancel_rsvp
            bookmark the gala                   | save_event
            Add the gala to my calendar         | offer_calendar_link
            inscris-moi à la soirée jazz        | rsvp_event
            """)
    void actions(String prompt, String tool) {
        assertThat(tools(prompt)).contains(tool);
    }

    @ParameterizedTest
    @ValueSource(strings = {"suggest a book club", "book clubs", "I want to go to a party", "I want to join a tech club",
            "clubs to follow", "which clubs should I follow?", "what should I go to tonight?", "is it worth going to?",
            "what's on the calendar?", "events where I can register", "I'm bored", "Swap the first"})
    void searchesAreNotActions(String prompt) {
        assertThat(tools(prompt)).isEmpty();
    }

    @Test
    void aShortReplyLeansOnTheActionBeforeIt() {
        assertThat(PlannerAsks.tools("yes please", List.of("should I go to the gala?"))).contains("rsvp_event");
        assertThat(PlannerAsks.tools("undo that", List.of("follow McHacks"))).contains("unfollow_club");
        assertThat(PlannerAsks.tools("and the boxing club too", List.of("follow McHacks"))).containsExactly("follow_club");
        assertThat(PlannerAsks.tools("and what is on tonight?", List.of("follow McHacks"))).isEmpty();
        assertThat(PlannerAsks.tools("ok what about tomorrow?", List.of("follow McHacks"))).isEmpty();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            which events have I bookmarked?                            | SAVED
            show my saved events                                       | SAVED
            what am I going to this week?                              | GOING
            when is the thing I signed up for on Tuesday?              | GOING
            what do I have next week?                                  | ALL
            my events                                                  | ALL
            do any of my events clash?                                 | ALL
            what's my next event?                                      | NEXT
            what events did I go to?                                   | PAST
            find something that does not clash with my plans tomorrow  | NONE
            suggest events based on my interests                       | NONE
            cancel my rsvp to the gala                                 | NONE
            """)
    void ownEvents(String prompt, Own own) {
        assertThat(PlannerAsks.own(prompt, List.of())).isEqualTo(own);
    }

    @Test
    void whatAboutNextWeekStaysOnTheirOwnEvents() {
        assertThat(PlannerAsks.own("what about next week?", List.of("what am I going to this week?"))).isEqualTo(Own.GOING);
        assertThat(PlannerAsks.own("free food?", List.of("my events"))).isEqualTo(Own.NONE);
    }

    @Test
    void languageFriendsAndSwaps() {
        assertThat(PlannerAsks.inFrench("des clubs de technologie")).isTrue();
        assertThat(PlannerAsks.inFrench("I want to practise my French")).isFalse();
        assertThat(PlannerAsks.whoIsGoing("who is going to the jazz night?")).isTrue();
        assertThat(PlannerAsks.swapped("Swap the first", 3)).hasValue(0);
        assertThat(PlannerAsks.swapped("replace the last one", 3)).hasValue(2);
        assertThat(PlannerAsks.swapped("swap the fourth", 3)).isEmpty();
    }

    /** BUG-082: the model followed all six clubs it had shown. */
    @Test
    void bothIsUnclearAfterMoreThanTwo() {
        assertThat(PlannerAsks.unclearBoth("follow both", 6)).isTrue();
        assertThat(PlannerAsks.unclearBoth("Follow both of them please!", 3)).isTrue();
        assertThat(PlannerAsks.unclearBoth("follow both", 2)).isFalse();
        assertThat(PlannerAsks.unclearBoth("follow both McHacks and MAIS", 6)).isFalse();
        assertThat(PlannerAsks.unclearBoth("follow them all", 6)).isFalse();
    }
}
