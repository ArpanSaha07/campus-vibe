package com.campusvibe.event;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

/**
 * Who is coming, for the people who run the club. Both paths sit under a public
 * GET prefix, so {@code SecurityFilterChainConfig} names them as signed-in only.
 */
@RestController
public class EventAudienceController {

    private final EventAudience audience;

    public EventAudienceController(EventAudience audience) {
        this.audience = audience;
    }

    @GetMapping("/api/v1/clubs/{clubId}/event-counts")
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #clubId)")
    public List<EventCountsDTO> counts(@PathVariable String clubId) {
        return audience.countsFor(clubId, Instant.now());
    }

    @GetMapping("/api/v1/events/{id}/participants")
    @PreAuthorize("@clubPermissionService.canManageEvent(authentication, #id)")
    public EventParticipantsDTO participants(@PathVariable Long id) {
        return audience.participantsOf(id);
    }
}
