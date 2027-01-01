package com.campusvibe.event;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * One more date of an event, in Montreal time.
 *
 * @param startTime null for the same time as the event itself
 * @param endTime   null to run as long as the event does; at or before the
 *                  start, it is on the next day
 */
public record EventDate(LocalDate day, LocalTime startTime, LocalTime endTime) {}
