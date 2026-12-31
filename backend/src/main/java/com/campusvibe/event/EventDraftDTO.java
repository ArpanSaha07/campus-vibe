package com.campusvibe.event;

import java.time.Instant;

/** An event a club is still working on. For its team only. */
public record EventDraftDTO(
        Long id,
        String clubId,
        EventDraftFields fields,
        // Fetched one at a time, by position, with the caller's token.
        int imageCount,
        Instant updatedAt
) {}
