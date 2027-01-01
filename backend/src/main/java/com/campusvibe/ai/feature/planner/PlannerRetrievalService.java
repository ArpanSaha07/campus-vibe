package com.campusvibe.ai.feature.planner;

import com.campusvibe.club.Club;
import com.campusvibe.club.ClubDTO;
import com.campusvibe.club.ClubMapper;
import com.campusvibe.club.ClubRepository;
import com.campusvibe.event.Event;
import com.campusvibe.event.EventDTO;
import com.campusvibe.event.EventMapper;
import com.campusvibe.event.EventRepository;
import com.campusvibe.search.QueryEmbeddingCache;
import com.campusvibe.search.SearchIndexService;
import com.campusvibe.search.SearchRepository;
import com.campusvibe.taxonomy.InterestCatalogueRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Chooses what the model is told for one message: at most 15 events that have
 * not ended and start within a year, at most 12 clubs, the student's own
 * events, clubs and studies, and a few facts the model could not work out.
 *
 * <p>Event sources, merged and then ranked by {@link PlannerRanker}:
 * <ul>
 *   <li>hybrid search on the prompt, and on the one before it when this one is
 *       a follow-up, one embedding through {@link QueryEmbeddingCache}; when no
 *       embedding can be had, keywords alone (Arpan, 2026-09-16)</li>
 *   <li>the events the person saved or is going to</li>
 *   <li>events from the clubs they follow, and from clubs the prompt names</li>
 *   <li>the items of the previous answer: after a clubs answer, those clubs'
 *       events; after an events answer, their organizers, so a follow-up chip
 *       has something to point at</li>
 *   <li>the soonest events, so a prompt about now has candidates</li>
 *   <li>the events tagged with a topic the prompt names</li>
 * </ul>
 *
 * <p>What the prompt names narrows the events ({@link PlannerIntent}): a day
 * keeps every source inside it, so a day with nothing on offers no events; a
 * topic keeps only events tagged with it or one of its children, whenever at
 * least one exists (spec 2026-11-26-planner-topic-and-date-retrieval). A day
 * that came from an earlier message is dropped when nothing fits it. A topic
 * puts the clubs about it first (spec 2026-12-31-planner-answers).
 *
 * <p>The model sees nothing else, and {@link PlannerAnswers} drops any pick
 * that is not one of these.
 */
@Service
public class PlannerRetrievalService {

    /** How many each source contributes before ranking. */
    private static final int POOL = 30;

    private final QueryEmbeddingCache queryEmbeddingCache;
    private final SearchRepository searchRepository;
    private final PlannerCandidateRepository candidateRepository;
    private final EventRepository eventRepository;
    private final ClubRepository clubRepository;
    private final EventMapper eventMapper;
    private final ClubMapper clubMapper;
    private final InterestCatalogueRepository interestRepository;

    public PlannerRetrievalService(QueryEmbeddingCache queryEmbeddingCache,
                                   SearchRepository searchRepository,
                                   PlannerCandidateRepository candidateRepository,
                                   EventRepository eventRepository,
                                   ClubRepository clubRepository,
                                   EventMapper eventMapper,
                                   ClubMapper clubMapper,
                                   InterestCatalogueRepository interestRepository) {
        this.queryEmbeddingCache = queryEmbeddingCache;
        this.searchRepository = searchRepository;
        this.candidateRepository = candidateRepository;
        this.eventRepository = eventRepository;
        this.clubRepository = clubRepository;
        this.eventMapper = eventMapper;
        this.clubMapper = clubMapper;
        this.interestRepository = interestRepository;
    }

    /** The student as the model sees them. */
    public record Student(Set<String> interests, PlannerCandidateRepository.Studies studies,
                          List<PlannerCandidateRepository.OwnEvent> ownEvents,
                          List<PlannerClubNames.Named> followedClubs) {}

    /**
     * What the model is offered, best first, with what it needs to describe them.
     *
     * @param facts lines about this message the model cannot work out itself: the
     *              time meant, how many events there are, a club with none
     */
    public record Candidates(List<EventDTO> events, List<ClubDTO> clubs, Student student, List<String> facts) {

