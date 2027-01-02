package com.campusvibe.event;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * The event form as somebody left it. Nothing is required and nothing is
 * checked: a draft without a date, or with a price half typed, is what a draft
 * is for. Publishing checks it all, through the same path as a new event.
 */
public record EventDraftFields(
        String title,
        String description,
        Instant dateTime,
        Instant endTime,
        String location,
        String price,
        Integer capacity,
        List<String> topics,
        List<String> formats,
        String room,
        String address,
        String directions,
        List<EventNote> goodToKnow,
        String ticketUrl,
        Repeat repeats,
        LocalDate repeatUntil,
        String placeId,
        // The day, for a draft that has no start time yet. Null once dateTime is set.
        LocalDate startDay,
        // Null in a draft from before V64.
        List<EventDate> customDates,
        // Null in a draft from before V65.
        Instant registrationOpensAt,
        Instant registrationClosesAt,
        Boolean registrationPerDate
) {
    EventCreateRequest toRequest(String clubId) {
        return new EventCreateRequest(title, description, dateTime, endTime, location, price, clubId, capacity,
                topics, formats, room, address, directions, goodToKnow, ticketUrl, repeats, repeatUntil,
                customDates, placeId, registrationOpensAt, registrationClosesAt, registrationPerDate);
    }
}
