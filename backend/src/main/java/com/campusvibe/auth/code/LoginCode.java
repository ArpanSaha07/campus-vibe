package com.campusvibe.auth.code;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** One emailed sign-in code. See V45 for what each column is for. */
@Entity
@Table(name = "login_codes")
@Getter
@Setter
@NoArgsConstructor
public class LoginCode {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String email;

    @Column(name = "code_hash", nullable = false)
    private String codeHash;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "closed_at")
    private Instant closedAt;

    @Column(name = "signup_token_hash", unique = true)
    private String signupTokenHash;

    @Column(name = "signup_expires_at")
    private Instant signupExpiresAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
