package com.campusvibe.auth;

import com.campusvibe.mail.MailSender;
import com.campusvibe.mail.OutgoingMail;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Captures mail instead of sending it, so a test can assert on the link that
 * was actually generated.
 *
 * <p>Testing the token by reading it out of the database would prove less: the
 * database holds only the SHA-256, and the whole point is that the raw token
 * exists exactly once, in the message. Pulling it back out of the message is
 * the only way to exercise the real redemption path.
 */
public class RecordingMailSender implements MailSender {

    public record Message(String to, String subject, String body) {}

    private final List<Message> sent = new CopyOnWriteArrayList<>();

    @Override
    public void send(String to, String subject, String body) {
        sent.add(new Message(to, subject, body));
    }

    /** Formatted mail, also listed in {@link #sent()} by its plain text. */
    private final List<OutgoingMail> delivered = new CopyOnWriteArrayList<>();
    private volatile boolean failing;

    @Override
    public boolean deliver(OutgoingMail mail) {
        if (failing) return false;
        delivered.add(mail);
        send(mail.to(), mail.subject(), mail.text());
        return true;
    }

    public List<OutgoingMail> delivered() {
        return List.copyOf(delivered);
    }

    /** Makes {@link #deliver} report failure until {@link #clear()}. */
    public void failDeliveries(boolean failing) {
        this.failing = failing;
    }

    public List<Message> sent() {
        return List.copyOf(sent);
    }

    public void clear() {
        sent.clear();
        delivered.clear();
        failing = false;
    }

    public Optional<Message> lastTo(String recipient) {
        return sent.stream().filter(m -> m.to().equalsIgnoreCase(recipient))
                .reduce((first, second) -> second);
    }

    /** The six digits out of the most recent message, which is the only place they exist. */
    public String lastCodeTo(String recipient) {
        Matcher matcher = Pattern.compile("(?m)^(\\d{6})$").matcher(lastTo(recipient).orElseThrow().body());
        if (!matcher.find()) throw new AssertionError("No code in the message to " + recipient);
        return matcher.group(1);
    }
}
