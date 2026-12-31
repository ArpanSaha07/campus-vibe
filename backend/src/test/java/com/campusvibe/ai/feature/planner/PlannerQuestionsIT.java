package com.campusvibe.ai.feature.planner;

import com.campusvibe.club.Club;
import com.campusvibe.event.Event;
import com.campusvibe.event.EventFixtures;
import com.campusvibe.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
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
class PlannerQuestionsIT extends PlannerIntegrationTest {

    @Autowired private PlannerRetrievalService retrievalService;
    @Autowired private PlannerPromptBuilder promptBuilder;
    @Autowired private JdbcTemplate jdbc;

    private static final Instant NOW = at("2026-11-26T14:30");
    private static final Pattern ID = Pattern.compile("^id: (\\S+) \\|", Pattern.MULTILINE);

    private final Map<String, Long> events = new HashMap<>();
    private final Map<String, String> clubs = new HashMap<>();
    private User student;

    private static Instant at(String local) {
        return LocalDateTime.parse(local).atZone(PlannerDay.ZONE).toInstant();
    }

    private Club club(String id, String name, String category, String description, String... interests) {
        Club club = new Club();
        club.setId(id);
        club.setName(name);
        club.setDescription(description);
        club.setCategorySlug(category);
        club.getInterestSlugs().addAll(List.of(interests));
        clubs.put(name, id);
        return clubRepository.save(club);
    }

    private Event event(String title, Club club, String start, String end, String price, String description,
                        String... topics) {
        Event event = new Event();
        event.setTitle(title);
        event.setDescription(description);
        event.setOrganizer(club);
        event.setDateTime(at(start));
        event.setEndTime(at(end));
        event.setPrice(price);
        event.getTopicSlugs().addAll(List.of(topics));
        Event saved = eventRepository.save(EventFixtures.withSlug(event));
        events.put(title, saved.getId());
        return saved;
    }

