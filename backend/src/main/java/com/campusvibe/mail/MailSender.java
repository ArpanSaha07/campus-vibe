package com.campusvibe.mail;

/**
 * Outbound mail, behind one method.
 *
 * <p>Deliberately not {@code org.springframework.mail.JavaMailSender}: the
 * application should not know whether a message went to SMTP, to a log, or
 * eventually to SES. Two implementations exist — {@link LoggingMailSender} when
 * no SMTP host is configured, {@link SmtpMailSender} when one is — and the
 * choice is made by configuration, not by code that calls this.
 *
 * <p>Implementations must not throw for a delivery failure. Log and move on: the
 * sign-in page tells someone whose code never arrives what to do next.
 */
public interface MailSender {

    void send(String to, String subject, String body);

    /**
     * Sends a formatted message.
     *
     * @return whether it was handed over, so a caller that keeps a record can
     *         try again. Like {@link #send}, it never throws.
     */
    boolean deliver(OutgoingMail mail);
}