        /** Without anything about the student but their interests, for tests that do not look at it. */
        public Candidates(List<EventDTO> events, List<ClubDTO> clubs, Set<String> interests) {
            this(events, clubs, new Student(interests, PlannerCandidateRepository.Studies.NONE, List.of(), List.of()),
                    List.of());
        }

        /** Offered, or the student's own and not over. */
        public boolean hasEvent(String id) {
            return events.stream().anyMatch(event -> String.valueOf(event.id()).equals(id))
                    || student.ownEvents().stream().anyMatch(own -> !own.ended() && String.valueOf(own.id()).equals(id));
        }

        /** Offered, or already followed. */
        public boolean hasClub(String id) {
            return clubs.stream().anyMatch(club -> club.id().equals(id))
                    || student.followedClubs().stream().anyMatch(club -> club.id().equals(id));
        }
    }

    /** The club category that is the same thing as a topic group. */
    private static final Map<String, String> CATEGORY_OF_TOPIC = Map.of(
            "tech", "tech",
            "sports-fitness", "athletic-and-recreational-sports",
            "arts-culture", "fine-art-dance-and-performance",
            "languages", "language-and-publications");

    /** This many clubs about the topic are enough to leave every other club out. */
    private static final int ENOUGH_TOPICAL_CLUBS = 4;

    /** What the student said before in this chat, newest first. */
    static List<String> earlierPrompts(List<PlannerMessageRepository.Row> history) {
        return history.stream()
                .filter(row -> PlannerMessageRepository.USER.equals(row.role()))
                .map(PlannerMessageRepository.Row::content).toList().reversed();
    }

    /** What the last answer of this chat showed. */
    static List<PlannerPickDTO> lastPicks(List<PlannerMessageRepository.Row> history) {
        return history.stream()
                .filter(row -> PlannerMessageRepository.ASSISTANT.equals(row.role()))
                .reduce((first, second) -> second).map(PlannerMessageRepository.Row::picks).orElse(List.of());
    }

