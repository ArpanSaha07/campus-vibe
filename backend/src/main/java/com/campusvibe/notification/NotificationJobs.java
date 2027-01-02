package com.campusvibe.notification;

import com.campusvibe.event.SignUp;
import com.campusvibe.mail.MailSender;
import com.campusvibe.notification.EmailTemplate.Button;
import com.campusvibe.notification.EmailTemplate.Content;
import com.campusvibe.user.profile.TeamUpdateFrequency;
import com.campusvibe.search.SearchRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Works out which emails are due and sends them.
 *
 * <p>{@link #run} is called every 15 minutes and asks what is due now, rather
 * than being called at 17:00 and sending. A deploy at 17:00 therefore makes an
 * email late instead of losing it, and {@link EmailDeliveries#claim} makes
 * asking again harmless.
 *
 * <p>Not transactional, on purpose: see {@code claim}.
 */
@Service
public class NotificationJobs {

    private static final Logger log = LoggerFactory.getLogger(NotificationJobs.class);

    private static final Duration REMIND_BEFORE = Duration.ofHours(24);
    /** Closer than this and a reminder is no use to anyone. */
    private static final Duration TOO_LATE_TO_REMIND = Duration.ofHours(3);

    private static final Duration OPENS_SOON = Duration.ofHours(1);
    /** How late somebody may still hear that registration is open. */
    private static final Duration OPENED_GRACE = Duration.ofHours(3);
    private static final Duration CLOSES_SOON = Duration.ofHours(24);
    /** Open for less than this, one email is enough. */
    private static final Duration WORTH_A_LAST_CALL = Duration.ofHours(36);

    private static final LocalTime SEND_AT = LocalTime.of(17, 0);
    /** How late the day's new events may still go out: 22:00. */
    private static final Duration CLUB_EVENTS_GRACE = Duration.ofHours(5);
    private static final int MOST_CLUB_EVENTS = 10;

    /** Lets a club finish editing, so three saves in a row are one email. */
    private static final Duration CHANGE_SETTLES = Duration.ofMinutes(5);
    /** A change older than this was missed, and is no longer news. */
    private static final Duration CHANGE_GRACE = Duration.ofHours(6);

    private static final Duration TEAM_LAST_CALL = Duration.ofHours(2);
    private static final LocalTime TEAM_SUMMARY_AT = LocalTime.of(9, 0);
    private static final Duration TEAM_SUMMARY_GRACE = Duration.ofHours(5);
    private static final DayOfWeek TEAM_SUMMARY_DAY = DayOfWeek.MONDAY;
    private static final int MOST_TEAM_EVENTS = 10;

    private static final DayOfWeek DIGEST_DAY = DayOfWeek.SUNDAY;
    private static final Duration DIGEST_GRACE = Duration.ofHours(24);
    private static final int MOST_DIGEST_EVENTS = 8;

    /** This many failures in a row is the mail server, not the addresses. */
    private static final int GIVE_UP_AFTER = 5;

    private static final String EVENT_COLUMNS =
            "e.id AS event_id, e.slug, e.title, e.date_time, e.location, c.name AS club_name";

    private static final String TEAM_COLUMNS = """
            c.id AS club_id, e.ticket_url, e.price,
            (SELECT COUNT(*) FROM user_event_rsvps r WHERE r.event_id = e.id) AS going,
            (SELECT COUNT(*) FROM user_saved_events s WHERE s.event_id = e.id) AS saved
            """;

    /** An event, and everyone who runs its club. */
    private static final String TEAM_OF_EVENT = """
            FROM events e
            JOIN clubs c ON c.id = e.organizer_id
            JOIN club_admin_assignments a ON a.club_id = c.id AND a.status = 'ACTIVE'
            JOIN users u ON u.id = a.user_id
            """;

    private static final String TEAM_REASON = "You are getting this because you help run a club on CampusVibe.";

    private static final RowMapper<EventLine> EVENT = (rs, row) -> eventLine(rs);

    private final JdbcTemplate jdbc;
    private final EmailDeliveries deliveries;
    private final EmailTemplate template;
    private final MailSender mailSender;
    private final NotificationProperties properties;

    public NotificationJobs(JdbcTemplate jdbc, EmailDeliveries deliveries, EmailTemplate template,
                            MailSender mailSender, NotificationProperties properties) {
        this.jdbc = jdbc;
        this.deliveries = deliveries;
        this.template = template;
        this.mailSender = mailSender;
        this.properties = properties;
    }

    private DateTimeFormatter format(String pattern) {
        return DateTimeFormatter.ofPattern(pattern, Locale.US).withZone(properties.zone());
    }

    private record Person(long id, String email) {}

    /** Sends everything due at {@code now}. One kind failing does not stop the next. */
    public void run(Instant now) {
        // First, because a place can be gone minutes after registration opens.
        attempt("registration opening", () -> sendRegistrationOpens(now));
        attempt("registration changes", () -> sendRegistrationMoves(now));
        attempt("registration closing", () -> sendRegistrationCloses(now));
        attempt("club team, ticket links", () -> sendMissingTicketLinks(now));
        attempt("event changes", () -> sendChanges(now));
        attempt("club team, before events", () -> sendTeamBeforeEvents(now));
        attempt("event reminders", () -> sendReminders(now));
        attempt("club team summaries", () -> sendTeamSummaries(now));
        attempt("new club events", () -> sendClubEvents(now));
        attempt("weekly digest", () -> sendDigests(now));
    }

    private static void attempt(String name, Runnable job) {
        try {
            job.run();
        } catch (RuntimeException e) {
            log.error("Sending {} stopped early; the next run carries on", name, e);
        }
    }

    // ---------------------------------------------------------- registration

    /**
     * About an hour before registration opens. Or just after: when the club opened
     * it early, when a run was missed, or when the club took the opening away,
     * which opens it at once.
     */
    private void sendRegistrationOpens(Instant now) {
        Batch batch = new Batch(EmailKind.REGISTRATION);
        once(registrations("""
                ((e.registration_opens_at > ? AND e.registration_opens_at <= ?)
                 OR (COALESCE(e.registration_opens_at, '-infinity') <= ?
                     AND GREATEST(e.registration_opens_at, e.registration_opens_changed_at) > ?))
                AND COALESCE(e.registration_opens_changed_at, '-infinity') <= ?
                """, now, utc(now), utc(now.plus(OPENS_SOON)), utc(now), utc(now.minus(OPENED_GRACE)),
                utc(now.minus(CHANGE_SETTLES))),
                r -> r.openedAt(now))
                .forEach(r -> {
                    boolean ahead = r.opensAt() != null && r.opensAt().isAfter(now);
                    String news = ahead
                            ? (r.tickets() ? "Tickets go on sale at " : "Registration opens at ")
                                    + format("h:mm a").format(r.opensAt())
                            : r.tickets() ? "Tickets are on sale" : "Registration is open";
                    String closes = r.closesAt() == null ? null
                            : (r.tickets() ? "The sale ends " : "It closes ") + onDay(r.closesAt()) + ".";
                    send(batch, r, "opens", r.openedAt(now), news, closes);
                });
        batch.report();
    }

    /** The club changed an opening people are waiting for. */
    private void sendRegistrationMoves(Instant now) {
        Batch batch = new Batch(EmailKind.REGISTRATION);
        once(registrations("""
                e.registration_opens_at > ?
                AND e.registration_opens_changed_at > ? AND e.registration_opens_changed_at <= ?
                AND m.created_at <= e.registration_opens_changed_at
                """, now, utc(now.plus(OPENS_SOON)), utc(now.minus(CHANGE_GRACE)), utc(now.minus(CHANGE_SETTLES))),
                Registration::opensAt)
                .forEach(r -> send(batch, r, "moved", r.changedAt(),
                        (r.tickets() ? "Tickets now go on sale " : "Registration now opens ") + onDay(r.opensAt()),
                        "We will email you again when it is time. If you put the opening in your calendar, "
                                + "change it there too."));
        batch.report();
    }

    /** One last call the day before it closes, to people who have not said they are going. */
    private void sendRegistrationCloses(Instant now) {
        Batch batch = new Batch(EmailKind.REGISTRATION);
        once(registrations("""
                COALESCE(e.registration_opens_at, '-infinity') <= ?
                AND e.registration_closes_at > ? AND e.registration_closes_at <= ?
                """, now, utc(now), utc(now.plus(OPENS_SOON)), utc(now.plus(CLOSES_SOON))),
                Registration::closesAt).stream()
                .filter(r -> !r.full() && (r.opensAt() == null
                        || Duration.between(r.opensAt(), r.closesAt()).compareTo(WORTH_A_LAST_CALL) >= 0))
                .forEach(r -> send(batch, r, "closes", r.closesAt(),
                        (r.tickets() ? "Ticket sale ends " : "Registration closes ") + onDay(r.closesAt()),
                        r.signUp() == SignUp.HERE ? null
                                : (r.tickets() ? "Already have a ticket?" : "Already registered?")
                                        + " Say so on the event page."));
        batch.report();
    }

    private void send(Batch batch, Registration r, String news, Instant at, String title, String intro) {
        batch.send(r.person(), news + ":" + r.event().id() + "@" + at.getEpochSecond(),
                "You are getting this because you asked to be reminded of it.",
                new Content(title + ": " + r.event().title(), title, r.event().title(), intro,
                        List.of(r.event()), new Button("See the event", "/events/" + r.event().slug())));
    }

    private String onDay(Instant at) {
        return format("EEE, MMM d 'at' h:mm a").format(at);
    }

    /** Everyone waiting for an event that is not over or closed, and who is not going yet. */
    private List<Registration> registrations(String due, Instant now, Object... dueArgs) {
        List<Object> args = new ArrayList<>(List.of(utc(now), utc(now)));
        args.addAll(List.of(dueArgs));
        return jdbc.query("SELECT u.id AS user_id, u.email, " + EVENT_COLUMNS + """
                , e.series_id, e.ticket_url, e.price, e.registration_opens_at, e.registration_closes_at,
                  e.registration_opens_changed_at,
                  (COALESCE(e.ticket_url, '') = '' AND e.capacity > 0
                   AND (SELECT COUNT(*) FROM user_event_rsvps r WHERE r.event_id = e.id) >= e.capacity) AS is_full
                FROM user_registration_reminders m
                JOIN users u ON u.id = m.user_id
                JOIN events e ON e.id = m.event_id
                JOIN clubs c ON c.id = e.organizer_id
                WHERE e.end_time > ?
                  AND COALESCE(e.registration_closes_at, 'infinity') > ?
                  AND NOT EXISTS (SELECT 1 FROM user_event_rsvps r WHERE r.event_id = e.id AND r.user_id = u.id)
                  AND (""" + due + ") ORDER BY e.date_time, u.id",
                (rs, row) -> new Registration(person(rs), eventLine(rs), rs.getString("series_id"),
                        SignUp.of(rs.getString("ticket_url"), rs.getString("price")),
                        instant(rs, "registration_opens_at"), instant(rs, "registration_closes_at"),
                        instant(rs, "registration_opens_changed_at"), rs.getBoolean("is_full")),
                args.toArray());
    }

    /** Dates of one repeating event that open together are one email, about the first of them. */
    private static List<Registration> once(List<Registration> due, Function<Registration, Instant> at) {
        Map<List<Object>, Registration> first = new LinkedHashMap<>();
        for (Registration r : due) {
            Object event = r.seriesId() == null ? r.event().id() : r.seriesId();
            first.putIfAbsent(List.of(r.person().id(), event, at.apply(r)), r);
        }
        return List.copyOf(first.values());
    }

    private record Registration(Person person, EventLine event, String seriesId, SignUp signUp,
                                Instant opensAt, Instant closesAt, Instant changedAt, boolean full) {
        boolean tickets() {
            return signUp == SignUp.TICKET;
        }

        /** When it opens, or the moment the club opened it by changing the date. */
        Instant openedAt(Instant now) {
            return opensAt == null || (!opensAt.isAfter(now) && isAfter(changedAt, opensAt)) ? changedAt : opensAt;
        }
    }

    /** A day before tickets go on sale, when the event still has no link to buy one. */
    private void sendMissingTicketLinks(Instant now) {
        Batch batch = new Batch(EmailKind.CLUB_TEAM);
        Set<List<Object>> told = new HashSet<>();
        jdbc.query("SELECT u.id AS user_id, u.email, e.series_id, e.registration_opens_at, "
                        + EVENT_COLUMNS + ", " + TEAM_COLUMNS + TEAM_OF_EVENT + """
                        WHERE COALESCE(e.ticket_url, '') = ''
                          AND e.registration_opens_at > ? AND e.registration_opens_at <= ?
                        ORDER BY e.date_time, u.id
                        """,
                (rs, row) -> {
                    // Free, so people save a spot here and no link is needed.
                    if (SignUp.of("a link", rs.getString("price")) != SignUp.TICKET) return null;
                    EventLine event = eventLine(rs);
                    Instant opens = instant(rs, "registration_opens_at");
                    Person person = person(rs);
                    String series = rs.getString("series_id");
                    if (!told.add(List.of(person.id(), series == null ? event.id() : series, opens))) return null;
                    return new Due(person, "link:" + event.id() + "@" + opens.getEpochSecond(),
                            new Content("Add the ticket link: " + event.title(),
                                    "Tickets go on sale " + onDay(opens), event.title(),
                                    "The event has no ticket link yet, so people cannot buy one when the sale starts.",
                                    List.of(event),
                                    new Button("Add the link", "/manage/" + rs.getString("club_id")
                                            + "/events/" + event.id() + "/edit")));
                },
                utc(now), utc(now.plus(REMIND_BEFORE))).stream().filter(Objects::nonNull)
                .forEach(due -> batch.send(due.person(), due.key(), TEAM_REASON, due.content()));
        batch.report();
    }

    // ------------------------------------------------------------- reminders

    private void sendReminders(Instant now) {
        Batch batch = new Batch(EmailKind.EVENT_REMINDER);
        jdbc.query("""
                SELECT u.id AS user_id, u.email, %s
                FROM user_event_rsvps r
                JOIN users u ON u.id = r.user_id
                JOIN events e ON e.id = r.event_id
                JOIN clubs c ON c.id = e.organizer_id
                WHERE e.date_time > ? AND e.date_time <= ?
                ORDER BY e.date_time, u.id
                """.formatted(EVENT_COLUMNS),
                (rs, row) -> Map.entry(person(rs), eventLine(rs)),
                utc(now.plus(TOO_LATE_TO_REMIND)), utc(now.plus(REMIND_BEFORE)))
                .forEach(due -> {
                    EventLine event = due.getValue();
                    // The start is part of the key, so an event that moves gets
                    // a second reminder with the right time.
                    batch.send(due.getKey(), event.id() + "@" + event.start().getEpochSecond(),
                            "You are getting this because you said you are going.",
                            Content.about(event, "Reminder: " + event.title(), "See you at"));
                });
        batch.report();
    }

    // --------------------------------------------------------------- changes

    /** Tells everyone who saved an event, or is going, that its time or place changed. */
    private void sendChanges(Instant now) {
        Batch batch = new Batch(EmailKind.EVENT_CHANGE);
        jdbc.query("""
                SELECT * FROM (
                    SELECT u.id AS user_id, u.email, e.id AS event_id, e.slug, e.title, e.date_time, e.series_id,
                           CONCAT_WS(', ', e.location, e.room, e.address) AS location, c.name AS club_name,
                           e.time_changed_at, e.place_changed_at,
                           GREATEST(e.time_changed_at, e.place_changed_at) AS changed_at,
                           had.since
                    FROM events e
                    JOIN clubs c ON c.id = e.organizer_id
                    JOIN (SELECT event_id, user_id, MIN(COALESCE(created_at, '-infinity')) AS since
                          FROM (SELECT event_id, user_id, created_at FROM user_event_rsvps
                                UNION ALL
                                SELECT event_id, user_id, created_at FROM user_saved_events) both_kinds
                          GROUP BY event_id, user_id) had ON had.event_id = e.id
                    JOIN users u ON u.id = had.user_id
                    WHERE e.end_time > ?
                ) moved
                WHERE changed_at > ? AND changed_at <= ? AND since <= changed_at
                ORDER BY date_time, user_id
                """,
                (rs, row) -> {
                    Instant changed = instant(rs, "changed_at");
                    // Both, when the club changed them in the same sitting.
                    Instant sitting = changed.minus(Duration.ofHours(1));
                    boolean time = isAfter(instant(rs, "time_changed_at"), sitting);
                    boolean place = isAfter(instant(rs, "place_changed_at"), sitting);
                    String what = time && place ? "New time and place" : time ? "New time" : "New place";
                    return new Move(person(rs), eventLine(rs), rs.getString("series_id"), changed, what);
                },
                utc(now), utc(now.minus(CHANGE_GRACE)), utc(now.minus(CHANGE_SETTLES)))
                // Every date of a repeating event that moved together is one
                // email, about the first date this person has.
                .stream().collect(Collectors.groupingBy(Move::sameNews, LinkedHashMap::new, Collectors.toList()))
                .values().forEach(moves -> {
                    Move move = moves.getFirst();
                    EventLine event = move.event();
                    batch.send(move.person(), event.id() + "@" + move.changed().getEpochSecond(),
                            "You are getting this because you are going to this event or saved it.",
                            Content.about(event, move.what() + ": " + event.title(),
                                    moves.size() > 1 ? move.what() + ", and on later dates" : move.what()));
                });
        batch.report();
    }

    private record Move(Person person, EventLine event, String seriesId, Instant changed, String what) {
        List<Object> sameNews() {
            return List.of(person.id(), seriesId == null ? event.id() : seriesId, changed);
        }
    }

    // -------------------------------------------------------- the club's team

    /** 24 and 2 hours before each event, how many are coming. Every team member with the switch on. */
    private void sendTeamBeforeEvents(Instant now) {
        Batch batch = new Batch(EmailKind.CLUB_TEAM);
        sendTeamBefore(batch, now.plus(TOO_LATE_TO_REMIND), now.plus(REMIND_BEFORE), "24h", "Coming up");
        sendTeamBefore(batch, now, now.plus(TEAM_LAST_CALL), "2h", "Starting soon");
        batch.report();
    }

    private void sendTeamBefore(Batch batch, Instant after, Instant until, String window, String eyebrow) {
        jdbc.query("SELECT u.id AS user_id, u.email, " + EVENT_COLUMNS + ", " + TEAM_COLUMNS + TEAM_OF_EVENT
                        + "WHERE e.date_time > ? AND e.date_time <= ? ORDER BY e.date_time, u.id",
                (rs, row) -> {
                    EventLine event = eventLine(rs);
                    int going = rs.getInt("going");
                    return new Due(person(rs), event.id() + "@" + event.start().getEpochSecond() + ":" + window,
                            new Content(event.title() + ": " + going + " going", eyebrow, event.title(),
                                    turnout(going, rs.getInt("saved"), SignUp.of(rs.getString("ticket_url"), rs.getString("price"))),
                                    List.of(event),
                                    new Button("See who is going", "/manage/" + rs.getString("club_id")
                                            + "/events/" + event.id())));
                },
                utc(after), utc(until))
                .forEach(due -> batch.send(due.person(), due.key(), TEAM_REASON, due.content()));
    }

    /** One sentence, such as {@code 47 people are going and 12 saved it.} */
    static String turnout(int going, int saved, SignUp signUp) {
        String said = signUp == SignUp.TICKET ? "have a ticket" : "registered";
        String first = signUp == SignUp.HERE
                ? switch (going) {
                    case 0 -> "Nobody has saved a spot yet";
                    case 1 -> "1 person is going";
                    default -> going + " people are going";
                }
                : switch (going) {
                    case 0 -> "Nobody has said they " + said + " yet";
                    case 1 -> "1 person says they " + said;
                    default -> going + " people say they " + said;
                };
        if (saved == 0) return first + ".";
        return first + (going == 0 ? ", but " : " and ") + saved + " saved it.";
    }

    /** All of a person's clubs in one email, on Mondays or on every morning with something new. */
    private void sendTeamSummaries(Instant now) {
        ZonedDateTime slot = now.atZone(properties.zone()).with(TEAM_SUMMARY_AT);
        if (!isDue(slot, TEAM_SUMMARY_GRACE, now)) return;

        Batch batch = new Batch(EmailKind.CLUB_TEAM);
        sendTeamSummary(batch, now, slot, TeamUpdateFrequency.DAILY, 1);
        if (slot.getDayOfWeek() == TEAM_SUMMARY_DAY) {
            sendTeamSummary(batch, now, slot, TeamUpdateFrequency.WEEKLY, 7);
        }
        batch.report();
    }

    private void sendTeamSummary(Batch batch, Instant now, ZonedDateTime slot,
                                 TeamUpdateFrequency frequency, int days) {
        Map<Person, List<TeamEvent>> byPerson = new LinkedHashMap<>();
        OffsetDateTime since = utc(slot.minusDays(days).toInstant());
        jdbc.query("SELECT u.id AS user_id, u.email, " + EVENT_COLUMNS + ", " + TEAM_COLUMNS + """
                , (SELECT COUNT(*) FROM user_event_rsvps r
                   WHERE r.event_id = e.id AND r.created_at > ?) AS new_going
                , (SELECT COUNT(*) FROM user_saved_events s
                   WHERE s.event_id = e.id AND s.created_at > ?) AS new_saved
                """ + TEAM_OF_EVENT + """
                LEFT JOIN user_notification_preferences p ON p.user_id = u.id
                WHERE e.date_time > ? AND COALESCE(p.team_update_frequency, 'WEEKLY') = ?
                ORDER BY u.id, e.date_time, e.id
                """,
                (rs, row) -> byPerson.computeIfAbsent(person(rs), p -> new ArrayList<>()).add(new TeamEvent(
                        eventLine(rs), rs.getInt("going"), rs.getInt("saved"),
                        rs.getInt("new_going"), rs.getInt("new_saved"))),
                since, since, utc(now), frequency.name());

        byPerson.forEach((person, events) -> {
            int newGoing = events.stream().mapToInt(TeamEvent::newGoing).sum();
            int newSaved = events.stream().mapToInt(TeamEvent::newSaved).sum();
            // A quiet day is no reason to write. A quiet week is worth knowing.
            if (frequency == TeamUpdateFrequency.DAILY && newGoing + newSaved == 0) return;

            String period = frequency == TeamUpdateFrequency.DAILY ? "since yesterday" : "this week";
            int more = events.size() - MOST_TEAM_EVENTS;
            batch.send(person, frequency.name().toLowerCase(Locale.ROOT) + ":" + slot.toLocalDate(), TEAM_REASON,
                    new Content("Your events: " + newGoing + " new going " + period, null, "Your upcoming events",
                            newGoing + " more going and " + newSaved + " more saved " + period + "."
                                    + (more > 0 ? " Here are the next " + MOST_TEAM_EVENTS + " events." : ""),
                            events.stream().limit(MOST_TEAM_EVENTS).map(TeamEvent::line).toList(),
                            new Button("Open your clubs", "/manage")));
        });
    }

    private record TeamEvent(EventLine event, int going, int saved, int newGoing, int newSaved) {
        EventLine line() {
            return event.withNote(going + " going" + (newGoing > 0 ? " (" + newGoing + " new)" : "")
                    + ", " + saved + " saved");
        }
    }

    /** One email that may be due, before its claim. */
    private record Due(Person person, String key, Content content) {}

    // ------------------------------------------------- new events from clubs

    private void sendClubEvents(Instant now) {
        ZonedDateTime slot = now.atZone(properties.zone()).with(SEND_AT);
        if (!isDue(slot, CLUB_EVENTS_GRACE, now)) return;

        Map<Person, List<EventLine>> byPerson = new LinkedHashMap<>();
        jdbc.query("""
                SELECT u.id AS user_id, u.email, %s
                FROM events e
                JOIN clubs c ON c.id = e.organizer_id
                JOIN user_followed_clubs f ON f.club_id = c.id
                JOIN users u ON u.id = f.user_id
                WHERE e.created_at >= ? AND e.created_at < ? AND e.date_time > ? AND %s
                ORDER BY u.id, e.date_time, e.id
                """.formatted(EVENT_COLUMNS, SearchRepository.NEXT_OF_SERIES.formatted("?")),
                (rs, row) -> byPerson.computeIfAbsent(person(rs), p -> new ArrayList<>()).add(eventLine(rs)),
                utc(slot.minusDays(1).toInstant()), utc(slot.toInstant()), utc(now), utc(now));

        Batch batch = new Batch(EmailKind.CLUB_EVENTS);
        byPerson.forEach((person, events) -> {
            EventLine first = events.getFirst();
            boolean one = events.size() == 1;
            int more = events.size() - MOST_CLUB_EVENTS;
            batch.send(person, slot.toLocalDate().toString(),
                    "You are getting this because you follow these clubs.",
                    one ? Content.about(first, first.clubName() + ": " + first.title(),
                                    "New from " + first.clubName())
                            : Content.list(events.size() + " new events from your clubs", "New from your clubs",
                                    more > 0 ? "Here are the first " + MOST_CLUB_EVENTS + ". There are "
                                            + more + " more on CampusVibe."
                                            : "Added in the last day.",
                                    events.subList(0, Math.min(events.size(), MOST_CLUB_EVENTS))));
        });
        batch.report();
    }

    // ---------------------------------------------------------------- digest

    private void sendDigests(Instant now) {
        ZonedDateTime slot = now.atZone(properties.zone())
                .with(TemporalAdjusters.previousOrSame(DIGEST_DAY)).with(SEND_AT);
        // No postal address, no digest: Canada's anti-spam law wants one in it.
        // NotificationScheduler says so in the log at startup.
        if (!isDue(slot, DIGEST_GRACE, now) || !properties.hasMailingAddress()) return;

        String key = slot.toLocalDate().toString();
        // Only to save work: claim() is what decides.
        List<Person> people = jdbc.query("""
                SELECT u.id AS user_id, u.email
                FROM users u
                LEFT JOIN user_notification_preferences p ON p.user_id = u.id
                WHERE u.email_verified AND COALESCE(p.weekly_digest, TRUE)
                  AND NOT EXISTS (
                      SELECT 1 FROM email_deliveries d
                      WHERE d.user_id = u.id AND d.kind = ? AND d.dedupe_key = ?
                        AND (d.status <> 'FAILED' OR d.attempts >= ?))
                ORDER BY u.id
                """, (rs, row) -> person(rs),
                EmailKind.WEEKLY_DIGEST.name(), key, EmailDeliveries.MAX_ATTEMPTS);

        Batch batch = new Batch(EmailKind.WEEKLY_DIGEST);
        for (Person person : people) {
            if (batch.stopped() || !properties.allows(person.email())) continue;
            List<EventLine> events = digestFor(person.id(), now, slot.plusDays(7).toInstant());
            if (events.isEmpty()) continue;
            batch.send(person, key,
                    "You are getting this once a week because you have a CampusVibe account.",
                    Content.list(
                            "This week on campus: " + events.getFirst().title()
                                    + (events.size() == 1 ? "" : " and " + (events.size() - 1) + " more"),
                            "This week on campus",
                            "Picked from the clubs you follow, your interests and what is popular.",
                            events));
        }
        batch.report();
    }

    /**
     * Followed clubs first, then shared interests, then the most saved and
     * joined; what is chosen is then listed by date. Events the person is
     * already going to are left out, because those have a reminder.
     */
    private List<EventLine> digestFor(long userId, Instant from, Instant until) {
        return jdbc.query("""
                SELECT * FROM (
                    SELECT %s
                    FROM events e
                    JOIN clubs c ON c.id = e.organizer_id
                    WHERE e.date_time > ? AND e.date_time < ? AND %s
                      AND NOT EXISTS (SELECT 1 FROM user_event_rsvps r
                                      WHERE r.event_id = e.id AND r.user_id = ?)
                    ORDER BY
                      EXISTS (SELECT 1 FROM user_followed_clubs f
                              WHERE f.club_id = c.id AND f.user_id = ?) DESC,
                      EXISTS (SELECT 1 FROM event_topic_assignments t
                              JOIN user_interests i ON i.interest_slug = t.interest_slug
                              WHERE t.event_id = e.id AND i.user_id = ?) DESC,
                      (SELECT COUNT(*) FROM user_event_rsvps r WHERE r.event_id = e.id)
                        + (SELECT COUNT(*) FROM user_saved_events s WHERE s.event_id = e.id) DESC,
                      e.date_time, e.id
                    LIMIT ?
                ) chosen
                ORDER BY date_time, event_id
                """.formatted(EVENT_COLUMNS, SearchRepository.NEXT_OF_SERIES.formatted("?")), EVENT,
                utc(from), utc(until), utc(from), userId, userId, userId, MOST_DIGEST_EVENTS);
    }

    // --------------------------------------------------------------- sending

    /** One run of one kind of email. */
    private final class Batch {
        private final EmailKind kind;
        private int sent;
        private int failed;
        private int failedInARow;

        Batch(EmailKind kind) {
            this.kind = kind;
        }

        /** The mail server looks down. Nobody else is claimed, so the next run gets to them. */
        boolean stopped() {
            return failedInARow >= GIVE_UP_AFTER;
        }

        void send(Person person, String key, String reason, Content content) {
            if (stopped() || !properties.allows(person.email())
                    || !deliveries.claim(person.id(), kind, key)) {
                return;
            }
            boolean ok = false;
            try {
                ok = mailSender.deliver(
                        template.notification(person.email(), person.id(), kind, reason, content));
            } finally {
                deliveries.finish(person.id(), kind, key, ok);
            }
            if (ok) {
                sent++;
                failedInARow = 0;
            } else {
                failed++;
                failedInARow++;
            }
            pause();
        }

        void report() {
            if (sent + failed > 0) log.info("Email {}: {} sent, {} failed", kind, sent, failed);
        }
    }

    private void pause() {
        try {
            Thread.sleep(properties.pause());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Stopped while sending email", e);
        }
    }

    // --------------------------------------------------------------- helpers

    private static boolean isDue(ZonedDateTime slot, Duration grace, Instant now) {
        Instant start = slot.toInstant();
        return !now.isBefore(start) && now.isBefore(start.plus(grace));
    }

    private static Person person(ResultSet rs) throws SQLException {
        return new Person(rs.getLong("user_id"), rs.getString("email"));
    }

    private static EventLine eventLine(ResultSet rs) throws SQLException {
        return new EventLine(rs.getLong("event_id"), rs.getString("slug"), rs.getString("title"),
                rs.getObject("date_time", OffsetDateTime.class).toInstant(),
                rs.getString("location"), rs.getString("club_name"));
    }

    /** Null when the column is. */
    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime at = rs.getObject(column, OffsetDateTime.class);
        return at == null ? null : at.toInstant();
    }

    private static boolean isAfter(Instant at, Instant other) {
        return at != null && at.isAfter(other);
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
