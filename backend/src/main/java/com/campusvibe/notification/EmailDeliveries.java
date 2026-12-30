package com.campusvibe.notification;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Who was sent what (V51), and the switches that decide it (V21). */
@Repository
public class EmailDeliveries {

    static final int MAX_ATTEMPTS = 3;

    private final JdbcTemplate jdbc;

    public EmailDeliveries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Reserves one email for one person. False means it must not be sent.
     *
     * <p><strong>Every notification email passes through this one
     * statement</strong>, so it is where the settings page is honoured: the
     * switch must be on and the address proven at this moment, not when the
     * batch began. It also refuses an email already sent, being sent, or failed
     * too often. A person with no preferences row has every switch here on,
     * matching {@code NotificationPreferences}.
     *
     * <p>Must run outside a transaction, so another server sees the claim before
     * the email leaves.
     */
    boolean claim(long userId, EmailKind kind, String key) {
        return !jdbc.queryForList("""
                INSERT INTO email_deliveries (user_id, kind, dedupe_key, status)
                SELECT u.id, ?, ?, 'CLAIMED'
                FROM users u
                LEFT JOIN user_notification_preferences p ON p.user_id = u.id
                WHERE u.id = ? AND u.email_verified AND COALESCE(p.%s, TRUE)
                ON CONFLICT (user_id, kind, dedupe_key) DO UPDATE
                SET status = 'CLAIMED', attempts = email_deliveries.attempts + 1, claimed_at = NOW()
                WHERE email_deliveries.status = 'FAILED' AND email_deliveries.attempts < ?
                RETURNING id
                """.formatted(kind.column()), Long.class,
                kind.name(), key, userId, MAX_ATTEMPTS).isEmpty();
    }

    void finish(long userId, EmailKind kind, String key, boolean sent) {
        jdbc.update("""
                UPDATE email_deliveries
                SET status = ?, sent_at = CASE WHEN ? THEN NOW() END
                WHERE user_id = ? AND kind = ? AND dedupe_key = ?
                """, sent ? "SENT" : "FAILED", sent, userId, kind.name(), key);
    }

    /** Turns one switch off and leaves the others as they are. */
    void switchOff(long userId, EmailKind kind) {
        jdbc.update("""
                INSERT INTO user_notification_preferences (user_id, %1$s)
                SELECT id, FALSE FROM users WHERE id = ?
                ON CONFLICT (user_id) DO UPDATE SET %1$s = FALSE
                """.formatted(kind.column()), userId);
    }
}
