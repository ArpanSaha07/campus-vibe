package com.campusvibe.event;

import java.util.List;

/**
 * Who is coming to an event. For the club's team only.
 *
 * <p>Names and nothing else: a club sees no address and no profile (Arpan,
 * 2026-09-15). Somebody who only saved the event is counted and not named,
 * because they told nobody they are coming.
 */
public record EventParticipantsDTO(int going, int saved, List<String> names) {}
