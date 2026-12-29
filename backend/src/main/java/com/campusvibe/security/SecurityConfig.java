package com.campusvibe.security;

import com.campusvibe.auth.AuthProperties;
import com.campusvibe.auth.turnstile.TurnstileProperties;
import com.campusvibe.security.ratelimit.RateLimitProperties;
import com.campusvibe.security.ratelimit.SearchRateLimitProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/** There is no password encoder here because there are no passwords (ADR-031). */
@Configuration
@EnableConfigurationProperties({AuthProperties.class, TurnstileProperties.class,
        RateLimitProperties.class, SearchRateLimitProperties.class})
public class SecurityConfig {
}
