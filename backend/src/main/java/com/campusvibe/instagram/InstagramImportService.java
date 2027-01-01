package com.campusvibe.instagram;

import com.campusvibe.common.Logs;
import com.campusvibe.event.Event;
import com.campusvibe.event.EventDraftService;
import com.campusvibe.event.EventRepository;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.s3.S3Service;
import com.campusvibe.taxonomy.EventFormatDTO;
import com.campusvibe.taxonomy.InterestDTO;
import com.campusvibe.taxonomy.TaxonomyService;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.stream.Collectors;

/**
 * The import pipeline: fetch stories for the top enabled accounts, store each
 * new frame, read it with Claude, turn the events in it into candidates,
 * match each to a club, de-duplicate them, and publish the ones that pass
 * {@link CandidateRules#publishBlockers}. The rest become drafts for a person.
 *
 * <p>One run at a time across every instance, through a lease row in
 * {@code instagram_import_lock}. A failure is contained to its batch of
 * accounts or its single story; the run carries on and reports PARTIAL.
 */
@Service
public class InstagramImportService {

    private static final Logger log = LoggerFactory.getLogger(InstagramImportService.class);
    private static final int MAX_ATTEMPTS = 3;
    /** A schedule post (a week of games, a day of workshops) lists many events. */
    private static final int MAX_EVENTS_PER_STORY = 12;

    private final InstagramProperties props;
    private final InstagramSourceRepository sources;
    private final InstagramStoryRepository stories;
    private final InstagramEventCandidateRepository candidates;
    private final InstagramImportRunRepository runs;
    private final StoryFetcherClient fetcher;
    private final StoryMediaDownloader downloader;
    private final StoryEventExtractor extractor;
    private final InstagramPublishService publishService;
    private final InstagramClubMatcher clubMatcher;
    private final EventDraftService draftService;
    private final EventRepository eventRepository;
    private final TaxonomyService taxonomyService;
    private final S3Service s3Service;
    private final MediaBucket mediaBucket;
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final InstagramImportSettingsService settings;

