package com.campusvibe.notification;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class NotificationPropertiesTest {

    private static NotificationProperties onlyTo(String... addresses) {
        return new NotificationProperties(true, List.of(addresses), "", "",
                ZoneId.of("America/Toronto"), Duration.ZERO);
    }

    @Test
    void aListKeepsEveryoneElseOut() {
        assertTrue(onlyTo(" Uma@campus.com").allows("uma@campus.com"));
        assertFalse(onlyTo("uma@campus.com").allows("ben@campus.com"));
    }

    @Test
    void noListMeansEveryone() {
        assertTrue(onlyTo().allows("ben@campus.com"));
        // What a property set to nothing binds to.
        assertTrue(onlyTo("").allows("ben@campus.com"));
    }
}
