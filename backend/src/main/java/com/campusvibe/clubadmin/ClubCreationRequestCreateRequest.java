package com.campusvibe.clubadmin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * An ordinary user proposing a club.
 *
 * <p><strong>No images here:</strong> the logo and photos follow in calls of
 * their own ({@code POST /{id}/logo} and {@code /{id}/images}), as they do for a
 * club, so one photo that is refused does not lose the whole proposal.
 *
 * <p>This once said <em>text only</em> and meant it: the contact links were
 * dropped too, so a club born by proposal reached its public page with an empty
 * contact block. They are carried here now, and onto the club at approval. See
 * the amendments to ADR-004.
 *
 * <p>Mirrors {@code ClubCreateRequest} plus {@code message} and
 * {@code socialLinks}. Adding a field to one and not the other is the
 * duplication ADR-005 accepts and names as the first thing to check when the
 * club model grows — and dropping the links was exactly that, caught by a human
 * reading the form rather than by anything in the build.
 */
public record ClubCreationRequestCreateRequest(
        @NotBlank @Size(max = 255) String id,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 1000) String description,
        String category,
        List<String> interests,
        @Size(max = 2000) String message,
        /**
         * The six contact values as a JSON string, the shape
         * {@code clubs.social_links} already uses. Optional on this path, unlike
         * the admin form where the contact email is required: a student
         * proposing a club may not have an address for it yet.
         * {@code ClubSocialLinks.normalise} both validates and re-serialises it.
         *
         * <p>The cap matches {@code ClubSocialLinks.MAX_JSON_LENGTH} and moved
         * with it when the two 2026-09-16 keys landed. A lower one here would
         * refuse the payload before the validator could name the field at
         * fault, which is the worse of the two errors.
         */
        @Size(max = 3500) String socialLinks,
        /** Asks to be under Featured clubs on the homepage. Omitted is false. */
        Boolean featured
) {}