    /** @param history the earlier messages of this chat, oldest first */
    @Transactional(readOnly = true)
    public Candidates retrieve(long userId, String prompt, List<PlannerMessageRepository.Row> history, Instant now) {
        List<String> earlierPrompts = earlierPrompts(history);
        List<PlannerPickDTO> previousPicks = lastPicks(history);

        List<PlannerIntent.Topic> catalogue = interestRepository.findAll().stream()
                .map(entry -> new PlannerIntent.Topic(entry.getSlug(), entry.getLabel(), entry.getParentSlug()))
                .toList();
        PlannerIntent intent = PlannerIntent.parse(prompt, earlierPrompts, catalogue, now);
        Set<String> followed = new HashSet<>(candidateRepository.followedClubIds(userId));
        Set<String> interests = new HashSet<>(candidateRepository.interestSlugs(userId));
        PlannerCandidateRepository.Studies studies = candidateRepository.studies(userId);
        String program = String.join(" ", studies.subjects())
                + (studies.faculty() == null ? "" : " " + studies.faculty().replaceFirst("(?i)^(\\w+ )?faculty of ", ""));

        // My interests, my program: the profile says what the prompt only points at.
        Set<String> topics = intent.topics();
        if (topics.isEmpty() && intent.byInterests()) {
            topics = interests;
        } else if (topics.isEmpty() && intent.byProgram()) {
            topics = PlannerIntent.topicsIn(PlannerIntent.normalise(program), catalogue);
        }

        String searchText = intent.byProgram() ? prompt + "\n" + program : prompt;
        if (intent.followUp() && !earlierPrompts.isEmpty()) {
            searchText += "\n" + earlierPrompts.get(0);
        }
        String keywords = PlannerIntent.keywordText(searchText);
        // Empty when the key is unset or the provider failed: search ranks by
        // keywords alone and the reply still runs.
        String vector = queryEmbeddingCache.embed(searchText).map(SearchIndexService::toVectorLiteral).orElse(null);

        // The items the last answer was about, and those another one must not repeat.
        Set<Long> previousEvents = eventIds(previousPicks);
        Set<String> previousClubs = clubIds(previousPicks);
        List<PlannerPickDTO> everyPick = history.stream().flatMap(row -> row.picks().stream()).toList();
        boolean othersWanted = intent.others() && !previousPicks.isEmpty();
        List<PlannerPickDTO> swapped = PlannerAsks.swapped(prompt, previousPicks.size()).stream()
                .mapToObj(previousPicks::get).toList();
        Set<Long> shownEvents = othersWanted ? eventIds(everyPick) : eventIds(swapped);
        Set<String> shownClubs = othersWanted ? clubIds(everyPick) : clubIds(swapped);

        List<PlannerClubNames.Named> clubNames = candidateRepository.clubNames();
        Set<String> namedClubs = PlannerClubNames.in(prompt, clubNames);
        boolean ofPrevious = intent.aboutPrevious() && !previousClubs.isEmpty();
        // Events of certain clubs only: the ones just recommended, or the ones followed.
        Set<String> onlyClubs = ofPrevious ? previousClubs : intent.aboutFollowed() ? followed : Set.of();
        boolean onlyTheirs = ofPrevious || intent.aboutFollowed();

        EventQuery query = new EventQuery(userId, vector, keywords, topics, previousEvents,
                union(previousClubs, namedClubs), onlyTheirs, onlyClubs, shownEvents, PlannerRanker.asksForLast(prompt));
        PlannerIntent.Window window = intent.window(now);
        EventPool pool = eventsIn(query, window);
        boolean topicMissed = !topics.isEmpty() && !pool.onTopic();
        if (intent.rangeInherited() && (pool.events().isEmpty() || topicMissed)) {
            // The earlier day was a guess at what this message means; nothing fits it.
            intent = intent.withoutRange();
            window = intent.window(now);
            pool = eventsIn(query, window);
            topicMissed = !topics.isEmpty() && !pool.onTopic();
        }
        // A club named with events of its own is asked about, so only its events count.
        Map<Long, Event> events = pool.events();
        if (!onlyTheirs && events.values().stream().anyMatch(event -> namedClubs.contains(event.getOrganizer().getId()))) {
            events.values().removeIf(event -> !namedClubs.contains(event.getOrganizer().getId()));
        }

        List<PlannerRanker.EventFacts> facts = events.values().stream()
                .map(PlannerRetrievalService::factsOf)
                .toList();
        List<PlannerRanker.EventFacts> rankedEvents = intent.everything()
                ? PlannerRanker.byStart(facts, PlannerRanker.asksForLast(prompt), PlannerLimits.MAX_CANDIDATE_EVENTS)
                : PlannerRanker.rankEvents(facts,
                        new PlannerRanker.EventSignals(pool.searchScores(), pool.savedOrGoing(), pool.context(),
                                pool.soonest(), followed, interests),
                        PlannerRanker.asksAboutNow(prompt), now, PlannerLimits.MAX_CANDIDATE_EVENTS);

        // Every event about the topic has been shown. Offered others, the real model called them more of the same.
        boolean allShown = topicMissed && othersWanted && !previousEvents.isEmpty();
        if (allShown) {
            rankedEvents = List.of();
        }

        // Their own events are the whole answer to a question about them, so nothing else is offered.
        PlannerAsks.Own own = PlannerAsks.own(prompt, earlierPrompts);
        List<PlannerCandidateRepository.OwnEvent> ownEvents = ownEvents(userId, own, intent, window, now).stream()
                .filter(event -> !shownEvents.contains(event.id())).toList();
        if (own != PlannerAsks.Own.NONE) {
            eventRepository.findAllById(ownEvents.stream().map(PlannerCandidateRepository.OwnEvent::id).toList())
                    .forEach(event -> events.put(event.getId(), event));
            rankedEvents = ownEvents.stream().filter(event -> !event.ended())
                    .limit(PlannerLimits.MAX_CANDIDATE_EVENTS).map(event -> factsOf(events.get(event.id()))).toList();
        }

        // After an events answer, the clubs that run those events.
        Set<String> contextClubs = new LinkedHashSet<>(union(previousClubs, namedClubs));
        previousEvents.stream().map(events::get).filter(Objects::nonNull)
                .forEach(event -> contextClubs.add(event.getOrganizer().getId()));
        List<String> organizers = rankedEvents.stream().map(PlannerRanker.EventFacts::organizerId).distinct().toList();
        List<Club> clubs = clubsFor(userId, topics, vector, keywords, contextClubs, namedClubs, shownClubs,
                organizers, followed, interests);

        List<Event> offered = rankedEvents.stream().map(event -> events.get(event.id())).toList();
        boolean acts = !PlannerAsks.tools(prompt, earlierPrompts).isEmpty();
        // The topic is this message's own, and the events about it are what it wants.
        boolean listsTopic = !acts && !topics.isEmpty() && !topicMissed && !onlyTheirs && swapped.isEmpty()
                && own == PlannerAsks.Own.NONE && !PlannerAsks.aboutClubs(prompt)
                && (earlierPrompts.isEmpty() || !intent.followUp() || intent.others());
        boolean listsAll = intent.everything() && !acts && !onlyTheirs && own == PlannerAsks.Own.NONE
                && !PlannerAsks.aboutClubs(prompt) && !PlannerRanker.asksForLast(prompt);
        boolean nothingToSwapIn = previousEvents.isEmpty()
                ? clubs.stream().allMatch(club -> previousClubs.contains(club.getId()))
                : offered.stream().allMatch(event -> previousEvents.contains(event.getId()));

        return new Candidates(
                rankedEvents.stream().map(event -> eventMapper.apply(events.get(event.id()))).toList(),
                clubs.stream().map(clubMapper).toList(),
                new Student(Set.copyOf(interests), studies, ownEvents,
                        clubNames.stream().filter(club -> followed.contains(club.id()))
                                .limit(PlannerLimits.MAX_FOLLOWED_CLUBS).toList()),
                Stream.of(
                        facts(intent, window, now, acts, topicMissed, allShown, !offered.isEmpty(), topics, onlyTheirs, onlyClubs, namedClubs, clubNames),
                        ownFacts(own, ownEvents, PlannerAsks.clashes(prompt)),
                        listsTopic || onlyTheirs && !acts ? topicFacts(prompt, offered, onlyTheirs) : List.<String>of(),
                        listsAll ? soonestFacts(offered) : List.<String>of(),
                        askFacts(prompt, acts, previousPicks.size(), intent, offered, swapped, namesFor(swapped), nothingToSwapIn))
                        .flatMap(List::stream).toList());
    }