    private void campus() {
        Club gdg = club("gdg", "Google Developer Groups on Campus McGill University (GDG)", "tech",
                "Workshops and talks for people who build software.", "ai-machine-learning", "software-development", "web-development");
        club("gwc", "Girls Who Code McGill", "tech", "Empowers women and non-binary people in computing.",
                "networking", "software-development", "women-in-stem");
        club("mais", "McGill Artificial Intelligence Society (MAIS)", "tech", "Bootcamps and a yearly hackathon.",
                "ai-machine-learning", "data-science", "hackathons");
        club("claude", "Claude Builder Club at McGill", "tech", "Builds with AI.",
                "ai-machine-learning", "hackathons", "software-development");
        club("compete", "Compete McGill", "tech", "Trains for coding contests.", "careers", "hackathons", "software-development");
        Club mchacks = club("mchacks", "McHacks", "tech", "Runs the yearly student hackathon.",
                "hackathons", "networking", "software-development");
        club("dtech", "Desautels Technology Club", "tech", "Panels and networking with the industry.",
                "ai-machine-learning", "business", "case-competitions");
        Club factory = club("factory", "The Factory McGill", "tech", "A hardware lab run by students.",
                "design", "engineering", "robotics");
        Club csus = club("csus", "Computer Science Undergraduate Society (CSUS) McGill", "departmental",
                "Represents computer science students.", "careers", "networking", "software-development");
        Club eus = club("eus", "Engineering Undergraduate Society (EUS)", "departmental",
                "Represents engineering students.", "careers", "engineering", "networking");
        Club wit = club("wit", "Women in Tech (WIT) McGill", "networking-and-leadership-development",
                "A community for women in the industry.", "careers", "networking", "women-in-stem");
        Club books = club("book-club", "Book Club McGill", "leisure-activity-and-hobby", "Reads one book a month.",
                "creative-writing", "make-friends", "movie-nights");
        club("mcrun", "Students Running Club McGill (McRun)", "athletic-and-recreational-sports", "Group runs on Mount Royal.",
                "health-wellness", "make-friends", "running");
        club("boxing", "Student Boxing Club McGill", "athletic-and-recreational-sports", "Boxing for every level.",
                "health-wellness", "intramurals", "make-friends");
        Club culinary = club("culinary", "Students' Culinary Society McGill", "leisure-activity-and-hobby",
                "Cooks together every week.", "baking", "cooking", "potlucks");
        club("improv", "Students' Improv McGill", "leisure-activity-and-hobby", "Improv for beginners.",
                "comedy", "make-friends", "theatre");
        Club outdoors = club("outdoors", "McGill Outdoors Club (MOC)", "leisure-activity-and-hobby",
                "Hikes, skis and paddles.", "camping", "hiking", "ski-snowboard");
        Club music = club("jazz", "Jazz Society McGill", "fine-art-dance-and-performance", "Plays and hosts jazz.",
                "jazz", "live-music");
        Club wellness = club("wellness", "Student Wellness Hub (Healthier McGill)", "health-and-wellness",
                "Health support for students.", "health-wellness", "mental-health");
        Club french = club("cef", "Centre d'enseignement du français de McGill (CEF)", "language-and-publications",
                "French courses and conversation.", "french-conversation", "language-exchange");
        Club jhkcba = club("jhkcba", "Junior Hong Kong-Canada Business Association McGill (JHKCBA)",
                "networking-and-leadership-development", "Business and culture.", "business", "international-students", "networking");

        Event voice = event("Building AI Voice Agents", gdg, "2026-11-26T18:00", "2026-11-26T20:00", "Free",
                "A hands-on workshop.", "software-development", "ai-machine-learning");
        voice.setLocation("Leacock 232");
        eventRepository.save(voice);
        event("Make Your Own Website", csus, "2026-11-26T18:00", "2026-11-26T20:00", "Free", "HTML and CSS from scratch.", "web-development");
        event("Bake Sale", culinary, "2026-11-26T12:00", "2026-11-26T16:00", "Pay what you can", "Treats all afternoon!", "baking", "food-drink");
        event("Game Night", wit, "2026-11-26T18:00", "2026-11-26T21:00", "Free", "A relaxed evening to meet people.", "board-games", "social");
        event("Inclusive AI", csus, "2026-11-27T13:00", "2026-11-27T15:00", "Free", "A panel.", "data-science", "ai-machine-learning");
        event("Jazz Night", music, "2026-11-27T20:00", "2026-11-27T23:00", "$15", "Three student bands and a dance party.", "jazz", "live-music", "parties");
        event("Sunrise Hike", outdoors, "2026-11-28T07:00", "2026-11-28T11:00", "Free", "Up Mount Royal.", "hiking", "outdoors");
        event("Skating at Beaver Lake", outdoors, "2026-11-29T14:00", "2026-11-29T16:00", "$5", "Skates for rent.", "outdoors", "sports-fitness");
        event("Yoga for Finals", wellness, "2026-11-30T17:00", "2026-11-30T18:00", "Free", "A calm hour before finals stress.", "yoga", "health-wellness");
        Event kickoff = event("Hackathon Kickoff", mchacks, "2026-12-01T18:00", "2026-12-01T21:00", "Free", "Teams and themes.", "hackathons", "software-development");
        kickoff.setCapacity(40);
        eventRepository.save(kickoff);
        event("Career Fair", eus, "2026-12-02T10:00", "2026-12-02T16:00", "Free", "Forty employers.", "careers", "career-fairs");
        event("French Café", french, "2026-12-03T17:00", "2026-12-03T19:00", "Free", "Practise over coffee.", "french-conversation", "coffee");
        event("Finals Study Hall", eus, "2026-12-10T10:00", "2026-12-10T22:00", "Free", "Quiet rooms for finals.", "study-groups");
        Event gala = event("Winter Gala", eus, "2026-12-18T19:00", "2026-12-18T23:30", "$40", "Dinner and dancing.", "parties", "nightlife");
        gala.setTicketUrl("https://tickets.example.com/gala");
        eventRepository.save(gala);
        event("The Forge", factory, "2027-01-29T09:00", "2027-01-31T18:00", "Free", "A weekend of building.", "hackathons", "robotics", "tech");
        event("Lunar New Year Gala", jhkcba, "2027-02-25T18:00", "2027-02-25T23:00", "$60", "Dinner and lion dance.", "business", "networking");
        event("Movie Night", books, "2026-11-19T19:00", "2026-11-19T21:30", "Free", "Popcorn included.", "movie-nights");

        student = student("student@campus.com");
        long id = student.getId();
        jdbc.update("INSERT INTO user_profiles (user_id, faculty, degree) VALUES (?, 'Faculty of Engineering', 'Bachelor')", id);
        jdbc.update("INSERT INTO user_profile_subjects (user_id, subject) VALUES (?, 'Software Engineering')", id);
        for (String interest : List.of("ai-machine-learning", "hiking")) {
            jdbc.update("INSERT INTO user_interests (user_id, interest_slug) VALUES (?, ?)", id, interest);
        }
        for (String club : List.of("book-club", "mchacks")) {
            jdbc.update("INSERT INTO user_followed_clubs (user_id, club_id) VALUES (?, ?)", id, club);
        }
        for (String going : List.of("Jazz Night", "Hackathon Kickoff", "Movie Night")) {
            jdbc.update("INSERT INTO user_event_rsvps (user_id, event_id) VALUES (?, ?)", id, events.get(going));
        }
        for (String saved : List.of("Winter Gala", "Yoga for Finals")) {
            jdbc.update("INSERT INTO user_saved_events (user_id, event_id) VALUES (?, ?)", id, events.get(saved));
        }
    }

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
        campus();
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
}
