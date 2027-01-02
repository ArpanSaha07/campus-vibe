package com.campusvibe.event;

import com.campusvibe.club.Club;
import com.campusvibe.club.ClubRepository;
import com.campusvibe.clubadmin.AuditEntityType;
import com.campusvibe.clubadmin.ClubAuditAction;
import com.campusvibe.clubadmin.ClubAuditService;
import com.campusvibe.exception.DuplicateResourceException;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.search.SearchIndexService;
import com.campusvibe.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class EventService {
    /** The longest an event may run (Arpan, 2026-09-15); V35 checks the same. */
    public static final Duration MAX_EVENT_LENGTH = Duration.ofDays(14);

    /** The most dates one event may have: a year of weeks, and a few. */
    static final int MAX_DATES = 60;

    /** As many as the homepage shows: {@code MOSAIC_SIZE} in the frontend. */
    private static final int MAX_PROMOTED_EVENTS = 5;

    /** Where every event takes place, so where a weekday and a clock time are read. */
    private static final ZoneId ZONE = ZoneId.of("America/Toronto");

    private final EventRepository eventRepository;
    private final ClubRepository clubRepository;
    private final EventMapper eventMapper;
    private final SearchIndexService searchIndexService;
    private final ClubAuditService clubAuditService;
    private final EventSlugGenerator slugGenerator;
    private final EventSlugRepository slugRepository;

    public EventService(EventRepository eventRepository,
                        ClubRepository clubRepository,
                        EventMapper eventMapper,
                        SearchIndexService searchIndexService,
                        ClubAuditService clubAuditService,
                        EventSlugGenerator slugGenerator,
                        EventSlugRepository slugRepository) {
        this.eventRepository = eventRepository;
        this.clubRepository = clubRepository;
        this.eventMapper = eventMapper;
        this.searchIndexService = searchIndexService;
        this.clubAuditService = clubAuditService;
        this.slugGenerator = slugGenerator;
        this.slugRepository = slugRepository;
    }

    @Transactional(readOnly = true)
    public List<EventDTO> list() {
        return eventRepository.findAll().stream().map(eventMapper).toList();
    }

    /** Events that have not ended, running or still to come, soonest start first. */
    @Transactional(readOnly = true)
    public List<EventDTO> listUpcoming() {
        return eventRepository.findByEndTimeAfterOrderByDateTimeAsc(Instant.now())
                .stream().map(eventMapper).toList();
    }

    /**
     * Events run by one club.
     *
     * An organizer id that matches nothing returns an empty list rather than
     * 404: this is a filter over a collection that does exist, and a club with
     * no events yet is an ordinary state that must answer the same way.
     */
    @Transactional(readOnly = true)
    public List<EventDTO> listByOrganizer(String organizerId) {
        return eventRepository.findByOrganizerId(organizerId).stream().map(eventMapper).toList();
    }

    @Transactional(readOnly = true)
    public EventDTO get(Long id) {
        return eventMapper.apply(findEvent(id));
    }

    @Transactional(readOnly = true)
    public EventDTO getBySlug(String slug) {
        return eventMapper.apply(eventRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found")));
    }

    /** The dates of a repeating event that are not over, soonest first. */
    @Transactional(readOnly = true)
    public List<EventDTO> listSeries(UUID seriesId) {
        return eventRepository.findBySeriesIdAndEndTimeAfterOrderByDateTimeAsc(seriesId, Instant.now())
                .stream().map(eventMapper).toList();
    }

    /**
     * Puts up an event on every date it repeats, and answers with the first.
     *
     * <p>Each date is an event of its own, so it has its own page and its own
     * people, and can be moved or deleted without the others.
     */
    @Transactional
    public EventDTO createRepeating(Event event, String organizerId, User actor, EventDatesRequest dates) {
        if (dates.repeats() == null) return create(event, organizerId, actor);
        requireValidTimes(event.getDateTime(), event.getEndTime());
        List<Span> others = otherDates(event, dates);
        if (!others.getFirst().start().isAfter(event.getDateTime())) {
            throw new RequestValidationException("The other dates must come after the first one");
        }
        event.setSeriesId(UUID.randomUUID());
        event.setRepeats(dates.repeats());
        EventDTO first = create(event, organizerId, actor);
        for (Span date : others) putUpOn(event, date, dates.registrationPerDate());
        return first;
    }

    /**
     * Puts an event that is up on more dates, with the photos it has.
     *
     * <p>Only adds. A date that is up has people on it, so it goes only when
     * somebody deletes it. One that already repeats takes CUSTOM alone: another
     * pattern over the first would double its dates.
     */
    @Transactional
    public EventDTO addDates(Long id, EventDatesRequest dates, User actor) {
        Event event = findEvent(id);
        if (dates.repeats() == null) {
            throw new RequestValidationException("Say which dates to add");
        }
        List<Event> series = event.getSeriesId() == null ? List.of(event)
                : eventRepository.findBySeriesId(event.getSeriesId());
        if (event.getSeriesId() != null && dates.repeats() != Repeat.CUSTOM) {
            throw new RequestValidationException("This event already repeats. Pick the dates to add");
        }
        List<Span> others = otherDates(event, dates);
        List<Instant> starts = others.stream().map(Span::start).toList();
        if (series.stream().anyMatch(date -> starts.contains(date.getDateTime()))) {
            throw new RequestValidationException("The event is already up on one of those dates");
        }
        if (series.size() + others.size() > MAX_DATES) throw tooManyDates();

        UUID seriesId = event.getSeriesId() == null ? UUID.randomUUID() : event.getSeriesId();
        eventRepository.putInSeries(series.stream().map(Event::getId).toList(), seriesId, dates.repeats().name());
        // For the copies and the answer: the update above does not touch the loaded event.
        event.setSeriesId(seriesId);
        event.setRepeats(dates.repeats());
        for (Span date : others) putUpOn(event, date, dates.registrationPerDate());
        record(event, actor, ClubAuditAction.EVENT_CREATED);
        return eventMapper.apply(event);
    }

    private record Span(Instant start, Instant end) {}

    private void putUpOn(Event event, Span date, Boolean registrationPerDate) {
        Event next = event.onAnotherDay(date.start(), date.end());
        next.setRegistration(windowFor(event.registration(), event.getDateTime(), date.start(), registrationPerDate));
        next.registration().requireOpensBefore(next.getEndTime());
        next.setSlug(allocateSlug(next.getTitle()));
        searchIndexService.indexEvent(eventRepository.saveAndFlush(next));
    }

    /** An event's registration dates as another of its dates has them. */
    private static RegistrationWindow windowFor(RegistrationWindow window, Instant start, Instant otherStart,
                                                Boolean perDate) {
        if (!Boolean.TRUE.equals(perDate)) return window;
        return window.plusDays(ChronoUnit.DAYS.between(
                start.atZone(ZONE).toLocalDate(), otherStart.atZone(ZONE).toLocalDate()));
    }

    /** When the event is on each of its other dates, soonest first. At least one. */
    private static List<Span> otherDates(Event event, EventDatesRequest dates) {
        ZonedDateTime first = event.getDateTime().atZone(ZONE);
        LocalDate day = first.toLocalDate();
        List<EventDate> others = dates.repeats() == Repeat.CUSTOM
                ? customDates(dates.customDates(), day)
                : patternDates(dates, day);
        // The clock time stays when daylight saving starts or ends in between.
        Duration length = Duration.between(event.getDateTime(), event.getEndTime());
        List<Span> spans = others.stream()
                .map(date -> span(date, first.toLocalTime(), length))
                .sorted(Comparator.comparing(Span::start)).toList();
        Set<Instant> starts = new HashSet<>(Set.of(event.getDateTime()));
        if (!spans.stream().allMatch(span -> starts.add(span.start()))) {
            throw new RequestValidationException("The same date is there twice");
        }
        return spans;
    }

    private static Span span(EventDate date, LocalTime usualStart, Duration usualLength) {
        LocalTime from = date.startTime() == null ? usualStart : date.startTime();
        Instant start = date.day().atTime(from).atZone(ZONE).toInstant();
        if (date.endTime() == null) return new Span(start, start.plus(usualLength));
        LocalDate lastDay = date.endTime().isAfter(from) ? date.day() : date.day().plusDays(1);
        return new Span(start, lastDay.atTime(date.endTime()).atZone(ZONE).toInstant());
    }

    private static List<EventDate> customDates(List<EventDate> dates, LocalDate first) {
        if (dates == null || dates.isEmpty()) {
            throw new RequestValidationException("Pick at least one more date");
        }
        if (dates.size() >= MAX_DATES) throw tooManyDates();
        for (EventDate date : dates) {
            if (date == null || date.day() == null) {
                throw new RequestValidationException("Each date needs a day");
            }
            if (date.day().isAfter(first.plusYears(1)) || date.day().isBefore(first.minusYears(1))) {
                throw new RequestValidationException("The dates of an event must be within a year");
            }
        }
        return dates;
    }

    private static List<EventDate> patternDates(EventDatesRequest dates, LocalDate first) {
        LocalDate until = dates.repeatUntil();
        if (until == null) {
            throw new RequestValidationException("Say when the event stops repeating");
        }
        if (until.isAfter(first.plusYears(1))) {
            throw new RequestValidationException("An event can repeat for up to a year");
        }
        List<LocalDate> days = dates.repeats().datesFrom(first, until);
        if (days.size() < 2) {
            throw new RequestValidationException("The last date is too early for the event to repeat");
        }
        return days.stream().skip(1).map(date -> new EventDate(date, null, null)).toList();
    }

    private static RequestValidationException tooManyDates() {
        return new RequestValidationException("An event can have up to %d dates".formatted(MAX_DATES));
    }

    /** @param actor who puts it up, or null for the Instagram import */
    @Transactional
    public EventDTO create(Event event, String organizerId, User actor) {
        requireTitle(event.getTitle());
        requireValidTimes(event.getDateTime(), event.getEndTime());
        event.registration().requireValid(event.getEndTime());
        Club club = clubRepository.findById(organizerId)
                .orElseThrow(() -> new ResourceNotFoundException("Club with id [%s] not found".formatted(organizerId)));
        event.setOrganizer(club);
        event.setSlug(allocateSlug(event.getTitle()));
        Event saved = eventRepository.save(event);
        searchIndexService.indexEvent(saved);
        record(saved, actor, actor == null ? ClubAuditAction.EVENT_IMPORTED : ClubAuditAction.EVENT_CREATED);
        return eventMapper.apply(saved);
    }

    private String allocateSlug(String title) {
        for (int attempt = 0; attempt < 10; attempt++) {
            String slug = slugGenerator.generate(title);
            if (slugRepository.reserve(slug)) return slug;
        }
        throw new IllegalStateException("Could not allocate a unique event slug");
    }

    /**
     * Replaces an event's editable fields and tags, then re-indexes it.
     *
     * <p>Full replacement: a null description, location, price, capacity or
     * place detail clears it. Title, start and end cannot be cleared -- all are NOT NULL, and
     * letting the constraint refuse them would surface as a 500.
     *
     * <p>The tag sets are cleared and refilled, never reassigned: swapping the
     * PersistentSet out makes Hibernate delete and reinsert every row.
     *
     * @param following also changes the later dates of a repeating event, each
     *                  moved by as many days and to the same time as this one.
     *                  A date with a start or a length of its own keeps it
     */
    @Transactional
    public EventDTO update(Long id, EventUpdateRequest request,
                           Set<String> topics, Set<String> formats, boolean following, User actor) {
        requireTitle(request.title());
        requireValidTimes(request.dateTime(), request.endTime());
        request.registration().requireValid(request.endTime());
        EventExtras extras = request.extras();
        Event event = findEvent(id);
        ZonedDateTime oldStart = event.getDateTime().atZone(ZONE);
        Duration oldLength = Duration.between(event.getDateTime(), event.getEndTime());
        ZonedDateTime newStart = request.dateTime().atZone(ZONE);
        long days = ChronoUnit.DAYS.between(oldStart.toLocalDate(), newStart.toLocalDate());
        Duration length = Duration.between(request.dateTime(), request.endTime());

        Instant now = Instant.now();
        Event saved = null;
        for (Event date : fromHereOn(event, following)) {
            ZonedDateTime was = date.getDateTime().atZone(ZONE);
            Duration lasted = Duration.between(date.getDateTime(), date.getEndTime());
            boolean ownStart = !was.toLocalTime().equals(oldStart.toLocalTime());
            boolean ownLength = ownStart || !lasted.equals(oldLength);
            Instant start = date == event ? request.dateTime()
                    : was.toLocalDate().plusDays(days)
                            .atTime(ownStart ? was.toLocalTime() : newStart.toLocalTime()).atZone(ZONE).toInstant();
            if (date == event) {
                date.changeRegistration(request.registration(), now);
            } else if (request.registrationPerDate() != null) {
                date.changeRegistration(windowFor(
                        request.registration(), request.dateTime(), start, request.registrationPerDate()), now);
                date.registration().requireOpensBefore(start.plus(lasted));
            }
            Event changed = applyUpdate(date, request, extras, topics, formats, start, start.plus(ownLength ? lasted : length), now);
            if (date == event) saved = changed;
        }
        record(saved, actor, ClubAuditAction.EVENT_UPDATED);
        return eventMapper.apply(saved);
    }

    /** This event and, when asked and when it repeats, its later dates. */
    private List<Event> fromHereOn(Event event, boolean following) {
        if (!following || event.getSeriesId() == null) return List.of(event);
        return eventRepository.findBySeriesIdAndDateTimeGreaterThanEqualOrderByDateTimeAsc(
                event.getSeriesId(), event.getDateTime());
    }

    private Event applyUpdate(Event event, EventUpdateRequest request, EventExtras extras,
                              Set<String> topics, Set<String> formats, Instant start, Instant end, Instant now) {
        noteMove(event, request, extras, start, end, now);
        event.setTitle(request.title().trim());
        event.setDescription(request.description());
        event.setDateTime(start);
        event.setEndTime(end);
        event.setLocation(request.location());
        event.setPrice(request.price());
        event.setCapacity(request.capacity());
        extras.applyTo(event);
        event.getTopicSlugs().clear();
        event.getTopicSlugs().addAll(topics);
        event.getFormatSlugs().clear();
        event.getFormatSlugs().addAll(formats);
        // Flushed before indexing: indexEvent writes the embedding through
        // JdbcTemplate, which cannot see unflushed work (BUG-034). The embedded
        // text carries the title and tags, so it must describe the event as saved.
        Event saved = eventRepository.saveAndFlush(event);
        searchIndexService.indexEvent(saved);
        return saved;
    }

    /**
     * Stamps an event whose start or place is about to change, for
     * {@code NotificationJobs} to tell the people who had it. Only the start and
     * not the end: a talk that runs longer needs nobody to change their plans.
     */
    private static void noteMove(Event event, EventUpdateRequest request, EventExtras extras,
                                 Instant start, Instant end, Instant now) {
        if (!end.isAfter(now)) return;
        // To the minute, which is all the form can hold.
        if (!event.getDateTime().truncatedTo(ChronoUnit.MINUTES)
                .equals(start.truncatedTo(ChronoUnit.MINUTES))) {
            event.setTimeChangedAt(now);
        }
        if (!samePlace(event.getLocation(), request.location())
                || !samePlace(event.getRoom(), extras.room())
                || !samePlace(event.getAddress(), extras.address())) {
            event.setPlaceChangedAt(now);
        }
    }

    private static boolean samePlace(String before, String after) {
        return (before == null ? "" : before.trim()).equalsIgnoreCase(after == null ? "" : after.trim());
    }

    @Transactional
    public void delete(Long id, boolean following, User actor) {
        Event event = findEvent(id);
        record(event, actor, ClubAuditAction.EVENT_DELETED);
        eventRepository.deleteAll(fromHereOn(event, following));
    }

    /**
     * Puts an event among those the homepage shows first, or takes it off. All
     * dates of a repeating event go together, and hold one place. A place is
     * free again once the event is over.
     */
    @Transactional
    public EventDTO setPromoted(Long id, boolean promoted) {
        eventRepository.lockPromoted();
        Event event = findEvent(id);
        if (promoted && !event.getPromoted()) {
            Instant now = Instant.now();
            boolean over = event.getSeriesId() == null ? !event.getEndTime().isAfter(now)
                    : eventRepository.findBySeriesIdAndEndTimeAfterOrderByDateTimeAsc(event.getSeriesId(), now).isEmpty();
            if (over) throw new RequestValidationException("This event is over");
            if (eventRepository.countPromoted(now) >= MAX_PROMOTED_EVENTS) {
                throw new DuplicateResourceException("The homepage already has %d chosen events. Take one off first."
                        .formatted(MAX_PROMOTED_EVENTS));
            }
        }
        eventRepository.setPromoted(id, event.getSeriesId(), promoted);
        return eventMapper.apply(findEvent(id));
    }

    /** One line in the club's activity log, in the transaction it describes. */
    private void record(Event event, User actor, ClubAuditAction action) {
        clubAuditService.record(event.getOrganizer().getId(), actor, action, AuditEntityType.EVENT,
                String.valueOf(event.getId()), ClubAuditService.metadata("title", event.getTitle()));
    }

    /**
     * Ten photos per event (Arpan, 2026-09-15). The controller checks before
     * storing anything; this re-checks inside the write, so two uploads racing
     * each other cannot both land.
     */
    public static final int MAX_EVENT_IMAGES = 10;

    /** Whether any event still shows this photo, so its object must stay. */
    @Transactional(readOnly = true)
    public boolean showsImage(String key) {
        return eventRepository.showsImage(key);
    }

    /** How many photos the event holds now, for the controller's pre-check. */
    @Transactional(readOnly = true)
    public int imageCount(Long id) {
        return findEvent(id).getImages().size();
    }

    @Transactional
    public void addImages(Long id, List<String> keys, boolean following) {
        for (Event event : fromHereOn(findEvent(id), following)) addImages(event, keys);
    }

    private static void addImages(Event event, List<String> keys) {
        if (event.getImages().size() + keys.size() > MAX_EVENT_IMAGES) {
            throw new RequestValidationException(
                    "An event can have up to %d photos".formatted(MAX_EVENT_IMAGES));
        }
        event.getImages().addAll(keys);
    }

    /**
     * Removes the photo at {@code index} from the row and returns its key, so
     * the caller deletes the object only after this commits (s3-media §19):
     * deleting inside the transaction would leave the row pointing at nothing
     * whenever the commit failed.
     */
    @Transactional
    public String removeImage(Long id, int index) {
        Event event = findEvent(id);
        List<String> images = event.getImages();
        requireImageAt(id, images, index);
        return images.remove(index);
    }

    /**
     * Makes the photo at {@code index} the banner by moving it to the front.
     *
     * <p>Every surface draws the first photo as the banner, so the order is the
     * choice (Arpan, 2026-09-15) and no column or DTO field is needed. Mutated in
     * place, never reassigned: a copied collection loses the write (BUG-044).
     */
    @Transactional
    public EventDTO makeBanner(Long id, int index) {
        Event event = findEvent(id);
        List<String> images = event.getImages();
        requireImageAt(id, images, index);
        if (index > 0) {
            images.add(0, images.remove(index));
        }
        return eventMapper.apply(eventRepository.saveAndFlush(event));
    }

    private static void requireImageAt(Long id, List<String> images, int index) {
        if (index < 0 || index >= images.size()) {
            throw new ResourceNotFoundException(
                    "Event [%d] has no image at position %d".formatted(id, index));
        }
    }

    private static void requireTitle(String title) {
        if (title == null || title.isBlank()) {
            throw new RequestValidationException("An event needs a title");
        }
    }

    /**
     * Start and end present, end after start, at most 14 days apart. Checked
     * here so each is a 400 with a sentence; V35's CHECK constraints would
     * otherwise refuse them as a 500.
     */
    private static void requireValidTimes(Instant start, Instant end) {
        if (start == null) {
            throw new RequestValidationException("An event needs a start date and time");
        }
        if (end == null) {
            throw new RequestValidationException("An event needs an end date and time");
        }
        if (!end.isAfter(start)) {
            throw new RequestValidationException("An event must end after it starts");
        }
        if (end.isAfter(start.plus(MAX_EVENT_LENGTH))) {
            throw new RequestValidationException("An event must end within 14 days of its start");
        }
    }

    private Event findEvent(Long id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event with id [%s] not found".formatted(id)));
    }
}
