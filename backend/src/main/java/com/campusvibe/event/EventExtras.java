package com.campusvibe.event;

import com.campusvibe.common.WebLinks;
import com.campusvibe.exception.RequestValidationException;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * The optional details of an event: where exactly it is, what to know before
 * coming, and where people buy a ticket or register. Creating and editing both go through {@link #of}, so they trim and
 * refuse the same things.
 */
public record EventExtras(String room, String address, String directions, List<EventNote> goodToKnow,
                          String ticketUrl, String placeId) {

    public static final int MAX_NOTES = 4;
    static final int MAX_NOTE_TITLE = 40;
    static final int MAX_NOTE_TEXT = 120;
    static final int MAX_ROOM = 100;
    static final int MAX_ADDRESS = 200;
    static final int MAX_DIRECTIONS = 300;
    static final int MAX_TICKET_URL = 500;
    /** The characters Google makes an id of. */
    private static final Pattern PLACE_ID = Pattern.compile("[A-Za-z0-9_-]{1,255}");
    private static final String TICKET_LINK = "The link";

    public static EventExtras of(String room, String address, String directions, List<EventNote> notes,
                                 String ticketUrl, String placeId) {
        return new EventExtras(
                clean(room, MAX_ROOM, "The room"),
                clean(address, MAX_ADDRESS, "The street address"),
                clean(directions, MAX_DIRECTIONS, "How to find it"),
                cleanNotes(notes),
                WebLinks.normalise(clean(ticketUrl, MAX_TICKET_URL, TICKET_LINK), TICKET_LINK),
                cleanPlaceId(placeId));
    }

    void applyTo(Event event) {
        event.setRoom(room);
        event.setAddress(address);
        event.setDirections(directions);
        event.setTicketUrl(ticketUrl);
        event.setPlaceId(placeId);
        // Refilled only when it changed, and in place: a new list makes
        // Hibernate delete and reinsert every row.
        if (!event.getGoodToKnow().equals(goodToKnow)) {
            event.replaceGoodToKnow(goodToKnow);
        }
    }

    private static List<EventNote> cleanNotes(List<EventNote> notes) {
        List<EventNote> kept = new ArrayList<>();
        for (EventNote note : notes == null ? List.<EventNote>of() : notes) {
            if (note == null) continue;
            String title = clean(note.title(), MAX_NOTE_TITLE, "A Good to know heading");
            String text = clean(note.text(), MAX_NOTE_TEXT, "A Good to know fact");
            if (title == null && text == null) continue;
            if (title == null || text == null) {
                throw new RequestValidationException("Each Good to know fact needs a heading and a text");
            }
            kept.add(new EventNote(title, text));
        }
        if (kept.size() > MAX_NOTES) {
            throw new RequestValidationException("An event can have up to %d Good to know facts".formatted(MAX_NOTES));
        }
        return List.copyOf(kept);
    }

    /** Only its shape is checked: a wrong id can only spoil the club's own map link. */
    private static String cleanPlaceId(String placeId) {
        if (placeId == null || placeId.isBlank()) return null;
        if (!PLACE_ID.matcher(placeId).matches()) {
            throw new RequestValidationException("That is not a Google place. Pick the place again");
        }
        return placeId;
    }

    private static String clean(String value, int max, String what) {
        if (value == null || value.isBlank()) return null;
        String trimmed = value.trim();
        if (trimmed.length() > max) {
            throw new RequestValidationException("%s can be up to %d characters".formatted(what, max));
        }
        return trimmed;
    }
}
