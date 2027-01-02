package com.campusvibe.user.profile;

/**
 * The email switches, and how often a club's team hears. Mirrors {@code NotificationPreferences} in
 * {@code frontend/app/types/index.ts}.
 *
 * <p>Nothing here can silence a sign-in code. That is transactional, the person
 * asked for it, and a preference that could stop it would lock someone out of their own account.
 */
public record NotificationPreferencesDTO(
		boolean eventReminders,
		boolean clubAnnouncements,
		boolean weeklyDigest,
		boolean newFollowerEvents,
		boolean productNews,
		boolean eventChanges,
		boolean clubTeamUpdates,
		TeamUpdateFrequency teamUpdateFrequency,
		boolean registrationReminders
) {}
