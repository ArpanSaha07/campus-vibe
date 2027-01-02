package com.campusvibe.event;

import java.time.Instant;

/**
 * How one event of a club is doing. For the club's team only.
 *
 * @param newGoing how many of {@code going} joined in the last seven days
 * @param reminders how many asked to be told when registration opens
 */
public record EventCountsDTO(
        Long eventId,
        String slug,
        String title,
        Instant dateTime,
        Instant endTime,
        int going,
        int saved,
        int newGoing,
        int reminders
) {}
