package com.campusvibe.instagram;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface InstagramEventCandidateRepository extends JpaRepository<InstagramEventCandidate, Long> {

    /** Candidates from before V44 whose host has not been checked yet. */
    @Query("SELECT c.id FROM InstagramEventCandidate c WHERE c.hostChecked = false ORDER BY c.id")
    List<Long> findHostUncheckedIds();

    @EntityGraph(attributePaths = {"story", "source", "source.club"})
    List<InstagramEventCandidate> findByStatusInOrderByCreatedAtDesc(
            Collection<InstagramEventCandidate.Status> statuses, Limit limit);

    /** One candidate with what its DTO reads, so mapping needs no open session. */
    @EntityGraph(attributePaths = {"story", "source", "source.club"})
    Optional<InstagramEventCandidate> findWithDetailsById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from InstagramEventCandidate c where c.id = :id")
    Optional<InstagramEventCandidate> findByIdForUpdate(@Param("id") Long id);

    /**
     * What this import already settled near a start time, for duplicate detection.
     * A draft somebody deleted counts, so the event does not come back.
     */
    @Query("""
            select c from InstagramEventCandidate c join fetch c.story
            where c.dateTime between :from and :to
              and c.status in (com.campusvibe.instagram.InstagramEventCandidate.Status.DRAFTED,
                               com.campusvibe.instagram.InstagramEventCandidate.Status.REJECTED,
                               com.campusvibe.instagram.InstagramEventCandidate.Status.PUBLISHED)
            """)
    List<InstagramEventCandidate> findLiveBetween(@Param("from") Instant from, @Param("to") Instant to);

    /** The same, for one account's events when one of the two has no date: coming ones and recent undated ones. */
    @Query("""
            select c from InstagramEventCandidate c join fetch c.story
            where c.source.id = :sourceId
              and (c.dateTime >= :now or (c.dateTime is null and c.createdAt >= :since))
              and c.status in (com.campusvibe.instagram.InstagramEventCandidate.Status.DRAFTED,
                               com.campusvibe.instagram.InstagramEventCandidate.Status.REJECTED,
                               com.campusvibe.instagram.InstagramEventCandidate.Status.PUBLISHED)
            """)
    List<InstagramEventCandidate> findLiveOfSource(@Param("sourceId") Long sourceId, @Param("now") Instant now,
                                                   @Param("since") Instant since);

    long countByStatus(InstagramEventCandidate.Status status);
}