    private static PlannerRanker.EventFacts factsOf(Event event) {
        return new PlannerRanker.EventFacts(event.getId(), event.getDateTime(), event.getEndTime(),
                event.getOrganizer().getId(), Set.copyOf(event.getTopicSlugs()));
    }

    /** All of them, or when the message is about them, only the ones it means. */
    private List<PlannerCandidateRepository.OwnEvent> ownEvents(long userId, PlannerAsks.Own own, PlannerIntent intent,
                                                                PlannerIntent.Window window, Instant now) {
        List<PlannerCandidateRepository.OwnEvent> upcoming =
                candidateRepository.ownUpcoming(userId, now, PlannerLimits.MAX_OWN_EVENTS);
        List<PlannerCandidateRepository.OwnEvent> past =
                candidateRepository.ownPast(userId, now, PlannerLimits.MAX_PAST_EVENTS);
        List<PlannerCandidateRepository.OwnEvent> then = upcoming.stream()
                .filter(event -> event.end().isAfter(window.from()) && event.start().isBefore(window.to())).toList();
        return switch (own) {
            case NONE -> Stream.concat(upcoming.stream(), past.stream()).toList();
            case ALL -> then;
            case GOING -> then.stream().filter(PlannerCandidateRepository.OwnEvent::going).toList();
            case SAVED -> then.stream().filter(PlannerCandidateRepository.OwnEvent::saved).toList();
            case NEXT -> then.stream().filter(PlannerCandidateRepository.OwnEvent::going).limit(1).toList();
            case PAST -> past.stream().filter(PlannerCandidateRepository.OwnEvent::going)
                    .filter(event -> intent.range() == null || event.end().isAfter(intent.range().from())
                            && event.start().isBefore(intent.range().to())).toList();
        };
    }

