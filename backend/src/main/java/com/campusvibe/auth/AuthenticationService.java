package com.campusvibe.auth;

import com.campusvibe.auth.code.LoginCodeService;
import com.campusvibe.auth.session.AuthSessionService;
import com.campusvibe.auth.session.SignInMethod;
import com.campusvibe.auth.turnstile.TurnstileVerifier;
import com.campusvibe.exception.DuplicateResourceException;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.mail.MailSender;
import com.campusvibe.user.AuthProvider;
import com.campusvibe.user.Role;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.RoleRepository;
import com.campusvibe.user.User;
import com.campusvibe.user.UserRepository;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.UUID;

/**
 * The two ways in: Google, or a code sent by email (ADR-031).
 *
 * <p><b>Not {@code @Transactional}, on purpose.</b> Each step commits in the
 * service that owns it. Sending mail must happen after the code is committed and
 * without holding a database connection, and a refused code must keep its failed
 * attempt, which an enclosing transaction would roll back.
 */
@Service
public class AuthenticationService {

    /** One message for wrong, expired, used and replaced codes. */
    private static final String BAD_CODE = "That code is wrong or has expired. Check it, or send a new one.";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final TurnstileVerifier turnstile;
    private final LoginCodeService codes;
    private final AuthSessionService sessions;
    private final AccessTokens accessTokens;
    private final MailSender mailSender;

    public AuthenticationService(UserRepository userRepository,
                                 RoleRepository roleRepository,
                                 GoogleTokenVerifier googleTokenVerifier,
                                 TurnstileVerifier turnstile,
                                 LoginCodeService codes,
                                 AuthSessionService sessions,
                                 AccessTokens accessTokens,
                                 MailSender mailSender) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.googleTokenVerifier = googleTokenVerifier;
        this.turnstile = turnstile;
        this.codes = codes;
        this.sessions = sessions;
        this.accessTokens = accessTokens;
        this.mailSender = mailSender;
    }

    /** @param cookieSecret goes into the session cookie and nowhere else */
    public record SignedIn(AuthenticationResponse response, String cookieSecret) {}

    /** Exactly one of the two is set. */
    public record Verified(SignedIn signedIn, String signupToken) {}

    /**
     * Mails a code. Says nothing about whether the address has an account: every
     * address gets a code, so there is nothing to tell apart.
     */
    public LoginCodeResponse sendCode(String rawEmail, String turnstileToken) {
        switch (turnstile.verify(turnstileToken)) {
            case PASSED, UNAVAILABLE -> { }
            case REFUSED -> throw new RequestValidationException(
                    "We could not confirm you are human. Try again, or continue with Google.");
            case MISCONFIGURED -> throw new SignInUnavailableException(
                    "Sign-in by email is unavailable right now. Continue with Google instead.");
        }

        String email = normalise(rawEmail);
        LoginCodeService.Issued issued = codes.issue(email);
        // The code stays out of the subject: SmtpMailSender logs subjects.
        mailSender.send(email, "Your CampusVibe code", """
                Your CampusVibe code is:

                %s

                It works for %d minutes. If you asked for more than one, use the newest.

                CampusVibe will never ask you for this code. Only enter it on the
                CampusVibe website. If you did not ask for it, ignore this email.
                """.formatted(issued.code(), codes.ttlMinutes()));
        return new LoginCodeResponse(issued.id(), codes.resendAfterSeconds());
    }

    /** Signs in whoever owns the address, or asks a new person for their name. */
    public Verified verifyCode(UUID challengeId, String code) {
        String email = codes.redeem(challengeId, code)
                .orElseThrow(() -> new BadCredentialsException(BAD_CODE));

        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            return new Verified(null, codes.openSignup(challengeId));
        }
        return new Verified(signInByCode(user), null);
    }

    /** Creates the account. The first moment one exists for this address. */
    public SignedIn completeSignup(String signupToken, String name) {
        String email = codes.redeemSignup(signupToken)
                .orElseThrow(() -> new BadCredentialsException(
                        "This took too long. Enter your email again for a new code."));
        // They may have joined through Google in another tab meanwhile.
        User user = userRepository.findByEmail(email)
                .orElseGet(() -> createUser(email, name.trim(), AuthProvider.LOCAL));
        return signInByCode(user);
    }

    public SignedIn googleSignIn(String idToken) {
        GoogleIdToken.Payload payload = googleTokenVerifier.verify(idToken);
        if (payload == null) {
            throw new BadCredentialsException("Invalid Google token");
        }

        // Google will happily issue a token for an address the account holder
        // has never proven they own. Because the lookup below matches on email
        // alone, trusting an unverified one would let such a token sign in as an
        // existing CampusVibe user (BUG-031).
        if (!Boolean.TRUE.equals(payload.getEmailVerified())) {
            throw new BadCredentialsException("This Google account has no verified email address");
        }

        String email = normalise(payload.getEmail());
        String name = (String) payload.get("name");
        User user = userRepository.findByEmail(email)
                .orElseGet(() -> createUser(email, name != null ? name : email, AuthProvider.GOOGLE));
        return open(user, SignInMethod.GOOGLE);
    }

    private SignedIn signInByCode(User user) {
        // Only someone who has just read this inbox gets this far, so saying the
        // account is an administrator's tells a stranger nothing.
        if (user.hasRole(RoleName.ROLE_ADMIN)) {
            throw new AdminMustUseGoogleException();
        }
        return open(user, SignInMethod.EMAIL_CODE);
    }

    private SignedIn open(User user, SignInMethod method) {
        // Both ways in prove the address. This confirms accounts made before
        // that was true.
        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
            user = userRepository.save(user);
        }
        AuthSessionService.Opened opened = sessions.open(user, method);
        return new SignedIn(accessTokens.issueFor(opened.session()), opened.secret());
    }

    private User createUser(String email, String name, AuthProvider provider) {
        User user = new User();
        user.setEmail(email);
        user.setName(name);
        user.setAuthProvider(provider);
        user.setEmailVerified(true);
        user.addRole(defaultRole());
        try {
            return userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            // Two sign-ins for one new address at once, and the other one won.
            // Not recovered here: the persistence context is unusable after a
            // failed insert.
            throw new DuplicateResourceException("Your account was just created. Please sign in again.");
        }
    }

    /**
     * Emails are matched case-insensitively, so they are stored and looked up in
     * one form. Without this, Ada@x.com and ada@x.com are two accounts.
     */
    private static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private Role defaultRole() {
        return roleRepository.findByName(RoleName.ROLE_USER.name())
                .orElseThrow(() -> new IllegalStateException(
                        "ROLE_USER is missing from the roles table; check Flyway migration V7"));
    }
}
