package com.campusvibe.security;

import com.campusvibe.jwt.JWTAuthenticationFilter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity
public class SecurityFilterChainConfig {

    private final JWTAuthenticationFilter jwtAuthenticationFilter;
    private final AuthenticationEntryPoint authenticationEntryPoint;

    public SecurityFilterChainConfig(JWTAuthenticationFilter jwtAuthenticationFilter,
                                     @Qualifier("delegatedAuthEntryPoint") AuthenticationEntryPoint authenticationEntryPoint) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.authenticationEntryPoint = authenticationEntryPoint;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                // CSRF protection guards credentials the browser attaches on its
                // own — cookies, Basic auth. This API authenticates from an
                // Authorization header that page script has to set deliberately,
                // and a cross-site form cannot set headers, so there is nothing
                // for a token to protect. The session policy below is the other
                // half of that: with no session there is nothing to ride.
                //
                // One place does read a cookie: AuthSessionController, whose
                // cookie is SameSite=Strict, limited to that path, and accepted
                // only with one of our own Origins (ADR-032). If any other
                // endpoint ever reads it, turn CSRF protection on.
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .authorizeHttpRequests(auth -> auth
                        // The second, async dispatch of a streamed response --
                        // the planner reply, an SseEmitter -- runs after the
                        // original request was authorised, on a request the JWT
                        // filter does not see again (OncePerRequestFilter skips
                        // async dispatches). Without this it is judged anonymous
                        // and refused mid-stream. It grants nothing a caller can
                        // reach: an async dispatch only exists for a request that
                        // already passed the rules below.
                        .dispatcherTypeMatchers(DispatcherType.ASYNC).permitAll()
                        // Tomcat's dispatch to /error after a failure outside the
                        // controllers, such as the database going away while the
                        // JWT filter loads the user. Refused, it turned that 500
                        // into a 403, which the frontend reads as a dead login
                        // and deletes it (BUG-072). A caller asking for /error
                        // directly is an ordinary request and still refused.
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/auth/google",
                                "/api/v1/auth/code",
                                "/api/v1/auth/code/verify",
                                "/api/v1/auth/code/complete",
                                // The cookie is the credential here, and the
                                // controller checks it.
                                "/api/v1/auth/session",
                                "/api/v1/auth/session/continue",
                                "/api/v1/auth/session/sign-out",
                                // The signed token in the link is the
                                // credential: unsubscribing must work signed
                                // out, and from the mail app's own button.
                                "/api/v1/email/unsubscribe"
                        ).permitAll()
                        // MUST precede the permitAll block below — matchers are
                        // evaluated in order and the first match wins, so
                        // "/api/v1/clubs/**" would otherwise make a club's
                        // management team public. @PreAuthorize would still
                        // refuse an anonymous caller, but as 403-from-SpEL
                        // rather than 401, and one edit to the SpEL away from
                        // leaking every administrator's name and email.
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/clubs/*/admins",
                                // Same reasoning: it names the sitting owner and
                                // their chosen successor, which is the club's
                                // business and nobody else's.
                                "/api/v1/clubs/*/ownership-transfer",
                                // The club's own history of who did what.
                                "/api/v1/clubs/*/audit-logs",
                                // Carries officialEmail, which must never
                                // reach a public club page.
                                "/api/v1/clubs/*/managed",
                                // The club's import state, for its dashboard only.
                                "/api/v1/clubs/*/instagram",
                                // Who is coming, for the club's team only: it
                                // carries students' names.
                                "/api/v1/clubs/*/event-counts",
                                // Events that are not up yet.
                                "/api/v1/clubs/*/event-drafts",
                                "/api/v1/events/*/participants").authenticated()
                        // Proposals for clubs that do not exist yet. Stated
                        // rather than left to anyRequest(): the queue names its
                        // requester and their address, and the path sits one
                        // hyphen away from "/api/v1/clubs/**" below, which is
                        // permitAll. It does not in fact match that pattern --
                        // `club-creation-requests` is a different path segment
                        // from `clubs` -- but a reader checking whether the
                        // queue is public should not have to work that out.
                        .requestMatchers("/api/v1/club-creation-requests/**").authenticated()
                        .requestMatchers(HttpMethod.GET,
                                "/ping",
                                "/actuator/**",
                                // The interest vocabulary. A shared list that
                                // names nobody and is identical for every
                                // caller -- and a public profile has to render
                                // the labels behind someone's interests with
                                // no token to do it with. Needs saying here
                                // because it sits under neither /clubs nor
                                // /events and would otherwise fall through to
                                // anyRequest().authenticated().
                                "/api/v1/interests",
                                "/api/v1/club-categories",
                                "/api/v1/event-formats",
                                "/api/v1/clubs/**",
                                "/api/v1/events/**"
                        ).permitAll()
                        .anyRequest().authenticated()
                )
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(ex -> ex.authenticationEntryPoint(authenticationEntryPoint));
        return http.build();
    }

}
