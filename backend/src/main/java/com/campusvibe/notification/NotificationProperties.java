package com.campusvibe.notification;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;
import java.time.ZoneId;
import java.util.List;

/**
 * {@code campusvibe.notifications.*} in application.yml.
 *
 * @param enabled        whether anything is sent at all
 * @param onlyTo         when not empty, the only addresses that are sent anything
 * @param mailingAddress the postal address in the footer; the digest needs one
 * @param digestFrom     another sender for the digest, or blank for the usual one
 * @param zone           whose clock 17:00 is on; also the zone events are shown in
 * @param pause          the wait after each email, which keeps bulk mail well
 *                       under the 14 a second SES allows, so a sign-in code
 *                       always gets through
 */
@ConfigurationProperties(prefix = "campusvibe.notifications")
public record NotificationProperties(
        @DefaultValue("false") boolean enabled,
        @DefaultValue List<String> onlyTo,
        @DefaultValue("") String mailingAddress,
        @DefaultValue("") String digestFrom,
        @DefaultValue("America/Toronto") ZoneId zone,
        @DefaultValue("200ms") Duration pause
) {
    boolean allows(String address) {
        List<String> named = onlyTo.stream().map(String::trim).filter(a -> !a.isEmpty()).toList();
        return named.isEmpty() || named.stream().anyMatch(address::equalsIgnoreCase);
    }

    boolean hasMailingAddress() {
        return !mailingAddress.isBlank();
    }
}
