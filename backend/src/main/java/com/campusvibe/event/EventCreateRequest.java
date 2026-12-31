package com.campusvibe.event;

import java.time.Instant;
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
        String ticketUrl
) {
    EventExtras extras() {
        return EventExtras.of(room, address, directions, goodToKnow, ticketUrl);
    }
}
