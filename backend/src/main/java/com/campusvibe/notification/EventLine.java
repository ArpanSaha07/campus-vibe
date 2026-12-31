package com.campusvibe.notification;

import java.time.Instant;

/**
 * An event as an email lists it.
 *
 * @param note one more line under it in a list, or null
 */
record EventLine(long id, String slug, String title, Instant start, String location, String clubName, String note) {

    EventLine(long id, String slug, String title, Instant start, String location, String clubName) {
        this(id, slug, title, start, location, clubName, null);
    }

    EventLine withNote(String note) {
        return new EventLine(id, slug, title, start, location, clubName, note);
    }
}
