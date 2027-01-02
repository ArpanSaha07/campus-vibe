package com.campusvibe.user;

import com.campusvibe.event.Event;
import com.campusvibe.event.EventAudience;
import com.campusvibe.event.EventMapper;
import com.campusvibe.event.EventRepository;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The signed-in user's saved events and RSVPs — the data behind the My events
 * page.
 *
 * Saving and RSVPing are runtime data, so they are written here through the
 * normal service path and never seeded through Flyway
 * (see .claude/skills/database-lifecycle).
 */
@Service
public class MyEventService {

	private final UserRepository userRepository;
	private final EventRepository eventRepository;
	private final EventMapper eventMapper;
	private final EventAudience audience;

	public MyEventService(UserRepository userRepository,
	                      EventRepository eventRepository,
	                      EventMapper eventMapper,
	                      EventAudience audience) {
		this.userRepository = userRepository;
		this.eventRepository = eventRepository;
		this.eventMapper = eventMapper;
		this.audience = audience;
	}

	/**
	 * Every event the user has saved or is going to, in one response.
	 *
	 * The Going / Saved / Past tabs are three views of this one list, so the page
	 * splits them client-side rather than paying for a request per tab.
	 */
	@Transactional(readOnly = true)
	public List<MyEventDTO> listMyEvents(String email) {
		User user = requireUser(email);
		Set<Long> saved = user.getSavedEventIds();
		Set<Long> going = user.getGoingEventIds();

		Set<Long> reminders = user.getRegistrationReminderIds();

		Set<Long> linkedIds = new HashSet<>(saved);
		linkedIds.addAll(going);
		if (linkedIds.isEmpty()) {
			return List.of();
		}

		Map<Long, Instant> since = audience.sinceWhen(user.getId());

		// findAllById quietly skips ids with no row, which is what we want: an
		// event deleted out from under a bookmark should vanish, not 500.
		return eventRepository.findAllById(linkedIds).stream()
				.map(event -> new MyEventDTO(
						eventMapper.apply(event),
						going.contains(event.getId()),
						saved.contains(event.getId()),
						ifHadBefore(event.getTimeChangedAt(), since.get(event.getId())),
						ifHadBefore(event.getPlaceChangedAt(), since.get(event.getId())),
						reminders.contains(event.getId()),
						ifHadBefore(event.getRegistrationOpensChangedAt(), since.get(event.getId()))))
				.sorted(Comparator.comparing((MyEventDTO dto) -> dto.event().dateTime(),
						Comparator.nullsLast(Comparator.<Instant>naturalOrder())))
				.toList();
	}

	/** A change is news only to somebody who had the event before it. */
	private static Instant ifHadBefore(Instant changedAt, Instant since) {
		return changedAt != null && (since == null || !since.isAfter(changedAt)) ? changedAt : null;
	}

	// Adding to a Set makes these idempotent: saving twice is a no-op rather
	// than a primary-key violation, so a double-tapped heart cannot 500.

	@Transactional
	public void saveEvent(String email, Long eventId) {
		requireEventExists(eventId);
		requireUser(email).addSavedEvent(eventId);
	}

	/** Lets go of the event, so the registration reminder goes too. */
	@Transactional
	public void unsaveEvent(String email, Long eventId) {
		User user = requireUser(email);
		user.removeSavedEvent(eventId);
		user.removeRegistrationReminder(eventId);
	}

	/** Asks to be told when registration opens. It saves the event too, so My events has it. */
	@Transactional
	public void remindOfRegistration(String email, Long eventId) {
		Event event = eventRepository.findById(eventId).orElseThrow(() -> noEvent(eventId));
		User user = requireUser(email);
		if (!event.registration().opensAfter(Instant.now())) {
			throw new RequestValidationException("Registration has already opened.");
		}
		user.addSavedEvent(eventId);
		user.addRegistrationReminder(eventId);
	}

	@Transactional
	public void cancelRegistrationReminder(String email, Long eventId) {
		requireUser(email).removeRegistrationReminder(eventId);
	}

	/**
	 * Says the person is going. Refused once the event is over, or when its spots
	 * are taken.
	 *
	 * <p>An event that signs people up elsewhere is never full here: the ticket is
	 * what gets someone in, and this only records that they have one.
	 *
	 * <p>Closed registration refuses nobody: the event page then asks who already
	 * registered, and only they know.
	 */
	@Transactional
	public void rsvp(String email, Long eventId) {
		eventRepository.lock(eventId).orElseThrow(() -> noEvent(eventId));
		Event event = eventRepository.findById(eventId).orElseThrow(() -> noEvent(eventId));
		User user = requireUser(email);
		if (user.getGoingEventIds().contains(eventId)) return;
		if (!event.getEndTime().isAfter(Instant.now())) {
			throw new RequestValidationException("This event is over.");
		}
		// The club's own page decides when it is open.
		if (event.getTicketUrl() == null) event.registration().requireOpened(Instant.now());
		if (isFull(event)) {
			throw new RequestValidationException("This event is full.");
		}
		user.addGoingEvent(eventId);
	}

	/** Whether every spot is taken, as counted now. */
	@Transactional(readOnly = true)
	public boolean isFull(Event event) {
		return event.getTicketUrl() == null && event.getCapacity() != null && event.getCapacity() > 0
				&& eventRepository.countGoing(event.getId()) >= event.getCapacity();
	}

	@Transactional
	public void cancelRsvp(String email, Long eventId) {
		requireUser(email).removeGoingEvent(eventId);
	}

	private User requireUser(String email) {
		return userRepository.findByEmail(email)
				.orElseThrow(() -> new ResourceNotFoundException(
						"User with email [%s] not found".formatted(email)));
	}

	private void requireEventExists(Long eventId) {
		if (!eventRepository.existsById(eventId)) {
			throw noEvent(eventId);
		}
	}

	private static ResourceNotFoundException noEvent(Long eventId) {
		return new ResourceNotFoundException("Event with id [%s] not found".formatted(eventId));
	}
}
