package com.campusvibe.mail;

import com.campusvibe.common.Logs;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;

import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * Real delivery through whatever {@code spring.mail.*} points at.
 *
 * <p>Selected by {@link MailConfig} when {@code spring.mail.host} is set.
 */
public class SmtpMailSender implements MailSender {

    private static final Logger log = LoggerFactory.getLogger(SmtpMailSender.class);

    private final JavaMailSender javaMailSender;
    private final String from;

    public SmtpMailSender(JavaMailSender javaMailSender, String from) {
        this.javaMailSender = javaMailSender;
        this.from = from;
    }

    @Override
    public void send(String to, String subject, String body) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        try {
            javaMailSender.send(message);
        } catch (Exception e) {
            // Never rethrown: a mail outage must not look different for
            // different addresses. The recipient is logged, the body is not,
            // because it can carry a working sign-in code. Never put a code in
            // the subject, which is logged.
            //
            // The recipient is whatever the caller typed into a form, so it is
            // scrubbed before it reaches the log: see Logs.safe.
            log.error("Failed to send mail to {} (subject: {})",
                    Logs.safe(to), Logs.safe(subject), e);
        }
    }

    @Override
    public boolean deliver(OutgoingMail mail) {
        try {
            MimeMessage message = javaMailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(mail.from() == null ? from : mail.from());
            helper.setTo(mail.to());
            helper.setSubject(mail.subject());
            helper.setText(mail.text(), mail.html());
            for (Map.Entry<String, String> header : mail.headers().entrySet()) {
                message.setHeader(header.getKey(), header.getValue());
            }
            javaMailSender.send(message);
            return true;
        } catch (Exception e) {
            log.error("Failed to send mail to {} (subject: {})",
                    Logs.safe(mail.to()), Logs.safe(mail.subject()), e);
            return false;
        }
    }
}
