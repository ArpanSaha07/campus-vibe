package com.campusvibe.event;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record EventCreateRequest(
        String title,
        String description,
        Instant dateTime,
        Instant endTime,
        String location,
        String price,
        String organizerId,
        Integer capacity,
        List<String> topics,
        List<String> formats,
        String room,
        String address,
        String directions,
        List<EventNote> goodToKnow,
        String ticketUrl,
        // Null for an event that happens once. repeatUntil is the last day it may fall on.
        Repeat repeats,
        LocalDate repeatUntil,
        String placeId
) {
    EventExtras extras() {
        return EventExtras.of(room, address, directions, goodToKnow, ticketUrl, placeId);
    }
}