    private static List<String> ownFacts(PlannerAsks.Own own, List<PlannerCandidateRepository.OwnEvent> events,
                                         boolean clashes) {
        String which = switch (own) {
            case NONE -> null;
            case ALL -> "events they saved or are going to";
            case GOING -> "events they are going to";
            case SAVED -> "events they saved";
            case NEXT -> "next event they are going to";
            case PAST -> "events they went to, which are over";
        };
        if (which == null) {
            return List.of();
        }
        if (events.isEmpty()) {
            return List.of("The student asks about the " + which + ", for the time they named if any. There are none: "
                    + "say so, and set kind to none.");
        }
        String found = events.stream().map(event -> PlannerPromptBuilder.oneLine(event.title()) + " ("
                + PlannerPromptBuilder.when(event.start(), event.end()) + ")").collect(Collectors.joining("; "));
        return List.of("The student asks about the " + which + ". The complete answer is: " + found + ". "
                + (own == PlannerAsks.Own.PAST ? "Nothing else on the page names them, so write each title and its day in the intro. Set kind to none."
                        : "Answer from these alone and pick every one of them, up to " + PlannerLimits.MAX_PICKS + "."
                        + (clashes ? " " + overlaps(events) + " Say so in the intro." : "")));
    }

    private static String overlaps(List<PlannerCandidateRepository.OwnEvent> events) {
        List<String> pairs = new ArrayList<>();
        for (int i = 0; i < events.size(); i++) {
            for (PlannerCandidateRepository.OwnEvent other : events.subList(i + 1, events.size())) {
                PlannerCandidateRepository.OwnEvent event = events.get(i);
                if (event.start().isBefore(other.end()) && other.start().isBefore(event.end())) {
                    pairs.add(PlannerPromptBuilder.oneLine(event.title()) + " and " + PlannerPromptBuilder.oneLine(other.title()));
                }
            }
        }
        return pairs.isEmpty() ? "None of them overlap." : "These overlap: " + String.join("; ", pairs) + ".";
    }

    /**
     * Every event about the topic, when they all fit in one answer. Left to
     * choose, the real model skipped a hackathon two months away, and answered a
     * wish to practise French with a club alone.
     */
    private static List<String> topicFacts(String prompt, List<Event> offered, boolean onlyTheirs) {
        String text = PlannerIntent.normalise(prompt);
        boolean namesOne = offered.stream().anyMatch(event -> text.contains(PlannerIntent.normalise(event.getTitle())));
        if (offered.isEmpty() || offered.size() > PlannerLimits.MAX_PICKS || namesOne) {
            return List.of();
        }
        return List.of("The events " + (onlyTheirs ? "of those clubs" : "about the topic they named") + " are: " + offered.stream()
                .sorted(Comparator.comparing(Event::getDateTime))
                .map(event -> PlannerPromptBuilder.oneLine(event.getTitle())).collect(Collectors.joining("; "))
                + ". Set kind to event and pick all of them, those months away too, except any that miss a price, place or day they named.");
    }

    /**
     * The soonest events by name, when every event is asked for. Left to choose,
     * the real model answered the one word happening with a single event.
     */
    private static List<String> soonestFacts(List<Event> offered) {
        if (offered.isEmpty()) {
            return List.of();
        }
        return List.of("The soonest events are: " + offered.stream().limit(PlannerLimits.MAX_PICKS)
                .map(event -> PlannerPromptBuilder.oneLine(event.getTitle())).collect(Collectors.joining("; "))
                + ". Set kind to event and pick all of them. If one misses a price, place or day they named, "
                + "pick the next candidate that fits instead.");
    }

