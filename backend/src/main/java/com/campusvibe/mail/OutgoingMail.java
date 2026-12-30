package com.campusvibe.mail;

import java.util.Map;

/**
 * A formatted message: HTML, with the same content as plain text for mail
 * clients that show no HTML.
 *
 * @param from    the sender, or null for the usual {@code campusvibe.mail.from}
 * @param headers extra headers, such as {@code List-Unsubscribe}
 */
public record OutgoingMail(
        String from,
        String to,
        String subject,
        String text,
        String html,
        Map<String, String> headers
) {
    public OutgoingMail {
        // Subjects carry event and club names. A line break in one would start
        // a new header.
        subject = subject.replaceAll("\\s+", " ").trim();
        headers = Map.copyOf(headers);
    }
}
