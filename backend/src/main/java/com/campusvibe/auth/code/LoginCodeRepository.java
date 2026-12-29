package com.campusvibe.auth.code;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface LoginCodeRepository extends JpaRepository<LoginCode, UUID> {

    /**
     * Locked for the rest of the transaction. Without it, guesses sent at the
     * same moment all read the same attempt count and share one try.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from LoginCode c where c.id = :id")
    Optional<LoginCode> findForUpdate(@Param("id") UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LoginCode> findBySignupTokenHash(String signupTokenHash);

    long countByEmailAndCreatedAtAfter(String email, Instant since);

    @Modifying
    @Query("update LoginCode c set c.closedAt = :now where c.email = :email and c.closedAt is null")
    void closeOpenCodes(@Param("email") String email, @Param("now") Instant now);

    @Modifying
    @Query("delete from LoginCode c where c.createdAt < :before")
    void deleteOlderThan(@Param("before") Instant before);
}
