package com.campusvibe.notification;

import java.time.Instant;

/** An event as an email lists it. */
record EventLine(long id, String slug, String title, Instant start, String location, String clubName) {}
