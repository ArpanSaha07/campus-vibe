package com.campusvibe.user;

import com.campusvibe.event.EventDTO;

import java.time.Instant;

/**
 * An event plus the signed-in user's relationship to it.
 *
 * Both flags travel together because they are independent: an event can be
 * saved, going, or both. Collapsing them into a single status here would throw
 * away the state the "saved" heart needs on an event the user is going to.
 */
public record MyEventDTO(
		EventDTO event,
		boolean going,
		boolean saved,
		// When the club last moved the start or the place, if this person had the
		// event before that. Null when there is nothing to tell them.
		Instant timeChangedAt,
		Instant placeChangedAt,
		// Asked to be told when registration opens. Always a saved event too.
		boolean reminder,
		// The same rule as the two above, for when registration opens.
		Instant registrationOpensChangedAt
) {}
