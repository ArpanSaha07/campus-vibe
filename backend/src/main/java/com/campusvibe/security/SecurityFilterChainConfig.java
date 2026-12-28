package com.campusvibe.security;

import com.campusvibe.jwt.JWTAuthenticationFilter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationProvider;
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

        private final AuthenticationProvider authenticationProvider;
    private final JWTAuthenticationFilter jwtAuthenticationFilter;
    private final AuthenticationEntryPoint authenticationEntryPoint;

    public SecurityFilterChainConfig(AuthenticationProvider authenticationProvider,
                                     JWTAuthenticationFilter jwtAuthenticationFilter,
                                     @Qualifier("delegatedAuthEntryPoint") AuthenticationEntryPoint authenticationEntryPoint) {
        this.authenticationProvider = authenticationProvider;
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
                // This stops being true the moment the JWT moves to a cookie
                // ([BUG-003], the httpOnly work). Re-enable CSRF in the same
                // change — a cookie the browser sends automatically is exactly
                // the case this line assumes does not exist.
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
                                "/api/v1/auth/login",
                                "/api/v1/auth/register",
                                "/api/v1/auth/google",
                                // The mailed token is the credential; there is
                                // no session yet to authenticate these with.
                                "/api/v1/auth/forgot-password",
                                "/api/v1/auth/reset-password",
                                "/api/v1/auth/verify-email"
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
                                "/api/v1/clubs/*/instagram").authenticated()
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
                                // Asked by the signup form before anyone is signed in.
                                "/api/v1/auth/email-status",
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
                .authenticationProvider(authenticationProvider)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(ex -> ex.authenticationEntryPoint(authenticationEntryPoint));
        return http.build();
    }

}
