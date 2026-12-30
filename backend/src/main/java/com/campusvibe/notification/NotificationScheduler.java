package com.campusvibe.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

import java.time.Instant;

/** Asks every 15 minutes what is due. Does nothing unless notifications are enabled. */
@Configuration
@EnableScheduling
@EnableConfigurationProperties(NotificationProperties.class)
public class NotificationScheduler {

    private static final Logger log = LoggerFactory.getLogger(NotificationScheduler.class);

    private final NotificationProperties properties;
    private final NotificationJobs jobs;

    public NotificationScheduler(NotificationProperties properties, NotificationJobs jobs) {
        this.properties = properties;
        this.jobs = jobs;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void sayWhatIsOn() {
        if (!properties.enabled()) {
            log.info("Email notifications: off (EMAIL_NOTIFICATIONS_ENABLED)");
            return;
        }
        log.info("Email notifications: on, {}",
                properties.onlyTo().isEmpty() ? "for everyone" : "for the listed addresses only");
        if (!properties.hasMailingAddress()) {
            log.warn("Email notifications: the weekly digest is NOT sent, "
                    + "because EMAIL_MAILING_ADDRESS is blank");
        }
    }

    @Scheduled(cron = "0 */15 * * * *")
    public void run() {
        if (properties.enabled()) jobs.run(Instant.now());
    }
}
