package com.campusvibe.auth.session;

import com.campusvibe.auth.AccessTokens;
import com.campusvibe.user.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Optional;

/**
 * The only endpoints that read the session cookie.
 *
 * <p>A browser attaches a cookie by itself, so unlike the rest of this API these
 * can be reached by a request the person did not mean to send. Every one of them
 * therefore checks {@code Origin} first. Do not add one that skips it.
 */
@RestController
@RequestMapping(SessionCookie.PATH)
public class AuthSessionController {

    private final AuthSessionService sessions;
    private final SessionCookie cookie;
    private final AccessTokens accessTokens;
    private final List<String> allowedOrigins;

    public AuthSessionController(AuthSessionService sessions,
                                 SessionCookie cookie,
                                 AccessTokens accessTokens,
                                 @Value("#{'${cors.allowed-origins}'.split(',')}") List<String> allowedOrigins) {
        this.sessions = sessions;
        this.cookie = cookie;
        this.accessTokens = accessTokens;
        this.allowedOrigins = allowedOrigins;
    }

    /**
     * Trades the cookie for a short-lived token, or says whose browser this is.
     *
     * <p>200 for all three answers. Having no session is ordinary, and an error
     * status would print a failure in every signed-out visitor's console.
     */
    @PostMapping
    public ResponseEntity<SessionResponse> renew(
            @RequestHeader(name = HttpHeaders.ORIGIN, required = false) String origin,
            @CookieValue(name = SessionCookie.NAME, required = false) String secret) {
        requireOwnSite(origin);
        return answer(sessions.touch(secret), secret);
    }

    /** *Continue as ...*: signs a remembered browser back in. */
    @PostMapping("continue")
    public ResponseEntity<SessionResponse> resume(
            @RequestHeader(name = HttpHeaders.ORIGIN, required = false) String origin,
            @CookieValue(name = SessionCookie.NAME, required = false) String secret) {
        requireOwnSite(origin);
        return answer(sessions.resume(secret), secret);
    }

    @PostMapping("sign-out")
    public ResponseEntity<Void> signOut(
            @RequestHeader(name = HttpHeaders.ORIGIN, required = false) String origin,
            @CookieValue(name = SessionCookie.NAME, required = false) String secret,
            @RequestParam(defaultValue = "false") boolean forget) {
        requireOwnSite(origin);
        ResponseEntity.HeadersBuilder<?> response = ResponseEntity.noContent();
        if (!sessions.signOut(secret, forget)) {
            response.header(HttpHeaders.SET_COOKIE, cookie.cleared());
        }
        return response.build();
    }

    private ResponseEntity<SessionResponse> answer(Optional<AuthSession> found, String secret) {
        if (found.isEmpty()) {
            ResponseEntity.BodyBuilder response = ResponseEntity.ok();
            if (secret != null) response.header(HttpHeaders.SET_COOKIE, cookie.cleared());
            return response.body(SessionResponse.none());
        }
        AuthSession session = found.get();
        if (session.isSignedOut()) {
            User user = session.getUser();
            return ResponseEntity.ok(SessionResponse.remembered(
                    new RememberedAccountDTO(user.getName(), user.getEmail())));
        }
        return ResponseEntity.ok()
                // Sent again so the browser's own expiry moves with the row's.
                .header(HttpHeaders.SET_COOKIE, cookie.carrying(secret))
                .body(SessionResponse.signedIn(accessTokens.issueFor(session)));
    }

    private void requireOwnSite(String origin) {
        if (origin == null || !allowedOrigins.contains(origin)) {
            throw new AccessDeniedException("Unexpected origin");
        }
    }
}
