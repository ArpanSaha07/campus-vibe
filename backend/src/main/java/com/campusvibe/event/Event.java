package com.campusvibe.event;

import com.campusvibe.club.Club;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.Formula;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "events")
@Getter
@Setter
@NoArgsConstructor
public class Event {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 47, updatable = false)
    private String slug;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "date_time", nullable = false)
    private Instant dateTime;

    /*
     * Required since V35. An event is still attendable while endTime is in the
     * future, and ongoing while dateTime <= now < endTime -- one definition,
     * used by search, the upcoming list and every past/upcoming split in the
     * frontend. EventService enforces end after start and at most 14 days.
     */
    @Column(name = "end_time", nullable = false)
    private Instant endTime;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    private String location;
    private String price;

    /* Optional details of the place (V55). Location stays the venue's name. */
    private String room;
    private String address;
    private String directions;

    /** The Google place the club picked (V62). Null when it typed the place itself. */
    @Column(name = "place_id")
    private String placeId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organizer_id", nullable = false)
    private Club organizer;

    @Column(nullable = false)
    private Integer followers = 0;

    /*
     * Ordered, and the order is data: the first photo is the event's banner
     * (Arpan, 2026-09-15). Without an order column Postgres returns these rows
     * in whatever physical order they happen to sit in, so a chosen banner could
     * silently change once freed space was reused. V34 adds sort_order.
     */
    @ElementCollection
    @CollectionTable(name = "event_images", joinColumns = @JoinColumn(name = "event_id"))
    @OrderColumn(name = "sort_order")
    @Column(name = "url")
    private List<String> images = new ArrayList<>();

    /** Short facts for people who come, in the order the club wrote them. */
    @ElementCollection
    @CollectionTable(name = "event_good_to_know", joinColumns = @JoinColumn(name = "event_id"))
    @OrderColumn(name = "sort_order")
    @BatchSize(size = 50)
    @Setter(AccessLevel.NONE)
    private List<EventNote> goodToKnow = new ArrayList<>();

    /** Chosen for the homepage by a platform admin, on every date of its series.
     *  Changed only by {@link EventRepository#setPromoted}. */
    @Column(nullable = false, updatable = false)
    private Boolean promoted = false;

    private Integer capacity;

    /**
     * How many people said they are going, counted on every read. It was a stored
     * number that nothing ever updated, so every event showed 0 going.
     */
    @Formula("(SELECT COUNT(*) FROM user_event_rsvps r WHERE r.event_id = id)")
    @Setter(AccessLevel.NONE)
    private Integer registered = 0;

    /** Where people buy a ticket, or register for a free event (V57). See {@link SignUp}. */
    @Column(name = "ticket_url")
    private String ticketUrl;

    /** When people can sign up, if the club set it (V65). Read through {@link #registration()}. */
    @Column(name = "registration_opens_at")
    private Instant registrationOpensAt;

    @Column(name = "registration_closes_at")
    private Instant registrationClosesAt;

    /** Shared by the dates of an event that repeats (V61). Null, with repeats, for one that does not.
     *  Changed only by {@link EventRepository#putInSeries}. */
    @Column(name = "series_id", updatable = false)
    private UUID seriesId;

    @Enumerated(EnumType.STRING)
    @Column(updatable = false)
    private Repeat repeats;

    /** When the club last moved the start, and the place (V58). */
    @Column(name = "time_changed_at")
    private Instant timeChangedAt;

    @Column(name = "place_changed_at")
    private Instant placeChangedAt;

    /**
     * Where an imported event came from (V40): the permanent Instagram link,
     * plus a story's own link and when it stops working. Null for events typed
     * into CampusVibe. Read through {@link #currentSourceUrl()}.
     */
    @Column(name = "source_url")
    private String sourceUrl;

    @Column(name = "source_story_url")
    private String sourceStoryUrl;

    @Column(name = "source_story_expires_at")
    private Instant sourceStoryExpiresAt;

    /** The story while it is still up, otherwise the permanent link. */
    public String currentSourceUrl() {
        if (sourceStoryUrl != null && sourceStoryExpiresAt != null && Instant.now().isBefore(sourceStoryExpiresAt)) {
            return sourceStoryUrl;
        }
        return sourceUrl;
    }

    /*
     * Two axes, two vocabularies, and no event category -- see V28 and
     * decisions D2 and D3 in interests_and_categories.md.
     *
     * formatSlugs says what kind of thing this is (Workshop, Panel) and comes
     * from event_formats, which is events-only because those words mean nothing
     * as a student interest. topicSlugs says what it is about and comes from
     * interest_catalogue, shared with students and clubs -- which is what makes
     * matching a student to an event a direct join rather than a mapping.
     *
     * Sets rather than Lists: both are composite-key join tables, so a
     * duplicate is impossible in the database and a List would only invite code
     * that pretends order means something here.
     */

    @ElementCollection
    @CollectionTable(name = "event_format_assignments", joinColumns = @JoinColumn(name = "event_id"))
    @Column(name = "format_slug")
    private Set<String> formatSlugs = new HashSet<>();

    @ElementCollection
    @CollectionTable(name = "event_topic_assignments", joinColumns = @JoinColumn(name = "event_id"))
    @Column(name = "interest_slug")
    private Set<String> topicSlugs = new HashSet<>();

    /** When an opening people could be waiting for last changed (V66). Null: never. */
    @Column(name = "registration_opens_changed_at")
    private Instant registrationOpensChangedAt;

    public RegistrationWindow registration() {
        return new RegistrationWindow(registrationOpensAt, registrationClosesAt);
    }

    void setRegistration(RegistrationWindow window) {
        registrationOpensAt = window.opensAt();
        registrationClosesAt = window.closesAt();
    }

    /** Also stamps a new opening, unless it was past before and still is, which is news to nobody. */
    void changeRegistration(RegistrationWindow window, Instant now) {
        RegistrationWindow before = registration();
        if (before.opensAt() != null && !before.opensAt().equals(window.opensAt())
                && (before.opensAfter(now) || window.opensAfter(now))) {
            registrationOpensChangedAt = now;
        }
        setRegistration(window);
    }

    /** The same event, photos too, on another day of its series. The caller gives it a slug. */
    Event onAnotherDay(Instant start, Instant end) {
        Event copy = new Event();
        copy.title = title;
        copy.description = description;
        copy.dateTime = start;
        copy.endTime = end;
        copy.createdAt = createdAt;
        copy.location = location;
        copy.price = price;
        copy.room = room;
        copy.address = address;
        copy.directions = directions;
        copy.placeId = placeId;
        copy.organizer = organizer;
        copy.capacity = capacity;
        copy.ticketUrl = ticketUrl;
        copy.setRegistration(registration());
        copy.seriesId = seriesId;
        copy.repeats = repeats;
        copy.promoted = promoted;
        copy.images.addAll(images);
        copy.goodToKnow.addAll(goodToKnow);
        copy.topicSlugs.addAll(topicSlugs);
        copy.formatSlugs.addAll(formatSlugs);
        return copy;
    }

    /** To read only. Change the notes with {@link #replaceGoodToKnow}. */
    public List<EventNote> getGoodToKnow() {
        return Collections.unmodifiableList(goodToKnow);
    }

    /** Refills the list Hibernate watches. A new list in its place could go unsaved (BUG-044). */
    public void replaceGoodToKnow(List<EventNote> notes) {
        goodToKnow.clear();
        goodToKnow.addAll(notes);
    }
}
