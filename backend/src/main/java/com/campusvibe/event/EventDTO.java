package com.campusvibe.event;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record EventDTO(
        Long id,
        String title,
        String description,
        Instant dateTime,
        Instant endTime,
        Instant createdAt,
        String location,
        String price,
        String organizerId,
        // The club's display name, alongside its id. Every surface that shows an
        // event shows who runs it, and without this the frontend had to either
        // fetch the club per card or guess the name from the slug.
        String organizerName,
        Integer followers,
        List<String> images,
        Boolean promoted,
        Integer capacity,
        Integer registered,
        // Two fields, not one merged array. A single list would put `workshop`
        // beside `robotics` with nothing saying which is which, and every
        // consumer would have to look each value up to find out. Both carry
        // slugs; labels come from GET /api/v1/event-formats and
        // GET /api/v1/interests.
        List<String> topics,
        List<String> formats,
        // Where the event came from when it was imported from Instagram: the
        // post, the story while it is still up, or the account's profile.
        // Null for events typed into CampusVibe. A card with one links there.
        String sourceUrl,
        String slug,
        // Optional details the club may add to the place, null when it did not.
        String room,
        String address,
        String directions,
        // Up to four short facts, in the club's order.
        List<EventNote> goodToKnow,
        // Where people buy a ticket, or register when it is free, on the club's own
        // tool (SignUp). Null when they sign up here.
        String ticketUrl,
        // Shared by every date of an event that repeats, and how often it does. Null for one that does not.
        UUID seriesId,
        Repeat repeats,
        // The Google place behind the location, for the link to Google Maps.
        // Null when the club typed the place itself.
        String placeId,
        // When people can register or buy a ticket (RegistrationWindow). Null for no limit.
        Instant registrationOpensAt,
        Instant registrationClosesAt
) {
    /** Without the optional fields, for tests that do not look at them. */
    public EventDTO(Long id, String title, String description, Instant dateTime, Instant endTime,
                    Instant createdAt, String location, String price, String organizerId,
                    String organizerName, Integer followers, List<String> images, Boolean promoted,
                    Integer capacity, Integer registered, List<String> topics, List<String> formats, String slug) {
        this(id, title, description, dateTime, endTime, createdAt, location, price, organizerId,
                organizerName, followers, images, promoted, capacity, registered, topics, formats, null, slug,
                null, null, null, List.of(), null, null, null, null, null, null);
    }
}