    private final ExecutorService manualRunner = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "instagram-import");
        t.setDaemon(true);
        return t;
    });
    /**
     * Club Import now runs. Separate from {@link #manualRunner} so a club's
     * run never queues behind a startup run over the whole watch list.
     */
    private final ExecutorService clubRunner = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "instagram-club-import");
        t.setDaemon(true);
        return t;
    });
    /** A club run older than this with no finish is a crashed one, not a running one. */
    private static final Duration CLUB_RUN_STALE_AFTER = Duration.ofMinutes(30);
    /** Candidate creation is serialized so two stories of one event cannot both slip past de-duplication. */
    private final Object candidateLock = new Object();

    public InstagramImportService(InstagramProperties props,
                                  InstagramSourceRepository sources,
                                  InstagramStoryRepository stories,
                                  InstagramEventCandidateRepository candidates,
                                  InstagramImportRunRepository runs,
                                  StoryFetcherClient fetcher,
                                  StoryMediaDownloader downloader,
                                  StoryEventExtractor extractor,
                                  InstagramPublishService publishService,
                                  InstagramClubMatcher clubMatcher,
                                  EventDraftService draftService,
                                  EventRepository eventRepository,
                                  TaxonomyService taxonomyService,
                                  S3Service s3Service,
                                  MediaBucket mediaBucket,
                                  JdbcTemplate jdbc,
                                  ObjectMapper mapper,
                                  InstagramImportSettingsService settings) {
        this.props = props;
        this.sources = sources;
        this.stories = stories;
        this.candidates = candidates;
        this.runs = runs;
        this.fetcher = fetcher;
        this.downloader = downloader;
        this.extractor = extractor;
        this.publishService = publishService;
        this.clubMatcher = clubMatcher;
        this.draftService = draftService;
        this.eventRepository = eventRepository;
        this.taxonomyService = taxonomyService;
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.settings = settings;
    }

    // ------------------------------------------------------------------ entry points

    /** Starts a run in the background (used at startup) and returns it at once. */
    public InstagramImportRun startBackgroundRun() {
        return startFullRun(InstagramImportRun.Trigger.SCHEDULED);
    }

    /**
     * A platform admin's Import now: the same run as the scheduled one, over
     * the same first N accounts, started at once. Null when a run holds the lease.
     */
    public InstagramImportRun startAdminRun() {
        return startFullRun(InstagramImportRun.Trigger.MANUAL);
    }

    /** The latest runs of every kind, newest first, for the admin dashboard. */
    public List<InstagramImportRun> recentRuns(int limit) {
        return runs.findAllByOrderByStartedAtDesc(Limit.of(limit));
    }

    private InstagramImportRun startFullRun(InstagramImportRun.Trigger trigger) {
        String token = UUID.randomUUID().toString();
        if (!tryAcquireLease(token)) {
            return null;
        }
        InstagramImportRun run = newRun(trigger);
        manualRunner.submit(() -> runWithLease(run, token, null));
        return run;
    }

    /**
     * Imports one club's account now, in the background, from the club
     * dashboard's Import now button. Fetches that one handle and nothing else.
     *
     * <p><strong>Not behind the run lease.</strong> The lease keeps two runs
     * over the whole watch list apart; a single account does not need it, and
     * holding it made a club wait out a scheduled run over every other account
     * (Arpan, 2026-11-26). Overlapping a scheduled run that fetches the same
     * handle is safe: a story is unique per (source, external id), and
     * candidate creation is serialized by {@code candidateLock}.
     *
     * <p><strong>The cooldown is the claim.</strong> One conditional UPDATE
     * stamps {@code last_fetch_at} only when the last fetch is older than
     * {@code cooldown}, so two clicks, or two instances, cannot both start a run.
     * A run that fails outright hands the cooldown back.
     *
     * <p>Posts are always fetched for this one account, but the run is not
     * marked {@code includedPosts}: that flag tells {@link #postsDue()} the
     * whole watched list had its posts read, and one account is not that.
     *
     * @return the started run, or null when the account was fetched within the cooldown
     */
    public InstagramImportRun startSourceRun(long sourceId, Duration cooldown) {
        Instant previousFetch = sources.findById(sourceId).map(InstagramSource::getLastFetchAt).orElse(null);
        int claimed = jdbc.update("""
                UPDATE instagram_sources SET last_fetch_at = now()
                WHERE id = ? AND (last_fetch_at IS NULL OR last_fetch_at < now() - (? * interval '1 second'))
                """, sourceId, cooldown.toSeconds());
        if (claimed != 1) {
            return null;
        }
        InstagramImportRun run = new InstagramImportRun();
        run.setTrigger(InstagramImportRun.Trigger.MANUAL);
        run.setSourceId(sourceId);
        InstagramImportRun saved = runs.save(run);
        clubRunner.submit(() -> runForSource(saved, sourceId, previousFetch));
        return saved;
    }

    /** True while this account's own Import now run is under way. Scheduled runs do not count. */
    public boolean isSourceRunning(long sourceId) {
        return runs.findFirstBySourceIdOrderByStartedAtDesc(sourceId)
                .filter(r -> r.getStatus() == InstagramImportRun.Status.RUNNING)
                .filter(r -> r.getStartedAt().isAfter(Instant.now().minus(CLUB_RUN_STALE_AFTER)))
                .isPresent();
    }

    /** The latest Import now run for this account, finished or not. */
    public Optional<InstagramImportRun> lastSourceRun(long sourceId) {
        return runs.findFirstBySourceIdOrderByStartedAtDesc(sourceId);
    }

    private void runForSource(InstagramImportRun run, long sourceId, Instant previousFetch) {
        try {
            execute(run, sourceId);
            if (run.getFailures() > 0 && run.getStoriesFetched() == 0 && run.getPostsFetched() == 0) {
                // One account, and every fetch of it failed: nothing was read.
                throw new IllegalStateException("Instagram did not answer for this account");
            }
        } catch (RuntimeException e) {
            log.error("Instagram import run {} for source {} failed", run.getId(), sourceId, e);
            run.setStatus(InstagramImportRun.Status.FAILED);
            run.setError(truncate(e.getMessage(), 1000));
            // Nothing was imported, so the club may try again at once.
            jdbc.update("UPDATE instagram_sources SET last_fetch_at = ? WHERE id = ?",
                    previousFetch == null ? null : java.sql.Timestamp.from(previousFetch), sourceId);
        } finally {
            run.setFinishedAt(Instant.now());
            runs.save(run);
        }
    }

    /** True when both the fetcher and Claude are configured, so a run can do anything. */
    public boolean isConfigured() {
        return fetcher.isConfigured() && extractor.isConfigured();
    }

    /** Runs synchronously on the scheduler thread; skips quietly if another run holds the lease. */
    public void runScheduled() {
        String token = UUID.randomUUID().toString();
        if (!tryAcquireLease(token)) {
            log.info("Instagram import skipped: another run holds the lease");
            return;
        }
        runWithLease(newRun(InstagramImportRun.Trigger.SCHEDULED), token, null);
    }

    public boolean isRunning() {
        Integer n = jdbc.queryForObject(
                "SELECT count(*) FROM instagram_import_lock WHERE id = 1 AND locked_until > now()", Integer.class);
        return n != null && n > 0;
    }

    // ------------------------------------------------------------------ the run

    private InstagramImportRun newRun(InstagramImportRun.Trigger trigger) {
        InstagramImportRun run = new InstagramImportRun();
        run.setTrigger(trigger);
        return runs.save(run);
    }

    /** @param onlySourceId one account to import, or null for the scheduled watch list */
    private void runWithLease(InstagramImportRun run, String token, Long onlySourceId) {
        try {
            execute(run, onlySourceId);
        } catch (RuntimeException e) {
            log.error("Instagram import run {} failed", run.getId(), e);
            run.setStatus(InstagramImportRun.Status.FAILED);
            run.setError(truncate(e.getMessage(), 1000));
        } finally {
            run.setFinishedAt(Instant.now());
            runs.save(run);
            releaseLease(token);
        }
    }

    private void execute(InstagramImportRun run, Long onlySourceId) {
        if (!fetcher.isConfigured()) {
            throw new IllegalStateException("No story fetcher is configured (INSTAGRAM_FETCHER_URL)");
        }
        // Nothing can be read without Claude, so fetching would only spend credit.
        if (!extractor.isConfigured()) {
            throw new IllegalStateException("ANTHROPIC_API_KEY is not set: nothing fetched, nothing published");
        }
        removeStaleDrafts();
        boolean single = onlySourceId != null;
        List<InstagramSource> watched = single
                ? sources.findWithClubById(onlySourceId).map(List::of).orElse(List.of())
                : scheduledSources();
        run.setAccountsRequested(watched.size());
        runs.save(run);
        Double usedBefore = fetcher.health().map(StoryFetcherClient.Health::usedUsd).orElse(null);

        Map<String, InstagramSource> byHandle = watched.stream()
                .collect(Collectors.toMap(InstagramSource::getHandle, s -> s, (a, b) -> a, LinkedHashMap::new));
        List<Work> work = new ArrayList<>();
        int failures = 0;

        List<String> handles = new ArrayList<>(byHandle.keySet());
        failures += fetchAll(handles, byHandle, run, work, false);
        if (single) {
            // Deliberately not setIncludedPosts: see startSourceRun.
            failures += fetchAll(handles, byHandle, run, work, true);
        } else if (postsDue()) {
            run.setIncludedPosts(true);
            failures += fetchAll(handles, byHandle, run, work, true);
        }
        run.setStoriesNew(work.size());

        // Earlier stories that were stored but not read (extraction was down, a timeout).
        // A single-account run leaves them to the scheduled run, which owns the backlog.
        List<InstagramStory> retryable = single ? List.of()
                : stories.findRetryable(MAX_ATTEMPTS, Instant.now().minus(Duration.ofHours(24)), Limit.of(500));
        for (InstagramStory s : retryable) {
            if (work.stream().noneMatch(w -> w.storyId().equals(s.getId()))) {
                work.add(new Work(s.getId(), s.getSource().getId(), null));
            }
        }
        runs.save(run);

        int candidatesCreated = 0;
        int published = 0;
        int drafted = 0;
        if (!work.isEmpty()) {
            ExecutorService pool = Executors.newFixedThreadPool(props.extraction().concurrency());
            try {
                List<Future<Outcome>> futures = new ArrayList<>();
                for (Work w : work) futures.add(pool.submit(() -> process(w)));
                for (Future<Outcome> f : futures) {
                    try {
                        Outcome o = f.get(10, TimeUnit.MINUTES);
                        candidatesCreated += o.candidates();
                        published += o.published();
                        drafted += o.drafted();
                        if (o.failed()) failures++;
                    } catch (Exception e) {
                        failures++;
                        log.warn("A story failed to process: {}", Logs.safe(e.getMessage()));
                    }
                }
            } finally {
                pool.shutdownNow();
            }
        }

        run.setCandidatesCreated(candidatesCreated);
        run.setAutoPublished(published);
        run.setDrafted(drafted);
        run.setFailures(failures);
        Double usedAfter = fetcher.health().map(StoryFetcherClient.Health::usedUsd).orElse(null);
        if (usedBefore != null && usedAfter != null) {
            run.setFetchCostUsd(Math.max(0, usedAfter - usedBefore));
        }
        run.setStatus(failures > 0 ? InstagramImportRun.Status.PARTIAL : InstagramImportRun.Status.SUCCEEDED);
        log.info("Instagram import run {}: {} accounts, {} stories + {} posts ({} new), {} events found, {} published, {} drafted, {} failures",
                run.getId(), run.getAccountsRequested(), run.getStoriesFetched(), run.getPostsFetched(),
                run.getStoriesNew(), candidatesCreated, published, drafted, failures);
    }

    /**
     * Fetches stories (or posts) for every handle in batches, stores what is new
     * and queues it. Returns how many batches failed.
     */
    private int fetchAll(List<String> handles, Map<String, InstagramSource> byHandle, InstagramImportRun run,
                         List<Work> work, boolean posts) {
        int failures = 0;
        Instant oldestPost = Instant.now().minus(props.posts().maxAge());
        for (int i = 0; i < handles.size(); i += fetcher.batchSize()) {
            List<String> batch = handles.subList(i, Math.min(i + fetcher.batchSize(), handles.size()));
            Instant now = Instant.now();
            StoryFetcherClient.FetchResult result;
            try {
                result = posts ? fetcher.fetchPosts(batch, props.posts().limit()) : fetcher.fetch(batch);
            } catch (RuntimeException e) {
                failures++;
                log.warn("{} fetch failed for {} accounts: {}", posts ? "Post" : "Story", batch.size(),
                        Logs.safe(e.getMessage()));
                for (String h : batch) {
                    InstagramSource s = byHandle.get(h);
                    s.setLastFetchAt(now);
                    s.setLastError(truncate(e.getMessage(), 500));
                }
                sources.saveAll(batch.stream().map(byHandle::get).toList());
                continue;
            }
            if (!posts) {
                for (String h : batch) {
                    InstagramSource s = byHandle.get(h);
                    String status = result.statusByHandle().getOrDefault(h, "no_stories");
                    s.setLastFetchAt(now);
                    s.setLastStatus(status);
                    if (status.equals("ok") || status.equals("no_stories") || status.equals("no_active_stories")) {
                        s.setLastSuccessAt(now);
                        s.setLastError(null);
                    }
                }
                run.setStoriesFetched(run.getStoriesFetched() + result.stories().size());
            } else {
                run.setPostsFetched(run.getPostsFetched() + result.stories().size());
            }
            for (StoryFetcherClient.FetchedStory fs : result.stories()) {
                InstagramSource source = byHandle.get(fs.handle());
                if (source == null || stories.existsBySourceIdAndExternalId(source.getId(), fs.externalId())) {
                    continue;
                }
                // An old post is a finished event or no event at all: not worth reading.
                if (posts && fs.postedAt() != null && fs.postedAt().isBefore(oldestPost)) {
                    continue;
                }
                if (source.getDisplayName() == null && fs.creatorFullName() != null) {
                    source.setDisplayName(truncate(fs.creatorFullName(), 120));
                }
                InstagramStory saved = saveNewStory(source, fs);
                if (saved != null) {
                    source.setStoriesSeen(source.getStoriesSeen() + 1);
                    work.add(new Work(saved.getId(), source.getId(), fs));
                }
            }
            sources.saveAll(batch.stream().map(byHandle::get).toList());
        }
        return failures;
    }

    /**
     * The first N accounts of the ranked list (N set by a platform admin),
     * skipping any whose club turned auto-import off, plus every account a club
     * turned it on for, which N never drops (Arpan, 2026-11-26: clubs override N).
     */
    private List<InstagramSource> scheduledSources() {
        Map<Long, InstagramSource> byId = new LinkedHashMap<>();
        for (InstagramSource s : sources.findRanked(Limit.of(settings.accountCount()))) {
            byId.put(s.getId(), s);
        }
        for (InstagramSource s : sources.findByEnabledTrueAndClubOptedInTrue()) {
            byId.putIfAbsent(s.getId(), s);
        }
        return new ArrayList<>(byId.values());
    }

    /** Posts do not expire, so they are fetched once per {@code posts.min-interval}. */
    private boolean postsDue() {
        if (!props.posts().enabled()) return false;
        return runs.findFirstByIncludedPostsTrueAndStatusNotOrderByStartedAtDesc(InstagramImportRun.Status.FAILED)
                .map(r -> r.getStartedAt().isBefore(Instant.now().minus(props.posts().minInterval())))
                .orElse(true);
    }

    private InstagramStory saveNewStory(InstagramSource source, StoryFetcherClient.FetchedStory fs) {
        InstagramStory story = new InstagramStory();
        story.setSource(source);
        story.setExternalId(fs.externalId());
        story.setKind(fs.kind());
        story.setMediaType(fs.mediaType());
        story.setCaption(truncate(fs.caption(), 8000));
        story.setPostedAt(fs.postedAt());
        story.setExpiresAt(fs.expiresAt());
        story.setPermalink(truncate(fs.permalink(), 500));
        story.setLinkUrl(CandidateRules.cleanUrl(fs.linkUrl()));
        story.setFeedPostUrl(fs.feedPostUrl());
        story.setMentions(fs.mentions() == null ? new ArrayList<>()
                : fs.mentions().stream().map(m -> m.toLowerCase(Locale.ROOT)).distinct().limit(30)
                        .collect(Collectors.toCollection(ArrayList::new)));
        try {
            return stories.save(story);
        } catch (DataIntegrityViolationException e) {
            return null; // another instance stored it first
        }
    }

    // ------------------------------------------------------------------ one story

    record Work(Long storyId, Long sourceId, StoryFetcherClient.FetchedStory fetched) {}

    record Outcome(int candidates, int published, int drafted, boolean failed) {}

    Outcome process(Work w) {
        InstagramStory story = stories.findById(w.storyId()).orElseThrow();
        InstagramSource source = sources.findWithClubById(w.sourceId()).orElseThrow();
        story.setStatus(InstagramStory.Status.PROCESSING);
        story.setAttemptCount(story.getAttemptCount() + 1);
        stories.save(story);
        try {
            byte[] image = loadImage(story, source, w.fetched());
            if (!extractor.isConfigured()) {
                story.setStatus(InstagramStory.Status.PENDING);
                story.setAttemptCount(story.getAttemptCount() - 1);
                story.setLastError("Not read yet: no ANTHROPIC_API_KEY configured");
                stories.save(story);
                return new Outcome(0, 0, 0, false);
            }
            List<byte[]> frames = extraImages(w.fetched());

            StoryExtraction extraction = extractor.extract(context(story, source, w.fetched()), image, frames);
            story.setOcrText(truncate(extraction.ocrText(), 5000));
            story.setClassification(extraction.classification() == null ? null : extraction.classification().name());
            story.setExtraction(toJson(extraction));
            story.setStatus(InstagramStory.Status.PROCESSED);
            story.setLastError(null);
            stories.save(story);

            synchronized (candidateLock) {
                return createCandidates(story, source, extraction);
            }
        } catch (Exception e) {
            log.warn("Story {} of @{} failed: {}", story.getExternalId(), source.getHandle(), Logs.safe(e.getMessage()));
            story.setStatus(InstagramStory.Status.FAILED);
            story.setLastError(truncate(e.getClass().getSimpleName() + ": " + e.getMessage(), 500));
            stories.save(story);
            return new Outcome(0, 0, 0, true);
        }
    }

    private byte[] loadImage(InstagramStory story, InstagramSource source,
                             StoryFetcherClient.FetchedStory fetched) throws java.io.IOException {
        if (story.getImageKey() != null) {
            return s3Service.getObject(mediaBucket.name(), story.getImageKey());
        }
        if (fetched == null || fetched.imageUrl() == null) {
            throw new java.io.IOException("Story has no image");
        }
        byte[] image = downloader.downloadImage(fetched.imageUrl());
        String key = MediaKeys.instagramStory(source.getHandle(), story.getExternalId(), image);
        s3Service.putObject(mediaBucket.name(), key, image);
        story.setImageKey(key);
        stories.save(story);
        return image;
    }

    /**
     * What Claude sees beside the main image: frames of a video, or the other
     * slides of a carousel post. A slide that fails to download is skipped.
     */
    private List<byte[]> extraImages(StoryFetcherClient.FetchedStory f) {
        if (f == null) return List.of();
        if (f.mediaType() == InstagramStory.MediaType.VIDEO) {
            return downloader.videoFrames(f.videoUrl());
        }
        List<byte[]> slides = new ArrayList<>();
        for (String url : f.extraImageUrls()) {
            try {
                slides.add(downloader.downloadImage(url));
            } catch (java.io.IOException e) {
                log.info("Skipped a carousel slide of @{}: {}", f.handle(), Logs.safe(e.getMessage()));
            }
        }
        return slides;
    }

    private StoryEventExtractor.StoryContext context(InstagramStory story, InstagramSource source,
                                                     StoryFetcherClient.FetchedStory f) {
        return new StoryEventExtractor.StoryContext(
                story.getKind(),
                source.getHandle(),
                source.getDisplayName(),
                story.getPostedAt(),
                story.getLinkUrl(),
                f == null ? null : f.locationName(),
                f != null && f.caption() != null ? f.caption() : story.getCaption(),
                f == null ? List.of() : f.countdowns(),
                f != null ? f.mentions() : story.getMentions(),
                story.getMediaType() == InstagramStory.MediaType.VIDEO);
    }

    private Outcome createCandidates(InstagramStory story, InstagramSource source, StoryExtraction extraction) {
        StoryExtraction.Classification cls = extraction.classification();
        if (cls == null || cls == StoryExtraction.Classification.PAST_EVENT
                || cls == StoryExtraction.Classification.NOT_EVENT
                || extraction.events() == null || extraction.events().isEmpty()) {
            return new Outcome(0, 0, 0, false);
        }
        Set<String> knownTopics = taxonomyService.listInterests().stream().map(InterestDTO::slug).collect(Collectors.toSet());
        Set<String> knownFormats = taxonomyService.listEventFormats().stream().map(EventFormatDTO::slug).collect(Collectors.toSet());
        Instant now = Instant.now();
        int created = 0;
        int published = 0;
        int draftsMade = 0;

        for (StoryExtraction.ExtractedEvent e : extraction.events().stream().limit(MAX_EVENTS_PER_STORY).toList()) {
            InstagramEventCandidate c = new InstagramEventCandidate();
            c.setStory(story);
            c.setSource(source);
            c.setTitle(CandidateRules.clean(e.title(), 200));
            c.setDescription(CandidateRules.clean(e.description(), 2000));
            c.setSummary(CandidateRules.clean(e.summary(), 300));
            c.setGoodToKnow(CandidateRules.cleanNotes(e.goodToKnow()));
            c.setAudience(CandidateRules.clean(e.audience(), 200));
            c.setCollaborators(capped(e.collaborators()));
            CandidateRules.Times t = CandidateRules.resolveTimes(e.startDate(), e.startTime(), e.endDate(), e.endTime(),
                    props.zoneId(), props.defaultDuration());
            if (t.end() != null && !t.end().isAfter(now)) {
                continue; // already over: a reminder or recap read late
            }
            c.setDateTime(t.start());
            c.setStartTimeKnown(t.startTimeKnown());
            c.setEndTime(t.end());
            c.setEndTimeEstimated(t.endEstimated());
            c.setLocation(CandidateRules.cleanPlace(e.location()));
            c.setPrice(CandidateRules.clean(e.price(), 100));
            c.setCapacity(CandidateRules.parseCapacity(e.capacity()));
            String url = CandidateRules.cleanUrl(e.registrationUrl());
            c.setRegistrationUrl(url != null ? url : story.getLinkUrl());
            c.setHostedBy(CandidateRules.clean(e.hostedBy(), 200));
            c.setRepost(e.repost());
            c.setHostHandle(CandidateRules.verifiedHostHandle(e.hostHandle(), e.hostedBy(), source.getHandle(),
                    story.getMentions(), extraction.ocrText(), story.getCaption()));
            c.setHostChecked(true);
            c.setTopics(filter(e.topics(), knownTopics));
            c.setFormats(filter(e.formats(), knownFormats));
            c.setClassification(cls.name());
            c.setConfidence(Math.max(0, Math.min(1, e.confidence())));
            c.setUncertainFields(capped(e.uncertainFields()));
            c.setWarnings(capped(e.warnings()));
            c.setMissingFields(CandidateRules.missingFields(c));
            InstagramClubMatcher.Match match = clubMatcher.match(source.getId(), new InstagramClubMatcher.Evidence(
                    c.getHostHandle(), c.getHostedBy(), e.repost(),
                    CandidateRules.verifiedHandles(c.getCollaborators(), source.getHandle(), story.getMentions(),
                            extraction.ocrText(), story.getCaption()),
                    story.getMentions()));
            c.setClubId(match.clubId());
            List<String> reasons = CandidateRules.publishBlockers(c,
                    props.autoPublish().enabled(), props.autoPublish().minConfidence(), now);
            if (match.doubt() != null) reasons.addFirst(match.doubt());

            InstagramEventCandidate drafted = markDuplicate(c);
            // A clear post about an event that is waiting as a draft takes its place.
            boolean replaces = drafted != null && reasons.isEmpty() && draftService.isUntouchedImport(drafted.getDraftId());
            if (replaces) {
                c.setStatus(InstagramEventCandidate.Status.PENDING_REVIEW);
                c.setDuplicateOfCandidateId(null);
            }
            c = candidates.save(c);
            created++;

            if (c.getStatus() == InstagramEventCandidate.Status.DUPLICATE && c.getDuplicateOfEventId() != null) {
                try {
                    publishService.enrich(c.getDuplicateOfEventId(), c.getId());
                } catch (RuntimeException ex) {
                    log.info("Could not enrich event {} from candidate {}: {}", c.getDuplicateOfEventId(), c.getId(),
                            Logs.safe(ex.getMessage()));
                }
            }

            if (c.getStatus() != InstagramEventCandidate.Status.PENDING_REVIEW) continue;
            if (reasons.isEmpty()) {
                try {
                    if (replaces) deleteObjects(publishService.publishInsteadOfDraft(c.getId(), drafted.getId()));
                    else publishService.publish(c.getId());
                    published++;
                    continue;
                } catch (RuntimeException ex) {
                    log.warn("Could not publish candidate {}: {}", c.getId(), Logs.safe(ex.getMessage()));
                    if (replaces) continue; // The draft is still there.
                    reasons = List.of("It could not be published by itself. Check every field");
                }
            }
            try {
                publishService.draft(c.getId(), reasons);
                draftsMade++;
            } catch (RuntimeException ex) {
                log.warn("Could not draft candidate {}: {}", c.getId(), Logs.safe(ex.getMessage()));
            }
        }
        return new Outcome(created, published, draftsMade, false);
    }

    /** Imported drafts that nobody finished in time go by themselves, so the list stays worth reading. */
    private void removeStaleDrafts() {
        for (Long id : draftService.staleImports()) {
            try {
                deleteObjects(draftService.delete(id, null));
            } catch (RuntimeException e) {
                log.warn("Could not remove the old imported draft {}: {}", id, Logs.safe(e.getMessage()));
            }
        }
    }

    private void deleteObjects(List<String> keys) {
        for (String key : keys) {
            try {
                s3Service.deleteObject(mediaBucket.name(), key);
            } catch (RuntimeException e) {
                log.warn("Could not delete photo {}; the object is orphaned", Logs.safe(key));
            }
        }
    }

    /**
     * Marks a candidate whose event is here already.
     *
     * @return the earlier candidate when that event is still a draft, otherwise null
     */
    private InstagramEventCandidate markDuplicate(InstagramEventCandidate c) {
        InstagramEventCandidate undated = sameWithoutADate(c);
        if (undated != null) return markDuplicateOf(c, undated);
        if (c.getDateTime() == null) return null;
        boolean dayOnly = !Boolean.TRUE.equals(c.getStartTimeKnown());
        Instant from = c.getDateTime().minus(Duration.ofHours(24));
        Instant to = c.getDateTime().plus(Duration.ofHours(24));
        for (Event ev : eventRepository.findByDateTimeBetween(from, to)) {
            if (sameEvent(c, ev.getOrganizer().getId(), ev.getTitle(), ev.getDateTime(), ev.getLocation(), dayOnly)) {
                c.setStatus(InstagramEventCandidate.Status.DUPLICATE);
                c.setDuplicateOfEventId(ev.getId());
                return null;
            }
        }
        String reshared = c.getStory().getFeedPostUrl();
        for (InstagramEventCandidate other : candidates.findLiveBetween(from, to)) {
            String otherPost = other.getStory().getFeedPostUrl() != null
                    ? other.getStory().getFeedPostUrl() : other.getStory().getPermalink();
            // Two reshares of one post are one event only if they also agree on the time and
            // roughly the name: one post can list a whole week of events.
            boolean samePost = reshared != null && reshared.equals(otherPost)
                    && !other.getStory().getId().equals(c.getStory().getId())
                    && Math.abs(Duration.between(c.getDateTime(), other.getDateTime()).toMinutes()) <= 30
                    && CandidateRules.titleSimilarity(c.getTitle(), other.getTitle()) >= 0.34;
            if (samePost || sameEvent(c, other.getClubId(), other.getTitle(), other.getDateTime(), other.getLocation(),
                    dayOnly || !Boolean.TRUE.equals(other.getStartTimeKnown()))) {
                return markDuplicateOf(c, other);
            }
        }
        return null;
    }

    private static boolean sameEvent(InstagramEventCandidate c, String clubId, String title, Instant start,
                                     String location, boolean dayOnly) {
        if (c.getClubId() != null && clubId != null && !clubId.equals(c.getClubId())) {
            return !dayOnly && CandidateRules.sameJointEvent(
                    c.getTitle(), c.getDateTime(), c.getLocation(), title, start, location);
        }
        return CandidateRules.sameEvent(c.getTitle(), c.getDateTime(), title, start, dayOnly)
                || (CandidateRules.sameSlot(c.getDateTime(), c.getLocation(), start, location)
                // Whose it is being unknown, two different things can be on in one building.
                && (clubId != null && clubId.equals(c.getClubId())
                        || CandidateRules.titleSimilarity(c.getTitle(), title) > 0));
    }

    /** The same account's post about the same event, when either of the two gives no date. */
    private InstagramEventCandidate sameWithoutADate(InstagramEventCandidate c) {
        Instant now = Instant.now();
        return candidates.findLiveOfSource(c.getSource().getId(), now, now.minus(Duration.ofDays(30))).stream()
                .filter(other -> c.getDateTime() == null || other.getDateTime() == null)
                .filter(other -> !other.getStory().getId().equals(c.getStory().getId()))
                .filter(other -> CandidateRules.titleSimilarity(c.getTitle(), other.getTitle()) >= 0.8)
                .findFirst().orElse(null);
    }

    private static InstagramEventCandidate markDuplicateOf(InstagramEventCandidate c, InstagramEventCandidate other) {
        c.setStatus(InstagramEventCandidate.Status.DUPLICATE);
        c.setDuplicateOfCandidateId(other.getId());
        c.setDuplicateOfEventId(other.getEventId());
        return other.getStatus() == InstagramEventCandidate.Status.DRAFTED && other.getDraftId() != null ? other : null;
    }

    private static List<String> filter(List<String> slugs, Set<String> known) {
        if (slugs == null) return new ArrayList<>();
        return slugs.stream().filter(known::contains).distinct().limit(8).collect(Collectors.toCollection(ArrayList::new));
    }

    private static List<String> capped(List<String> values) {
        if (values == null) return new ArrayList<>();
        return values.stream().filter(v -> v != null && !v.isBlank())
                .map(v -> truncate(v.strip(), 200)).limit(10)
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private String toJson(StoryExtraction extraction) {
        try {
            return mapper.writeValueAsString(extraction);
        } catch (JacksonException e) {
            return null;
        }
    }

    // ------------------------------------------------------------------ lease

    boolean tryAcquireLease(String token) {
        int rows = jdbc.update("""
                INSERT INTO instagram_import_lock (id, holder, locked_until)
                VALUES (1, ?, now() + (? * interval '1 second'))
                ON CONFLICT (id) DO UPDATE
                    SET holder = EXCLUDED.holder, locked_until = EXCLUDED.locked_until
                    WHERE instagram_import_lock.locked_until < now()
                """, token, props.lockLease().toSeconds());
        return rows == 1;
    }

    void releaseLease(String token) {
        jdbc.update("UPDATE instagram_import_lock SET locked_until = now() WHERE id = 1 AND holder = ?", token);
    }

    private static String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }

    @PreDestroy
    void shutdown() {
        manualRunner.shutdownNow();
    }
}
