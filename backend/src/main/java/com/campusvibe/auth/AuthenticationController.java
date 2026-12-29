package com.campusvibe.auth;

import com.campusvibe.auth.session.SessionCookie;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Signing in. Staying signed in, and signing out, are
 * {@link com.campusvibe.auth.session.AuthSessionController}.
 */
@RestController
@RequestMapping("api/v1/auth")
public class AuthenticationController {

    private final AuthenticationService authenticationService;
    private final SessionCookie cookie;

    public AuthenticationController(AuthenticationService authenticationService, SessionCookie cookie) {
        this.authenticationService = authenticationService;
        this.cookie = cookie;
    }

    @PostMapping("google")
    public ResponseEntity<AuthenticationResponse> google(@Valid @RequestBody GoogleSignInRequest request) {
        AuthenticationService.SignedIn signedIn = authenticationService.googleSignIn(request.idToken());
        return withCookie(signedIn).body(signedIn.response());
    }

    /** Step 1: mail a code. The same answer for every address. */
    @PostMapping("code")
    public ResponseEntity<LoginCodeResponse> sendCode(
            @Valid @RequestBody LoginCodeRequests.SendCodeRequest request) {
        return ResponseEntity.ok(
                authenticationService.sendCode(request.email(), request.turnstileToken()));
    }

    /** Step 2: check it. Signs in, or asks a new person for a name. */
    @PostMapping("code/verify")
    public ResponseEntity<CodeVerificationResponse> verifyCode(
            @Valid @RequestBody LoginCodeRequests.VerifyCodeRequest request) {
        AuthenticationService.Verified verified =
                authenticationService.verifyCode(request.challengeId(), request.code());
        if (verified.signedIn() == null) {
            return ResponseEntity.ok(
                    new CodeVerificationResponse("NAME_REQUIRED", null, verified.signupToken()));
        }
        return withCookie(verified.signedIn()).body(
                new CodeVerificationResponse("SIGNED_IN", verified.signedIn().response(), null));
    }

    /** Step 3, new people only: this creates the account. */
    @PostMapping("code/complete")
    public ResponseEntity<AuthenticationResponse> completeSignup(
            @Valid @RequestBody LoginCodeRequests.CompleteSignupRequest request) {
        AuthenticationService.SignedIn signedIn =
                authenticationService.completeSignup(request.signupToken(), request.name());
        return withCookie(signedIn).body(signedIn.response());
    }

    private ResponseEntity.BodyBuilder withCookie(AuthenticationService.SignedIn signedIn) {
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.carrying(signedIn.cookieSecret()));
    }
}
