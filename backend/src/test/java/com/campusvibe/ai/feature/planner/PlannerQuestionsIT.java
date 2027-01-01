package com.campusvibe.ai.feature.planner;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.JsonNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Every question in {@code planner-questions.json}: what a student might type,
 * and what the model must be told before it can answer well
 * (spec 2026-12-31-planner-answers).
 *
 * <p>It reads the finished system prompt, so it does not care which source an
 * event came from. It cannot say what the model writes: questions marked
 * {@code model} depend on that alone and are skipped here. No embedding key is
 * set, so search runs on keywords alone.
 *
 * <p>The calendar is fixed: "now" is Thursday, November 26, 2026, 2:30 PM.
 * The results of each run are in {@code target/planner-questions.txt}.
 */
class PlannerQuestionsIT extends PlannerCampus {

    @Autowired private PlannerRetrievalService retrievalService;
    @Autowired private PlannerPromptBuilder promptBuilder;

    private static final Instant NOW = LocalDateTime.parse("2026-11-26T14:30").atZone(PlannerDay.ZONE).toInstant();
    private static final Pattern ID = Pattern.compile("^id: (\\S+) \\|", Pattern.MULTILINE);

    /** What the model is told for this question, earlier turns included. */
    private String system(JsonNode question) {
        List<PlannerMessageRepository.Row> history = new ArrayList<>();
        for (JsonNode turn : question.path("after")) {
            String kind = turn.path("kind").asString();
            List<PlannerPickDTO> picks = new ArrayList<>();
            for (JsonNode pick : turn.path("picks")) {
                String id = kind.equals("event") ? String.valueOf(events.get(pick.asString())) : clubs.get(pick.asString());
                picks.add(new PlannerPickDTO(kind, id, "fits."));
            }
            history.add(new PlannerMessageRepository.Row(history.size(), "user", turn.path("ask").asString(), List.of(), NOW));
            history.add(new PlannerMessageRepository.Row(history.size(), "assistant", "Here you go.", picks, NOW));
        }
        String prompt = question.path("ask").asString();
        PlannerRetrievalService.Candidates candidates = retrievalService.retrieve(student.getId(), prompt, history, NOW);
        return promptBuilder.build(prompt, history, Map.of(), candidates, NOW).messages().get(0).content();
    }

    /** The text under a heading of the prompt, to the next heading. */
    private static String section(String system, String heading) {
        int start = system.indexOf("\n" + heading + "\n");
        if (start < 0) return "";
        String rest = system.substring(start + heading.length() + 2);
        Matcher next = Pattern.compile("^[A-Z][A-Z' :]{7,}$", Pattern.MULTILINE).matcher(rest);
        return next.find() ? rest.substring(0, next.start()) : rest;
    }

    private static Set<String> ids(String section) {
        Set<String> ids = new LinkedHashSet<>();
        Matcher matcher = ID.matcher(section);
        while (matcher.find()) ids.add(matcher.group(1));
        return ids;
    }

    private List<String> problems(JsonNode question, String system) {
        List<String> problems = new ArrayList<>();
        Set<String> eventIds = ids(section(system, "CANDIDATES: EVENTS"));
        Set<String> clubIds = ids(section(system, "CANDIDATES: CLUBS"));
        String own = section(system, "THE STUDENT'S OWN EVENTS");
        for (JsonNode title : question.path("events")) {
            if (!eventIds.contains(String.valueOf(events.get(title.asString())))) problems.add("not offered: " + title.asString());
        }
        for (JsonNode title : question.path("notEvents")) {
            if (eventIds.contains(String.valueOf(events.get(title.asString())))) problems.add("wrongly offered: " + title.asString());
        }
        for (JsonNode name : question.path("clubs")) {
            assertThat(clubs).containsKey(name.asString());
            if (!clubIds.contains(clubs.get(name.asString()))) problems.add("not offered: " + name.asString());
        }
        for (JsonNode name : question.path("notClubs")) {
            if (clubIds.contains(clubs.get(name.asString()))) problems.add("wrongly offered: " + name.asString());
        }
        if (clubIds.size() < question.path("minClubs").asInt(0)) problems.add("only " + clubIds.size() + " clubs offered");
        for (JsonNode text : question.path("prompt")) {
            if (!system.contains(text.asString())) problems.add("not told: " + text.asString());
        }
        if (question.path("total").asBoolean(false) && !system.contains("16 upcoming events")) problems.add("not told how many events there are");
        for (JsonNode name : question.path("follows")) {
            if (!section(system, "CLUBS THE STUDENT FOLLOWS").contains(name.asString())) problems.add("not told they follow " + name.asString());
        }
        Map<String, String> words = Map.of("going", "going", "saved", "saved", "past", "ended");
        words.forEach((list, word) -> {
            for (JsonNode title : question.path("mine").path(list)) {
                boolean told = own.lines().anyMatch(line -> line.contains(title.asString()) && line.contains(word));
                if (!told) problems.add("not told " + title.asString() + " is " + word);
            }
        });
        return problems;
    }

