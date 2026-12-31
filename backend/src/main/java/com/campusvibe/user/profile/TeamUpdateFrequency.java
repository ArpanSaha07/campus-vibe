package com.campusvibe.user.profile;

/**
 * How often a club's team hears about its events. Every choice includes the
 * emails 24 and 2 hours before each event; the last two add a summary.
 */
public enum TeamUpdateFrequency {
	BEFORE_EVENTS,
	/** Monday morning. */
	WEEKLY,
	/** Every morning that has something new. */
	DAILY
}
