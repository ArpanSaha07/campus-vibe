package com.campusvibe.notification;

import com.campusvibe.auth.Secrets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * The credential in an unsubscribe link: {@code <kind>.<user id>.<signature>}.
 *
 * <p>Nothing is stored and it never expires, because Canadian law wants the link
 * to work for at least 60 days and people unsubscribe from old mail. All it can
 * do is turn one switch off. The page reads the kind from it, so that part stays
 * first (frontend/app/lib/unsubscribe.ts).
 */
@Component
public class UnsubscribeTokens {

    private final String key;

    public UnsubscribeTokens(@Value("${jwt.secret}") String jwtSecret) {
        this.key = jwtSecret;
    }

    record Target(long userId, EmailKind kind) {}

    String issue(long userId, EmailKind kind) {
        String subject = kind.slug() + "." + userId;
        return subject + "." + sign(subject);
    }

    Optional<Target> read(String token) {
        String[] parts = token.split("\\.", -1);
        if (parts.length != 3 || !Secrets.matches(sign(parts[0] + "." + parts[1]), parts[2])) {
            return Optional.empty();
        }
        return EmailKind.fromSlug(parts[0]).map(kind -> new Target(Long.parseLong(parts[1]), kind));
    }

    private String sign(String subject) {
        // The prefix keeps this signature from ever standing in for a sign-in
        // code's, which is made with the same key.
        return Secrets.hmac(key, "unsubscribe:" + subject);
    }
}
