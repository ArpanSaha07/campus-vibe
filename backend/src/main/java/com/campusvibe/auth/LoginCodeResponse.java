package com.campusvibe.auth;

import java.util.UUID;

/** Identical whether or not the address has an account. */
public record LoginCodeResponse(UUID challengeId, long resendAfterSeconds) {}
