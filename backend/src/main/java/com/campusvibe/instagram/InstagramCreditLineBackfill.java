package com.campusvibe.instagram;

import com.campusvibe.common.Logs;
import com.campusvibe.event.EventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Takes the closing line naming the Instagram account off events published
 * before 2026-12-29, when the import stopped writing it (Arpan: do not print it).
 *
 * <p>Runs at every startup and changes nothing once no event has the line. An
 * event that fails is tried again at the next startup.
 */
@Component
public class InstagramCreditLineBackfill implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(InstagramCreditLineBackfill.class);

    private final EventRepository events;
    private final InstagramPublishService publishService;

    public InstagramCreditLineBackfill(EventRepository events, InstagramPublishService publishService) {
        this.events = events;
        this.publishService = publishService;
    }

    @Override
    public void run(ApplicationArguments args) {
        List<Long> ids = events.findIdsNamingAnInstagramAccount();
        if (ids.isEmpty()) return;
        int cleaned = 0;
        int failed = 0;
        for (Long id : ids) {
            try {
                if (publishService.removeCreditLine(id)) cleaned++;
            } catch (RuntimeException e) {
                failed++;
                log.warn("Could not remove the Instagram credit line from event {}: {}", id, Logs.safe(e.getMessage()));
            }
        }
        log.info("Instagram import: removed the credit line from {} events, {} left for next start", cleaned, failed);
    }
}
