package com.campusvibe.event;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One Good to know fact, such as {@code Age} and {@code 18 and over, bring ID}. */
@Embeddable
public record EventNote(
        @Column(name = "title", nullable = false) String title,
        @Column(name = "body", nullable = false) String text
) {}
