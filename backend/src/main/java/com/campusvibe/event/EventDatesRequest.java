package com.campusvibe.event;

import java.time.LocalDate;
import java.util.List;

/**
 * The dates an event happens on besides its own: a pattern and its last day, or
 * {@link Repeat#CUSTOM} and the dates themselves. All null for none.
 */
public record EventDatesRequest(Repeat repeats, LocalDate repeatUntil, List<EventDate> customDates) {}
