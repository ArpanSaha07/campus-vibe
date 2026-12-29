package com.campusvibe.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Bodies for the three steps of signing in by email. */
public final class LoginCodeRequests {

    private LoginCodeRequests() {}

    /** @param turnstileToken missing when Cloudflare could not be reached */
    public record SendCodeRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @Size(max = 2048) String turnstileToken
    ) {}

    public record VerifyCodeRequest(
            @NotNull UUID challengeId,
            @NotBlank @Pattern(regexp = "\\d{6}", message = "must be 6 digits") String code
    ) {}

    public record CompleteSignupRequest(
            @NotBlank @Size(max = 100) String signupToken,
            @NotBlank @Size(max = 80) String name
    ) {}
}
