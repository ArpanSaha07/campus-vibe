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
 * <p>Light on purpose, unlike the site (Arpan, 2026-12-29): it sits in an inbox,
 * so it is dark text on white with one pink button. The pink and the midnight
 * text are the site's, from {@code globals.css}.
 *
 * <p>Tables and inline styles, because that is all mail clients agree on. The
 * logo and the pin are the only pictures: many clients block them, and the email
 * has to read well without. The date tile is text for the same reason.
 */
@Component
public class EmailTemplate {

    private static final String FONT =
            "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;";
    /** Of a logo 120 wide. */
    private static final int LOGO_HEIGHT = 28;
    private static final String INK = "#160a33";
    private static final String QUIET = "#675f7d";
    private static final String LINE = "#e9e5f1";
    private static final String TILE = "#f4f0fc";

    private final AppMailProperties mail;
    private final NotificationProperties notifications;
    private final UnsubscribeTokens tokens;
    private final DateTimeFormatter when;
    private final DateTimeFormatter day;
    private final DateTimeFormatter time;
    private final DateTimeFormatter month;
    private final DateTimeFormatter dayOfMonth;

    public EmailTemplate(AppMailProperties mail, NotificationProperties notifications,
                         UnsubscribeTokens tokens) {
        this.mail = mail;
        this.notifications = notifications;
        this.tokens = tokens;
        // Locale named: the machine's would otherwise pick the language (BUG-001).
        this.when = format("EEEE, MMMM d 'at' h:mm a");
        this.day = format("EEEE, MMMM d");
        this.time = format("h:mm a");
        this.month = format("MMM");
        this.dayOfMonth = format("d");
    }

    private DateTimeFormatter format(String pattern) {
        return DateTimeFormatter.ofPattern(pattern, Locale.US).withZone(notifications.zone());
    }

    record Button(String label, String path) {}

    /**
     * @param eyebrow the quiet line over the heading. Given for an email about
     *                one event, whose title is then the heading; otherwise null
     * @param intro   may be null when there is an eyebrow
     * @param events  may be empty
     */
    record Content(String subject, String eyebrow, String heading, String intro,
                   List<EventLine> events, Button button) {

        static Content about(EventLine event, String subject, String eyebrow) {
            return new Content(subject, eyebrow, event.title(), null, List.of(event),
                    new Button("See the event", "/events/" + event.slug()));
        }

        static Content list(String subject, String heading, String intro, List<EventLine> events) {
            return new Content(subject, null, heading, intro, events, new Button("See all events", "/events"));
        }
    }

