package com.campusvibe.clubadmin;

import com.campusvibe.mail.MailSender;
import com.campusvibe.notification.EmailTemplate;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.UserRepository;
import org.springframework.stereotype.Component;

/**
 * Tells the platform admins that a club waits for them, and the person who asked
 * that they answered. ADR-004 accepted saying nothing only until email existed.
 *
 * <p>Called by the controllers, after the service returns and so after the
 * commit: a slow mail server must not hold a database connection, and a rollback
 * must not leave an email about something that did not happen.
 */
@Component
public class ClubRequestMailer {

    private final MailSender mailSender;
    private final EmailTemplate template;
    private final UserRepository userRepository;

    public ClubRequestMailer(MailSender mailSender, EmailTemplate template, UserRepository userRepository) {
        this.mailSender = mailSender;
        this.template = template;
        this.userRepository = userRepository;
    }

    /** One email to each platform admin, so nobody sees the others' addresses. Returns what it was given. */
    ClubCreationRequestDTO submitted(ClubCreationRequestDTO request) {
        for (String admin : userRepository.findEmailsByRole(RoleName.ROLE_ADMIN.name())) {
            mailSender.deliver(template.notice(admin,
                    request.name() + " is waiting for review",
                    request.name() + " wants a club page",
                    "%s (%s) sent it for review. Nothing is public until you approve it."
                            .formatted(request.userName(), request.userEmail()),
                    "Review the club", "/admin",
                    "You are getting this email because you are a CampusVibe platform admin."));
        }
        return request;
    }

    /** A proposal for a new club. Returns what it was given. */
    ClubCreationRequestDTO answered(ClubCreationRequestDTO request) {
        send(request.userEmail(), request.name(), request.createdClubId(),
                request.status() == RequestStatus.APPROVED,
                "The CampusVibe team looked at your proposal and did not approve it. "
                        + "Nothing was published. You can send a new proposal at any time.",
                "Start a club page", "/create-club");
        return request;
    }

    /** A request to run a club that has no owner. Returns what it was given. */
    ClubAdminRequestDTO answered(ClubAdminRequestDTO request) {
        send(request.userEmail(), request.clubName(), request.clubId(),
                request.status() == RequestStatus.APPROVED,
                "The CampusVibe team looked at your request to run this club and did not approve it.",
                "See the club", "/clubs/" + request.clubId());
        return request;
    }

    private void send(String to, String club, String clubId, boolean approved,
                      String refusal, String refusalButton, String refusalPath) {
        mailSender.deliver(approved
                ? template.answer(to, club + " is yours on CampusVibe", "You now run " + club,
                        "Your request was approved and you are the club's owner. Add a photo and your "
                                + "first event, and invite the rest of your team.",
                        "Open the dashboard", "/manage/" + clubId)
                : template.answer(to, "Your request for " + club, club + " was not approved",
                        refusal, refusalButton, refusalPath));
    }
}
