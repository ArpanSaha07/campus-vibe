package com.campusvibe.auth.turnstile;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

/**
 * @param secretKey from the Cloudflare dashboard. Blank means email sign-in is
 *                  refused, never that the check is skipped.
 * @param verifyUrl Cloudflare's endpoint; a test points it elsewhere
 * @param timeout   how long Cloudflare gets before it counts as down
 */
@ConfigurationProperties(prefix = "campusvibe.auth.turnstile")
public record TurnstileProperties(
        @DefaultValue("") String secretKey,
        @DefaultValue("https://challenges.cloudflare.com/turnstile/v0/siteverify") String verifyUrl,
        @DefaultValue("4s") Duration timeout
) {}