    /** What else the words ask for that the model gets wrong when left to notice it. */
    private static List<String> askFacts(String prompt, boolean acts, int lastPicks, PlannerIntent intent,
                                         List<Event> offered, List<PlannerPickDTO> swapped, Map<String, String> names,
                                         boolean nothingToSwapIn) {
        List<String> facts = new ArrayList<>();
        if (acts && PlannerAsks.unclearBoth(prompt, lastPicks)) {
            facts.add("You have done nothing yet, because your last answer showed " + lastPicks + " and the student said both. "
                    + "Set kind to none, and write this intro, in their language: I suggested " + lastPicks
                    + ", so which two do you mean? Tell me their names.");
        } else if (!acts) {
            facts.add("The student did not ask you to follow, RSVP, save or add anything to a calendar, and you have not. "
                    + "Never say that you did.");
        }
        if (intent.everything() && PlannerRanker.asksForLast(prompt) && !offered.isEmpty()) {
            Event last = offered.get(0);
            facts.add("The last event on the calendar is " + PlannerPromptBuilder.oneLine(last.getTitle()) + ", "
                    + PlannerPromptBuilder.when(last.getDateTime(), last.getEndTime()) + ". Pick only that one.");
        }
        if (!swapped.isEmpty()) {
            facts.add("The student wants " + swapped.stream()
                    .map(pick -> PlannerPromptBuilder.oneLine(names.getOrDefault(pick.kind() + ":" + pick.id(), "that one")))
                    .collect(Collectors.joining(", ")) + " replaced. Pick your other earlier recommendations again" + (nothingToSwapIn
                            ? ". Nothing else fits in its place, so write this intro, in their language: "
                            + "There is nothing else to swap in, so here are the others."
                            : ", and one new one from the candidates in its place."));
        }
        if (PlannerAsks.whoIsGoing(prompt)) {
            facts.add("You cannot see who else is going to an event. Say so in the intro.");
        }
        if (PlannerAsks.inFrench(prompt)) {
            facts.add("The student wrote in French. Write the intro and every reason in French.");
        }
        return facts;
    }

    /** What the event sources need to know, the same for each window tried. */
    private record EventQuery(long userId, String vector, String keywords, Set<String> topics, Set<Long> previousEvents,
                              Set<String> contextClubs, boolean onlyTheirs, Set<String> onlyClubs,
                              Set<Long> shown, boolean lastFirst) {}

    private record EventPool(Map<Long, Event> events, boolean onTopic, Map<Long, Double> searchScores,
                             Set<Long> savedOrGoing, Set<Long> context, List<Long> soonest) {}

    private EventPool eventsIn(EventQuery query, PlannerIntent.Window window) {
        Map<Long, Double> scores = searchRepository
                .plannerEventCandidates(query.vector(), query.keywords(), window.from(), window.to(), POOL).stream()
                .collect(Collectors.toMap(SearchRepository.Scored::id, SearchRepository.Scored::score, Math::max));
        Set<Long> context = new LinkedHashSet<>(query.previousEvents());
        context.addAll(candidateRepository.fromClubs(query.contextClubs(), window, POOL));
        Set<Long> savedOrGoing = new LinkedHashSet<>(candidateRepository.savedOrGoing(query.userId(), window));
        List<Long> soonest = candidateRepository.soonest(window, POOL);

        Set<Long> ids = new LinkedHashSet<>();
        if (query.onlyTheirs()) {
            ids.addAll(candidateRepository.fromClubs(query.onlyClubs(), window, POOL));
        } else {
            ids.addAll(scores.keySet());
            ids.addAll(savedOrGoing);
            ids.addAll(candidateRepository.fromFollowedClubs(query.userId(), window, POOL));
            ids.addAll(candidateRepository.withTopics(query.topics(), window, POOL));
            ids.addAll(context);
            ids.addAll(soonest);
            if (query.lastFirst()) {
                ids.addAll(candidateRepository.last(window, POOL));
            }
        }
        ids.removeAll(query.shown());

        // The previous answer's own events come in by id, so the window is
        // applied again here; every other source already applied it in SQL.
        Map<Long, Event> events = eventRepository.findAllById(ids).stream()
                .filter(event -> event.getEndTime().isAfter(window.from()) && event.getDateTime().isBefore(window.to()))
                .collect(Collectors.toMap(Event::getId, Function.identity(), (a, b) -> a, HashMap::new));
        // A named topic filters whenever one event has it; with none, it is moot.
        // Not for certain clubs' events: hackathon clubs, then their events, means all of them.
        boolean onTopic = events.values().stream().anyMatch(event -> about(event, query.topics()));
        if (onTopic && !query.onlyTheirs()) {
            events.values().removeIf(event -> !about(event, query.topics()));
        }
        return new EventPool(events, onTopic || query.onlyTheirs(), scores, savedOrGoing, context, soonest);
    }

