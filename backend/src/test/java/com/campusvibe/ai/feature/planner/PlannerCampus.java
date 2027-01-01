package com.campusvibe.ai.feature.planner;

import com.campusvibe.club.Club;
import com.campusvibe.event.Event;
import com.campusvibe.event.EventFixtures;
import com.campusvibe.user.User;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The campus, and the student, that the questions in {@code planner-questions.json} are asked about. */
abstract class PlannerCampus extends PlannerIntegrationTest {

    protected final Map<String, Long> events = new HashMap<>();
    protected final Map<String, String> clubs = new HashMap<>();
    protected User student;
    private long daysLater;

    private Instant at(String local) {
        return LocalDateTime.parse(local).plusDays(daysLater).atZone(PlannerDay.ZONE).toInstant();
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

    /** @param daysLater moves every date by this much; a multiple of seven keeps the weekdays */
    protected void campus(long daysLater) {
        this.daysLater = daysLater;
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
        jdbcTemplate.update("INSERT INTO user_profiles (user_id, faculty, degree) VALUES (?, 'Faculty of Engineering', 'Bachelor')", student.getId());
        jdbcTemplate.update("INSERT INTO user_profile_subjects (user_id, subject) VALUES (?, 'Software Engineering')", student.getId());
        for (String interest : List.of("ai-machine-learning", "hiking")) {
            jdbcTemplate.update("INSERT INTO user_interests (user_id, interest_slug) VALUES (?, ?)", student.getId(), interest);
        }
        followsGoingAndSaved();
    }

    /** What the student follows, is going to and saved, back to the start whatever was done since. */
    protected void followsGoingAndSaved() {
        long id = student.getId();
        for (String table : List.of("user_followed_clubs", "user_event_rsvps", "user_saved_events")) {
            jdbcTemplate.update("DELETE FROM " + table + " WHERE user_id = ?", id);
        }
        for (String club : List.of("book-club", "mchacks")) {
            jdbcTemplate.update("INSERT INTO user_followed_clubs (user_id, club_id) VALUES (?, ?)", id, club);
        }
        for (String going : List.of("Jazz Night", "Hackathon Kickoff", "Movie Night")) {
            jdbcTemplate.update("INSERT INTO user_event_rsvps (user_id, event_id) VALUES (?, ?)", id, events.get(going));
        }
        for (String saved : List.of("Winter Gala", "Yoga for Finals")) {
            jdbcTemplate.update("INSERT INTO user_saved_events (user_id, event_id) VALUES (?, ?)", id, events.get(saved));
        }
    }
}
