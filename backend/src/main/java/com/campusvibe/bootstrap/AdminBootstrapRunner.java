package com.campusvibe.bootstrap;

import com.campusvibe.user.Role;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.RoleRepository;
import com.campusvibe.user.User;
import com.campusvibe.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * Gives one existing account {@code ROLE_ADMIN} at startup, so a system with no
 * administrators can acquire its first one.
 *
 * <p>Every administrative path in the application is behind
 * {@code hasRole('ADMIN')} — creating clubs, approving the club-admin requests
 * that install a club's first owner, reindexing search. Until an admin exists,
 * none of them can be reached by anybody, and there is no bootstrap endpoint
 * because an unauthenticated way to mint an administrator is precisely the
 * thing that must not exist.
 *
 * <p><strong>An {@link ApplicationRunner}, never {@code @PostConstruct}.</strong>
 * A {@code @PostConstruct} on a bean can fire before Flyway has finished, and
 * this touches {@code users} and {@code roles} — on a cold start against an
 * empty database that is a race with the migration that creates them. Runners
 * execute after the context is fully refreshed, which is after Flyway.
 *
 * <p><strong>Not gated on a profile.</strong> The first administrator has to
 * come from somewhere in production too, and that is the environment where
 * reaching for {@code psql} is least appropriate. It is gated on
 * {@code campusvibe.bootstrap.admin.enabled}, which defaults to false, so an
 * environment that has not asked for this gets a single skipped check at boot
 * and nothing else. Tests are unaffected for the same reason.
 *
 * <p><strong>The account must already exist, and be a Google one.</strong>
 * Platform admins may only sign in with Google (ADR-031), so an account created
 * here could be one nobody is able to open.
 *
 * <p><strong>It grants and never revokes.</strong> Removing {@code ROLE_ADMIN}
 * from accounts the variable no longer names would mean that editing one
 * environment variable — or losing it, or a typo in it — silently locks the
 * administrators out of a running production system on the next deploy. Taking
 * an administrator's access away is a deliberate act and belongs somewhere a
 * human has to mean it.
 */
@Component
@EnableConfigurationProperties(BootstrapProperties.class)
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private final BootstrapProperties properties;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;

    public AdminBootstrapRunner(BootstrapProperties properties,
                                UserRepository userRepository,
                                RoleRepository roleRepository) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.isConfigured()) {
            log.debug("Admin bootstrap is off (campusvibe.bootstrap.admin.enabled)");
            return;
        }

        String email = properties.email().trim().toLowerCase(Locale.ROOT);

        User admin = userRepository.findByEmail(email).orElse(null);
        if (admin == null) {
            // A warning rather than an exception: refusing to start would take a
            // working application down over a misconfigured convenience.
            log.warn("Admin bootstrap: no account for [{}], so nothing was done. "
                    + "Sign in once with Google as that address, then restart.", email);
            return;
        }

        if (admin.hasRole(RoleName.ROLE_ADMIN)) {
            // The common case on every restart after the first. Logged at info
            // because the interesting question when reading a boot log is
            // usually "did this run and what did it decide", not "did it
            // change anything".
            log.info("Admin bootstrap: [{}] already holds ROLE_ADMIN, nothing to do", email);
            return;
        }

        admin.addRole(adminRole());
        userRepository.save(admin);

        // Logged, and deliberately naming the address: elevating an account to
        // full platform administration is exactly the kind of event that should
        // be answerable from a boot log months later.
        log.info("Admin bootstrap: granted ROLE_ADMIN to [{}]", email);
    }

    private Role adminRole() {
        return roleRepository.findByName(RoleName.ROLE_ADMIN.name())
                .orElseThrow(() -> new IllegalStateException(
                        "ROLE_ADMIN is missing; V7 should have created it"));
    }
}
