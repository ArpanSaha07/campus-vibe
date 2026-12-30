package com.campusvibe.notification;

import com.campusvibe.mail.AppMailProperties;
import com.campusvibe.mail.OutgoingMail;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The one look every formatted email has, as HTML and as plain text.
 *
 * <p>Tables and inline styles, because that is all mail clients agree on. The
 * colours are the site's, from {@code globals.css}. There are no images: many
 * clients block them, and the email has to read well without.
 */
@Component
public class EmailTemplate {

    private static final String FONT = "font-family:Outfit,'Helvetica Neue',Helvetica,Arial,sans-serif;";

    private final AppMailProperties mail;
    private final NotificationProperties notifications;
    private final UnsubscribeTokens tokens;
    private final DateTimeFormatter when;

    public EmailTemplate(AppMailProperties mail, NotificationProperties notifications,
                         UnsubscribeTokens tokens) {
        this.mail = mail;
        this.notifications = notifications;
        this.tokens = tokens;
        // Locale named: the machine's would otherwise pick the language (BUG-001).
        this.when = DateTimeFormatter.ofPattern("EEEE, MMMM d 'at' h:mm a", Locale.US)
                .withZone(notifications.zone());
    }

    record Button(String label, String path) {}

    /**
     * @param events may be empty
     * @param button may be null
     */
    record Content(String subject, String heading, String intro, List<EventLine> events, Button button) {}

    String formatted(Instant start) {
        return when.format(start);
    }

    /** An email somebody can switch off: it says why it came and how to stop it. */
    OutgoingMail notification(String to, long userId, EmailKind kind, String reason, Content content) {
        String token = tokens.issue(userId, kind);
        Map<String, String> headers = new LinkedHashMap<>();
        // Answered by the rewrite in next.config.ts, so no second base URL is
        // needed here. Mail apps POST to it without showing a page.
        headers.put("List-Unsubscribe", "<" + url("/email/unsubscribe?token=" + token) + ">");
        headers.put("List-Unsubscribe-Post", "List-Unsubscribe=One-Click");

        String from = kind == EmailKind.WEEKLY_DIGEST && !notifications.digestFrom().isBlank()
                ? notifications.digestFrom() : null;
        String unsubscribe = url("/unsubscribe?token=" + token);
        String settings = url("/profile/edit/notifications");

        String footerHtml = """
                <p style="margin:0 0 10px">%s</p>
                <p style="margin:0">%s &nbsp;&middot;&nbsp; %s</p>%s"""
                .formatted(escape(reason),
                        footerLink(unsubscribe, "Turn off " + kind.label()),
                        footerLink(settings, "All email settings"),
                        notifications.hasMailingAddress()
                                ? "<p style=\"margin:10px 0 0\">CampusVibe, "
                                        + escape(notifications.mailingAddress()) + "</p>"
                                : "");
        String footerText = "%s%nTurn off %s: %s%nAll email settings: %s%s".formatted(
                reason, kind.label(), unsubscribe, settings,
                notifications.hasMailingAddress()
                        ? "%nCampusVibe, %s".formatted(notifications.mailingAddress()) : "");
        return build(from, to, content, footerHtml, footerText, headers);
    }

    /** An answer to something the person asked for, which has no switch. */
    public OutgoingMail answer(String to, String subject, String heading, String body,
                               String buttonLabel, String buttonPath) {
        String reason = "You get this email because you asked for it on CampusVibe.";
        return build(null, to,
                new Content(subject, heading, body, List.of(), new Button(buttonLabel, buttonPath)),
                escape(reason), reason, Map.of());
    }

    private OutgoingMail build(String from, String to, Content content,
                               String footerHtml, String footerText, Map<String, String> headers) {
        StringBuilder rows = new StringBuilder();
        StringBuilder text = new StringBuilder(content.heading()).append("\n\n").append(content.intro()).append("\n");

        for (EventLine event : content.events()) {
            String link = url("/events/" + event.id());
            String details = event.clubName()
                    + (event.location() == null || event.location().isBlank() ? "" : " · " + event.location());
            rows.append("""
                    <tr><td style="padding:0 0 12px">
                    <a href="%s" style="display:block;background:#2a1757;border-radius:14px;padding:16px 18px;text-decoration:none">
                    <span style="display:block;color:#ffd84a;font-size:15px;font-weight:600">%s</span>
                    <span style="display:block;color:#ffffff;font-size:18px;font-weight:700;padding:4px 0">%s</span>
                    <span style="display:block;color:#d9ccfa;font-size:15px">%s</span>
                    </a></td></tr>
                    """.formatted(link, formatted(event.start()), escape(event.title()), escape(details)));
            text.append("\n%s\n%s\n%s\n%s\n".formatted(
                    event.title(), formatted(event.start()), details, link));
        }

        if (content.button() != null) {
            String link = url(content.button().path());
            rows.append("""
                    <tr><td style="padding:12px 0 0">
                    <a href="%s" style="display:inline-block;background:#ff4f9a;border-radius:10px;padding:14px 24px;color:#160a33;font-size:17px;font-weight:700;text-decoration:none">%s</a>
                    </td></tr>
                    """.formatted(link, escape(content.button().label())));
            text.append("\n%s: %s\n".formatted(content.button().label(), link));
        }

        String html = """
                <!doctype html>
                <html lang="en"><head><meta charset="utf-8">
                <meta name="viewport" content="width=device-width">
                <meta name="color-scheme" content="dark"><title>%s</title></head>
                <body style="margin:0;padding:0;background:#160a33;%s">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="background:#160a33"><tr><td align="center" style="padding:28px 16px;%s">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left">
                <tr><td style="padding:0 0 20px;color:#b392ff;font-size:20px;font-weight:800">CampusVibe</td></tr>
                <tr><td style="padding:0 0 10px;color:#ffffff;font-size:26px;line-height:1.2;font-weight:800">%s</td></tr>
                <tr><td style="padding:0 0 22px;color:#d9ccfa;font-size:17px;line-height:1.5">%s</td></tr>
                %s
                <tr><td style="padding:30px 0 0;color:#c9b9f2;font-size:14px;line-height:1.5">%s</td></tr>
                </table></td></tr></table></body></html>
                """.formatted(escape(content.subject()), FONT, FONT, escape(content.heading()),
                escape(content.intro()), rows, footerHtml);
        text.append("\n--\n").append(footerText).append("\n");
        return new OutgoingMail(from, to, content.subject(), text.toString(), html, headers);
    }

    private static String footerLink(String url, String label) {
        return "<a href=\"%s\" style=\"color:#c9b9f2\">%s</a>".formatted(url, escape(label));
    }

    private String url(String path) {
        return mail.appBaseUrl() + path;
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value, "UTF-8");
    }
}
