package com.campusvibe.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;


/**
 * Application-level mail settings, distinct from Spring's {@code spring.mail.*}
 * transport settings.
 *
 * @param from             envelope sender for outgoing mail
 * @param appBaseUrl       the address links in emails point at. This is the
 *                         **frontend**, not the API, and cannot be derived from
 *                         the request.
 */
@ConfigurationProperties(prefix = "campusvibe.mail")
public record AppMailProperties(
        String from,
        String appBaseUrl
) {
    public AppMailProperties {
        if (from == null || from.isBlank()) from = "no-reply@campusvibe.local";
        if (appBaseUrl == null || appBaseUrl.isBlank()) appBaseUrl = "http://localhost:3000";
        // Trailing slash would produce '...//invitations' in links.
        while (appBaseUrl.endsWith("/")) appBaseUrl = appBaseUrl.substring(0, appBaseUrl.length() - 1);
    }
}
