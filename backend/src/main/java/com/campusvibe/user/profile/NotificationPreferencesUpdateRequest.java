package com.campusvibe.user.profile;

/**
 * Every switch at once.
 *
 * <p>Primitive booleans, so a missing key is {@code false} rather than null.
 * That is the right reading here and only here: the screen renders every switch
 * and submits every switch, and the alternative — boxed Booleans with
 * null-means-untouched — would let a truncated body silently leave someone
 * subscribed to something they had just turned off.
 *
 * <p>The last four came later (V59, V66) and are the exception: a page loaded before
 * their release does not send them, and must not turn them off. Null leaves them.
 */
public record NotificationPreferencesUpdateRequest(
		boolean eventReminders,
		boolean clubAnnouncements,
		boolean weeklyDigest,
		boolean newFollowerEvents,
		boolean productNews,
		Boolean eventChanges,
		Boolean clubTeamUpdates,
		TeamUpdateFrequency teamUpdateFrequency,
		Boolean registrationReminders
) {}