    /**
     * The clubs offered: about the topic first, then what search found. With
     * neither, the ones that suit the student. A club already followed is told
     * separately, so it is offered only when this message is about it or its topic.
     */
    private List<Club> clubsFor(long userId, Set<String> topics, String vector, String keywords,
                                Set<String> context, Set<String> named, Set<String> shown, List<String> organizers,
                                Set<String> followed, Set<String> interests) {
        Map<String, Double> scores = searchRepository.plannerClubCandidates(vector, keywords, POOL).stream()
                .collect(Collectors.toMap(SearchRepository.Scored::id, SearchRepository.Scored::score, Math::max));
        Set<String> categories = topics.stream().map(CATEGORY_OF_TOPIC::get).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<String> topical = new LinkedHashSet<>(candidateRepository.clubsWithTopics(topics, categories));

        Set<String> ids = new LinkedHashSet<>(topical);
        if (topical.stream().filter(id -> !shown.contains(id)).count() < ENOUGH_TOPICAL_CLUBS) {
            ids.addAll(scores.keySet());
        }
        if (topics.isEmpty()) {
            ids.addAll(organizers);
        }
        ids.addAll(context);
        ids.removeIf(id -> followed.contains(id) && !context.contains(id) && !topical.contains(id));
        ids.removeIf(id -> shown.contains(id) && !named.contains(id));
        if (topics.isEmpty() && ids.size() < PlannerLimits.MAX_CANDIDATE_CLUBS) {
            candidateRepository.clubsFor(userId, POOL + followed.size() + shown.size()).stream()
                    .filter(id -> !followed.contains(id) && !shown.contains(id) && !ids.contains(id))
                    .limit((long) PlannerLimits.MAX_CANDIDATE_CLUBS - ids.size())
                    .forEach(ids::add);
        }

        Map<String, Club> clubs = clubRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Club::getId, Function.identity()));
        return PlannerRanker.rankClubs(
                        clubs.values().stream()
                                .map(club -> new PlannerRanker.ClubFacts(club.getId(), Set.copyOf(club.getInterestSlugs())))
                                .toList(),
                        scores, topical, context, organizers, followed, interests, PlannerLimits.MAX_CANDIDATE_CLUBS)
                .stream().map(club -> clubs.get(club.id())).toList();
    }

    /** What the model cannot work out from the lists, one line each. */
    private List<String> facts(PlannerIntent intent, PlannerIntent.Window window, Instant now, boolean acts, boolean topicMissed, boolean allShown, boolean events,
                               Set<String> topics, boolean onlyTheirs, Set<String> onlyClubs, Set<String> named,
                               List<PlannerClubNames.Named> clubNames) {
        List<String> facts = new ArrayList<>();
        int all = candidateRepository.count(new PlannerIntent.Window(now, now.plus(PlannerLimits.WINDOW)));
        facts.add("CampusVibe has " + plural(all, "upcoming event") + " and " + plural(clubNames.size(), "club")
                + " in all. The lists below may hold only some of them."
                + (intent.everything() && !acts && intent.range() == null ? " Say in the intro that there are " + plural(all, "upcoming event") + " in all." : "")
                + (intent.everyOfKind() ? " The student asked only for a certain kind of event, so never write that total: "
                        + "it counts events of every kind." : ""));
        if (intent.range() != null) {
            int then = window.isEmpty() ? 0 : candidateRepository.count(window);
            facts.add("The student means " + PlannerPromptBuilder.when(window.from(), window.to())
                    + (window.isEmpty() ? ", which is over." : ". " + plural(then, "event") + " on then.")
                    // Told only the number, the real model offered events of other days as if they were on then.
                    + (then == 0 && !acts ? " If they asked for events, say there are none then and set kind to none. "
                            + "Do not offer events of another day." : ""));
        }
        if (allShown) {
            facts.add("No event about it is left that you have not shown in this chat. Set kind to none, and write this "
                    + "intro, in their language: That was every one I could find. You can ask about another topic or day.");
        } else if (topicMissed) {
            facts.add("No event" + (intent.range() == null ? "" : " then") + " is tagged with what the student named ("
                    + topics.stream().sorted().limit(3).collect(Collectors.joining(", "))
                    + "). If they asked for events about it, say so before offering anything else.");
        }
        if (onlyTheirs) {
            facts.add(onlyClubs.isEmpty() ? "The student asks about clubs they follow, and follows none."
                    : events ? "The student asks about events of certain clubs. Only events of those clubs are listed."
                    : "The student asks about events of certain clubs, and none of them has one"
                            + (intent.range() == null ? "" : " then") + ". Set kind to none, and write this intro, in their "
                            + "language: None of those clubs has an upcoming event on CampusVibe"
                            + (intent.range() == null ? "." : " then."));
        }
        Set<String> asked = union(named, onlyClubs);
        if (!asked.isEmpty()) {
            Set<String> busy = eventRepository.findAllById(candidateRepository.fromClubs(asked, window, POOL)).stream()
                    .map(event -> event.getOrganizer().getId()).collect(Collectors.toSet());
            clubNames.stream().filter(club -> asked.contains(club.id()) && !busy.contains(club.id()))
                    .forEach(club -> facts.add(PlannerPromptBuilder.oneLine(club.name()) + " has no upcoming events"
                            + (intent.range() == null ? "." : " then.")
                            + (named.contains(club.id()) ? " If the student asked for its events, say only that and set kind to none." : "")));
        }
        return List.copyOf(facts);
    }

    private static String plural(long count, String noun) {
        return count + " " + noun + (count == 1 ? "" : "s");
    }

    private static Set<String> union(Set<String> first, Set<String> second) {
        Set<String> all = new LinkedHashSet<>(first);
        all.addAll(second);
        return all;
    }

    private static Set<Long> eventIds(Collection<PlannerPickDTO> picks) {
        Set<Long> ids = new LinkedHashSet<>();
        picks.stream().filter(pick -> PlannerPickDTO.EVENT.equals(pick.kind()))
                .forEach(pick -> parseEventId(pick.id()).ifPresent(ids::add));
        return ids;
    }

    private static Set<String> clubIds(Collection<PlannerPickDTO> picks) {
        return picks.stream().filter(pick -> PlannerPickDTO.CLUB.equals(pick.kind()))
                .map(PlannerPickDTO::id).collect(Collectors.toCollection(LinkedHashSet::new));
    }

    /**
     * Names for the items of earlier answers, keyed {@code kind:id}, so the
     * history sent to the model says what it recommended. Ended events keep
     * their names here: the history is about what was said, not what is on.
     */
    @Transactional(readOnly = true)
    public Map<String, String> namesFor(Collection<PlannerPickDTO> picks) {
        Set<Long> eventIds = eventIds(picks);
        Set<String> clubIds = clubIds(picks);
        Map<String, String> names = new HashMap<>();
        if (!eventIds.isEmpty()) {
            eventRepository.findAllById(eventIds)
                    .forEach(event -> names.put(PlannerPickDTO.EVENT + ":" + event.getId(), event.getTitle()));
        }
        if (!clubIds.isEmpty()) {
            clubRepository.findAllById(clubIds)
                    .forEach(club -> names.put(PlannerPickDTO.CLUB + ":" + club.getId(), club.getName()));
        }
        return names;
    }

    private static boolean about(Event event, Set<String> topics) {
        return event.getTopicSlugs().stream().anyMatch(topics::contains);
    }

    private static Optional<Long> parseEventId(String id) {
        try {
            return Optional.of(Long.parseLong(id));
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
    }
}
