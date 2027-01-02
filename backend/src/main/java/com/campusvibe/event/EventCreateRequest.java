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
        // Only for CUSTOM: the dates after the first.
        List<EventDate> customDates,
        String placeId,
        // When people can register or buy a ticket (RegistrationWindow). Null for no limit.
        Instant registrationOpensAt,
        Instant registrationClosesAt,
        // For an event on several dates: true moves the window along with each date,
        // false gives every date the same one. Null is false.
        Boolean registrationPerDate
) {
    EventDatesRequest dates() {
        return new EventDatesRequest(repeats, repeatUntil, customDates, registrationPerDate);
    }

    EventExtras extras() {
        return EventExtras.of(room, address, directions, goodToKnow, ticketUrl, placeId);
    }

    RegistrationWindow registration() {
        return new RegistrationWindow(registrationOpensAt, registrationClosesAt);
    }
}