    private String formatted(Instant start) {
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
                <p style="margin:0 0 6px">%s</p>
                <p style="margin:0">%s &nbsp;&middot;&nbsp; %s</p>%s"""
                .formatted(escape(reason),
                        footerLink(unsubscribe, "Turn off " + kind.label()),
                        footerLink(settings, "All email settings"),
                        notifications.hasMailingAddress()
                                ? "<p style=\"margin:6px 0 0\">CampusVibe, "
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
        return notice(to, subject, heading, body, buttonLabel, buttonPath,
                "You are getting this email because you asked for it on CampusVibe.");
    }

    /** Something that happened to what the person runs, which has no switch either. */
    public OutgoingMail notice(String to, String subject, String heading, String body,
                               String buttonLabel, String buttonPath, String reason) {
        return build(null, to,
                new Content(subject, null, heading, body, List.of(), new Button(buttonLabel, buttonPath)),
                escape(reason), reason, Map.of());
    }

    private OutgoingMail build(String from, String to, Content content,
                               String footerHtml, String footerText, Map<String, String> headers) {
        boolean oneEvent = content.eyebrow() != null;
        StringBuilder text = new StringBuilder();
        if (oneEvent) text.append(content.eyebrow()).append("\n");
        text.append(content.heading()).append("\n");
        if (content.intro() != null) text.append("\n").append(content.intro()).append("\n");

        StringBuilder rows = new StringBuilder();
        for (EventLine event : content.events()) {
            rows.append(oneEvent ? details(event) : listed(event));
            text.append("\n%s\n%s\n%s\n%s%s\n".formatted(
                    event.title(), formatted(event.start()), clubAndPlace(event),
                    event.note() == null ? "" : event.note() + "\n", url("/events/" + event.slug())));
        }
        String link = url(content.button().path());
        text.append("\n%s: %s\n".formatted(content.button().label(), link));
        text.append("\n--\n").append(footerText).append("\n");

        String heading = (oneEvent
                ? "<div style=\"color:%s;font-size:18px;font-weight:400;padding:0 0 2px\">%s</div>"
                        .formatted(QUIET, escape(content.eyebrow()))
                : "") + escape(content.heading());
        String intro = content.intro() == null ? "" : """
                <tr><td style="padding:18px 0 0;color:%s;font-size:16px;line-height:1.55">%s</td></tr>
                """.formatted(INK, escape(content.intro()));

        String html = """
                <!doctype html>
                <html lang="en"><head><meta charset="utf-8">
                <meta name="viewport" content="width=device-width">
                <meta name="color-scheme" content="light"><title>%s</title></head>
                <body style="margin:0;padding:0;%s">
                <div style="display:none;max-height:0;overflow:hidden">%s</div>
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 20px;%s">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:520px;text-align:left">
                <tr><td style="padding:0 0 22px"><img src="%s" width="120" height="%d" alt="CampusVibe" style="display:block;border:0;color:%s;font-size:18px;font-weight:700"></td></tr>
                <tr><td style="padding:0 0 18px;border-bottom:1px solid %s;color:%s;font-size:22px;line-height:1.3;font-weight:700">%s</td></tr>
                %s%s
                <tr><td style="padding:24px 0 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#ff4f9a" style="border-radius:8px">
                <a href="%s" style="display:inline-block;padding:12px 20px;color:%s;font-size:16px;font-weight:700;text-decoration:none">%s</a>
                </td></tr></table></td></tr>
                <tr><td style="padding:18px 0 0;border-top:1px solid %s;color:%s;font-size:13px;line-height:1.5">%s</td></tr>
                </table></td></tr></table></body></html>
                """.formatted(escape(content.subject()), FONT, escape(preview(content)), FONT,
                url("/email/logo.png"), LOGO_HEIGHT, INK, LINE, INK, heading, intro, rows,
                link, INK, escape(content.button().label()), LINE, QUIET, footerHtml);
        return new OutgoingMail(from, to, content.subject(), text.toString(), html, headers);
    }

    /** What an inbox shows after the subject. */
    private String preview(Content content) {
        if (content.intro() != null) return content.intro();
        EventLine event = content.events().getFirst();
        return formatted(event.start()) + ", " + clubAndPlace(event);
    }

    /** One of several events: the date, then the title and where it is. All of it is the link. */
    private String listed(EventLine event) {
        String link = url("/events/" + event.slug());
        return row(dateTile(event.start()), """
                <a href="%s" style="color:%s;font-size:17px;font-weight:700;text-decoration:none">%s</a>
                <div style="color:%s;font-size:15px;padding:3px 0 0">%s</div>
                <div style="color:%s;font-size:15px;padding:1px 0 0">%s</div>%s
                """.formatted(link, INK, escape(event.title()), QUIET, formatted(event.start()),
                QUIET, escape(clubAndPlace(event)),
                event.note() == null ? "" : "<div style=\"color:%s;font-size:15px;font-weight:700;padding:5px 0 0\">%s</div>"
                        .formatted(INK, escape(event.note()))), "18px 0", "border-bottom:1px solid " + LINE);
    }

    /** The only event in the email: its title is the heading, so this is when and where. */
    private String details(EventLine event) {
        String when = row(dateTile(event.start()), twoLines(day.format(event.start()), time.format(event.start())),
                "18px 0 0", "");
        boolean noPlace = event.location() == null || event.location().isBlank();
        String pin = """
                <div style="width:46px;height:46px;border:1px solid %s;border-radius:9px;text-align:center"><img src="%s" width="22" height="22" alt="" style="display:inline-block;border:0;margin:12px 0 0"></div>
                """.formatted(LINE, url("/email/pin.png"));
        return when + row(pin, noPlace
                ? twoLines(event.clubName(), "See the event for the place")
                : twoLines(event.location(), event.clubName()), "14px 0 0", "");
    }

    private static String twoLines(String first, String second) {
        return """
                <div style="color:%s;font-size:16px;font-weight:700">%s</div>
                <div style="color:%s;font-size:15px;padding:2px 0 0">%s</div>
                """.formatted(INK, escape(first), QUIET, escape(second));
    }

    private static String row(String tile, String body, String padding, String style) {
        return """
                <tr><td style="padding:%s;%s"><table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr>
                <td width="62" valign="top">%s</td><td valign="top" style="line-height:1.35">%s</td>
                </tr></table></td></tr>
                """.formatted(padding, style, tile, body);
    }

    private String dateTile(Instant start) {
        return """
                <div style="width:46px;border:1px solid %s;border-radius:9px;overflow:hidden;text-align:center">
                <div style="background:%s;color:%s;font-size:11px;font-weight:700;line-height:18px">%s</div>
                <div style="color:%s;font-size:18px;font-weight:700;line-height:28px">%s</div></div>
                """.formatted(LINE, TILE, QUIET, month.format(start), INK, dayOfMonth.format(start));
    }

    private static String clubAndPlace(EventLine event) {
        return event.clubName()
                + (event.location() == null || event.location().isBlank() ? "" : " · " + event.location());
    }

    private static String footerLink(String url, String label) {
        return "<a href=\"%s\" style=\"color:%s\">%s</a>".formatted(url, QUIET, escape(label));
    }

    private String url(String path) {
        return mail.appBaseUrl() + path;
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value, "UTF-8");
    }
}
