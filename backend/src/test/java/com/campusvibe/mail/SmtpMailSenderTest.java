package com.campusvibe.mail;

import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import java.io.ByteArrayOutputStream;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SmtpMailSenderTest {

    private static final OutgoingMail MAIL = new OutgoingMail(null, "uma@campus.com",
            "Reminder:\r\nBcc: x@campus.com", "plain words", "<p>html words</p>",
            Map.of("List-Unsubscribe-Post", "List-Unsubscribe=One-Click"));

    @Test
    void sendsBothVersionsWithTheHeadersAndASafeSubject() throws Exception {
        MimeMessage[] sent = new MimeMessage[1];
        MailSender sender = new SmtpMailSender(new JavaMailSenderImpl() {
            @Override
            public void send(MimeMessage message) {
                sent[0] = message;
            }
        }, "no-reply@campus.com");

        assertTrue(sender.deliver(MAIL));

        sent[0].saveChanges();
        ByteArrayOutputStream raw = new ByteArrayOutputStream();
        sent[0].writeTo(raw);
        assertTrue(raw.toString().contains("plain words"));
        assertTrue(raw.toString().contains("<p>html words</p>"));
        assertEquals("no-reply@campus.com", sent[0].getFrom()[0].toString());
        assertEquals("List-Unsubscribe=One-Click", sent[0].getHeader("List-Unsubscribe-Post", null));
        assertNull(sent[0].getHeader("Bcc"));
    }

    @Test
    void reportsAFailureInsteadOfThrowing() {
        MailSender sender = new SmtpMailSender(new JavaMailSenderImpl() {
            @Override
            public void send(MimeMessage message) {
                throw new MailSendException("down");
            }
        }, "no-reply@campus.com");
        assertFalse(sender.deliver(MAIL));
    }
}
