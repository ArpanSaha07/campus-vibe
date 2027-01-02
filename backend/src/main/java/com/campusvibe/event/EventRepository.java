package com.campusvibe.event;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Every read here loads the organizing club with the event.
 *
 * Event.organizer is LAZY, which is right — the write paths have no use for it.
 * But EventMapper reads the club's name for the DTO, and a lazy proxy answers
 * getId() straight from the identifier while getName() has to initialize it.
 * Without these graphs that is one extra select per event.
 *
 * Measured on GET /api/v1/events with 6 events: 13 statements with the graph,
 * 17 without.
 *
 * The remaining cost is 2 statements per event, for the `images` and
 * `categories` element collections the mapper copies. That predates this and is
 * not addressed here — see todo.md.
 *
 * The overrides exist only to attach the graph; the queries are unchanged.
 */
public interface EventRepository extends JpaRepository<Event, Long> {

    @EntityGraph(attributePaths = "organizer")
    Optional<Event> findBySlug(String slug);

    @Override
    @EntityGraph(attributePaths = "organizer")
    List<Event> findAll();

    @Override
    @EntityGraph(attributePaths = "organizer")
    List<Event> findAllById(Iterable<Long> ids);

    @Override
    @EntityGraph(attributePaths = "organizer")
    Optional<Event> findById(Long id);

    /**
     * By club id rather than by Club: the caller has a slug from a query string,
     * and loading the club first only to pass it back as a predicate would cost
     * a second query to prove something the foreign key already knows.
     */
    @EntityGraph(attributePaths = "organizer")
    List<Event> findByOrganizerId(String organizerId);

    /** Makes whoever chooses an event for the homepage wait for the one before, until that commits. */
    @Query(value = "SELECT 1 FROM pg_advisory_xact_lock(56)", nativeQuery = true)
    Integer lockPromoted();

    /** Events on the homepage by choice that are not over. The dates of a repeating event are one. */
    @Query(value = """
            SELECT COUNT(DISTINCT COALESCE(CAST(series_id AS text), CAST(id AS text)))
            FROM events WHERE promoted AND end_time > :now
            """, nativeQuery = true)
    long countPromoted(Instant now);

    /** One event, or every date of its series when it has one. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Event e set e.promoted = :promoted where e.id = :id or e.seriesId = :seriesId")
    void setPromoted(Long id, UUID seriesId, boolean promoted);

    /**
     * Events that have not ended -- running now or still to come -- soonest
     * start first. The one definition of still attendable (V35); pass now().
     */
    @EntityGraph(attributePaths = "organizer")
    List<Event> findByEndTimeAfterOrderByDateTimeAsc(Instant now);

    /** The dates of a repeating event that are not over, soonest first. */
    @EntityGraph(attributePaths = "organizer")
    List<Event> findBySeriesIdAndEndTimeAfterOrderByDateTimeAsc(UUID seriesId, Instant now);

    /** Every date of a repeating event, over or not. */
    List<Event> findBySeriesId(UUID seriesId);

    /** The dates of a repeating event from one of them on, that one included. */
    @EntityGraph(attributePaths = "organizer")
    List<Event> findBySeriesIdAndDateTimeGreaterThanEqualOrderByDateTimeAsc(UUID seriesId, Instant from);

    /** The one way an event that is up joins a series, or its series changes how it repeats. */
    @Modifying(flushAutomatically = true)
    @Query(value = "UPDATE events SET series_id = :seriesId, repeats = :repeats WHERE id IN (:ids)", nativeQuery = true)
    void putInSeries(List<Long> ids, UUID seriesId, String repeats);

    /** Whether any event shows this photo. The dates of a series share theirs. */
    @Query(value = "SELECT EXISTS (SELECT 1 FROM event_images WHERE url = :key)", nativeQuery = true)
    boolean showsImage(String key);

    /** Events starting in a window; the Instagram import checks these for duplicates. */
    @EntityGraph(attributePaths = "organizer")
    List<Event> findByDateTimeBetween(Instant from, Instant to);

    /**
     * Holds the event until the transaction ends, so two people cannot take the
     * last spot at once. Empty when there is no such event.
     */
    @Query(value = "SELECT id FROM events WHERE id = :id FOR NO KEY UPDATE", nativeQuery = true)
    Optional<Long> lock(Long id);

    /** Asked after {@link #lock}, so it counts whoever got there first. */
    @Query(value = "SELECT COUNT(*) FROM user_event_rsvps WHERE event_id = :id", nativeQuery = true)
    long countGoing(Long id);

    /** Imported events whose description may still name its Instagram account; see InstagramCreditLineBackfill. */
    @Query("""
            select e.id from Event e
            where e.sourceUrl is not null
              and (e.description like '%From @%''s Instagram post.%'
                or e.description like '%From @%''s Instagram story.%')
            """)
    List<Long> findIdsNamingAnInstagramAccount();
}
