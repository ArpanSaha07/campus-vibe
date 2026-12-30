package com.campusvibe.club;

import com.campusvibe.mail.MailSender;
import com.campusvibe.notification.EmailTemplate;
import org.springframework.stereotype.Component;

/**
 * Tells a club's owner and admins that a platform admin deleted it (Arpan,
 * 2026-12-30). It has no switch in Settings: it is about something they ran.
 *
 * <p>Called by the controller, so after the commit, like
 * {@code ClubRequestMailer}. {@link MailSender} never throws, so a mail server
 * that is down does not make a finished delete look like a failed one.
 */
@Component
public class ClubDeletionMailer {

    private final MailSender mailSender;
    private final EmailTemplate template;

    public ClubDeletionMailer(MailSender mailSender, EmailTemplate template) {
        this.mailSender = mailSender;
        this.template = template;
    }

    /** One email each, so nobody sees the others' addresses. */
    void tellTeam(ClubDeletionService.DeletedClub club) {
        String gone = switch (club.events()) {
            case 0 -> "Its page is gone";
            case 1 -> "Its page and its event are gone";
            default -> "Its page and its %d events are gone".formatted(club.events());
        };
        for (String to : club.team()) {
            mailSender.deliver(template.notice(to,
                    club.name() + " was deleted from CampusVibe",
                    club.name() + " was deleted",
                    "The CampusVibe team deleted this club. " + gone + ", and this can't be undone.",
                    "See all clubs", "/clubs",
                    "You are getting this email because you helped run this club on CampusVibe."));
        }
    }
}
