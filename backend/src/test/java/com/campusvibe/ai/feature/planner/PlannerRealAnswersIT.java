package com.campusvibe.ai.feature.planner;

import com.campusvibe.ai.client.OpenAiLlmClient;
import com.campusvibe.search.SearchIndexService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doAnswer;

/**
 * Asks the real model every question in {@code planner-questions.json}, through
 * the planner's own endpoint, and writes what it said to
 * {@code target/planner-answers.txt} for a person to read.
 *
 * <p>It costs money, so it runs only through {@code node scripts/planner-answers.mjs}.
 * It fails only when a question gets no answer at all: whether an answer is
 * good is not something it can tell.
 *
 * <p>The calendar of {@link PlannerQuestionsIT} moved 52 weeks on, so nothing
 * has ended yet when the page's own clock is read. "Now" is Thursday,
 * November 25, 2027, 2:30 PM, and the questions that name a date say the new one.
 */
@EnabledIfEnvironmentVariable(named = "PLANNER_REAL_MODEL", matches = "true")
// The test profile blanks the key so that no other suite can spend money.
@TestPropertySource(properties = "campusvibe.ai.openai.api-key=${OPENAI_API_KEY}")
class PlannerRealAnswersIT extends PlannerCampus {

    private static final int DAYS_LATER = 52 * 7;
    private static final Instant NOW = LocalDateTime.parse("2026-11-26T14:30").plusDays(DAYS_LATER)
            .atZone(PlannerDay.ZONE).toInstant();
    private static final Map<String, String> MOVED = Map.of(
            "events on December 10", "events on December 9",
            "anything on Dec 18th?", "anything on Dec 17th?");

    @Autowired private OpenAiLlmClient openAi;
    @Autowired private SearchIndexService searchIndex;
    @MockitoSpyBean private PlannerRetrievalService retrieval;
    @MockitoSpyBean private PlannerPromptBuilder prompts;
    @MockitoSpyBean private PlannerToolExecutor tools;

    /** Replaces the last argument of each, which is the moment the reply is given. */
    private void setNow() {
        doAnswer(PlannerRealAnswersIT::callAt).when(retrieval)
                .retrieve(anyLong(), any(), any(), any());
        doAnswer(PlannerRealAnswersIT::callAt).when(prompts).build(any(), any(), any(), any(), any());
        doAnswer(PlannerRealAnswersIT::callAt).when(tools).execute(anyLong(), any(), any(), any());
    }

    private static Object callAt(org.mockito.invocation.InvocationOnMock call) throws Throwable {
        Object[] arguments = call.getArguments();
        arguments[arguments.length - 1] = NOW;
        return call.callRealMethod();
    }

    private String nameOf(String kind, String id) {
        return (kind.equals("club") ? clubs.entrySet().stream().filter(club -> club.getValue().equals(id)).map(Map.Entry::getKey)
                : events.entrySet().stream().filter(event -> String.valueOf(event.getValue()).equals(id)).map(Map.Entry::getKey))
                .findFirst().orElse(id);
    }

    /** One message and its answer, as the page would show them. */
    private boolean ask(String chat, String question, List<String> report) throws Exception {
        List<Frame> frames = frames(send(student, chat, question));
        report.add("> " + question);
        for (Frame frame : frames) {
            if (frame.event().equals("error")) report.add("ERROR " + frame.data());
        }
        report.add(streamedText(frames));
        for (Frame frame : frames) {
            if (!frame.event().equals("done")) continue;
            for (JsonNode pick : frame.data().get("picks")) {
                report.add("- " + nameOf(pick.get("kind").asString(), pick.get("id").asString()) + ": " + pick.get("reason").asString());
            }
            for (JsonNode action : frame.data().get("actions")) {
                report.add("* " + action.get("type").asString() + " " + action.get("name").asString() + ": " + action.get("outcome").asString());
            }
        }
        return eventsOf(frames).contains("done");
    }

    @Test
    void theRealModelAnswersEveryQuestion() throws Exception {
        campus(DAYS_LATER);
        assertThat(searchIndex.reindexAll().embeddingsEnabled()).as("OPENAI_API_KEY is set").isTrue();
        setNow();
        llm.passTo(openAi);

        List<String> only = List.of(System.getenv().getOrDefault("PLANNER_ONLY", "").toLowerCase().split(";"));
        List<String> report = new ArrayList<>();
        List<String> unanswered = new ArrayList<>();
        int number = 0;
        for (JsonNode question : objectMapper.readTree(new ClassPathResource("planner-questions.json").getInputStream())) {
            number++;
            String text = MOVED.getOrDefault(question.path("ask").asString(), question.path("ask").asString());
            String label = (question.path("group").asString() + " " + text).toLowerCase();
            if (only.stream().noneMatch(label::contains)) continue;
            followsGoingAndSaved();
            jdbcTemplate.update("DELETE FROM planner_daily_usage WHERE user_id = ?", student.getId());
            report.add("");
            report.add("#" + number + " [" + question.path("group").asString() + "] should: " + question.path("good").asString());
            String chat = newChat(student);
            for (JsonNode earlier : question.path("after")) {
                ask(chat, earlier.path("ask").asString(), report);
            }
            if (!ask(chat, text, report)) unanswered.add(text);
            Files.write(Path.of("target", "planner-answers.txt"), report);
        }
        assertThat(unanswered).isEmpty();
    }
}
