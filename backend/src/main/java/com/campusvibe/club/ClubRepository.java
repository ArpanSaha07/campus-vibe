package com.campusvibe.club;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ClubRepository extends JpaRepository<Club, String> {
    long countByFeaturedTrue();

    /** Makes whoever features a club wait for the one before, until that commits. */
    @Query(value = "SELECT 1 FROM pg_advisory_xact_lock(55)", nativeQuery = true)
    Integer lockFeatured();

    // findByClubAdminId is gone with the clubs.club_admin_id column (V12).
    // "Which clubs does this user manage?" is now
    // ClubAdminAssignmentRepository.findByUserIdAndStatus, which can answer it
    // for more than one club and distinguishes owners from admins.
}