    @Test
    void theModelIsToldWhatEachQuestionNeeds() throws Exception {
        campus(0);
        JsonNode questions = objectMapper.readTree(new ClassPathResource("planner-questions.json").getInputStream());
        List<String> report = new ArrayList<>();
        List<String> failed = new ArrayList<>();
        int checked = 0;
        for (JsonNode question : questions) {
            if (question.path("model").asBoolean(false)) continue;
            checked++;
            List<String> problems = problems(question, system(question));
            String line = question.path("group").asString() + " | " + question.path("ask").asString() + " | "
                    + (problems.isEmpty() ? "ok" : String.join("; ", problems));
            report.add(line);
            if (!problems.isEmpty()) failed.add(line);
        }
        report.add(0, (checked - failed.size()) + " of " + checked + " questions get what they need");
        Files.write(Path.of("target", "planner-questions.txt"), report);
        assertThat(failed).isEmpty();
    }

    /** The model offered the career fair as one more tech event. */
    @Test
    void anyOthersAfterEveryTechEventOffersNone() {
        campus(0);
        List<PlannerPickDTO> shown = List.of("Building AI Voice Agents", "Make Your Own Website", "Inclusive AI",
                        "Hackathon Kickoff", "The Forge").stream()
                .map(title -> new PlannerPickDTO("event", String.valueOf(events.get(title)), "fits.")).toList();
        PlannerRetrievalService.Candidates candidates = retrievalService.retrieve(student.getId(), "any others?", List.of(
                new PlannerMessageRepository.Row(0, "user", "tech events", List.of(), NOW),
                new PlannerMessageRepository.Row(1, "assistant", "Here you go.", shown, NOW)), NOW);

        assertThat(candidates.events()).isEmpty();
        assertThat(candidates.facts()).anyMatch(fact -> fact.contains("That was every one I could find"));
    }

    /** Asked just happening, the model answered with one event of sixteen. */
    @Test
    void askingForEverythingNamesTheSoonestSix() {
        campus(0);
        assertThat(soonestFact("happening")).hasSize(1).allSatisfy(fact ->
                assertThat(fact.split("\\. Set kind")[0].split("; ")).hasSize(PlannerLimits.MAX_PICKS));
        assertThat(soonestFact("all my events")).isEmpty();
        assertThat(soonestFact("what is the last event of all the events?")).isEmpty();
    }

    /** BUG-084: two cultural events were introduced with the total of all three. */
    @Test
    void allOfAKindIsNotGivenTheTotal() {
        campus(0);
        PlannerRetrievalService.Candidates cultural =
                retrievalService.retrieve(student.getId(), "show me all the cultural events", List.of(), NOW);
        assertThat(cultural.events()).isNotEmpty();
        assertThat(cultural.facts()).anyMatch(fact -> fact.contains("never write that total"))
                .noneMatch(fact -> fact.contains("Say in the intro that there are"));
        assertThat(soonestFact("show me all the cultural events")).isEmpty();
    }

    private List<String> soonestFact(String prompt) {
        return retrievalService.retrieve(student.getId(), prompt, List.of(), NOW).facts().stream()
                .filter(fact -> fact.startsWith("The soonest events are: ")).toList();
    }
}
