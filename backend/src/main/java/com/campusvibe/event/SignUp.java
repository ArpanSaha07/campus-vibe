package com.campusvibe.event;

import java.util.regex.Pattern;

/** Where a student signs up for an event. The frontend's {@code signUpOf} agrees. */
public enum SignUp {
    /** On CampusVibe, which counts the spots. */
    HERE,
    /** A free event, on a form of the club's own. */
    REGISTRATION,
    /** A paid event, on the site that sells its tickets. */
    TICKET;

    private static final Pattern FREE = Pattern.compile("(?i)free|\\$?\\s*0+([.,]0+)?\\s*\\$?");

    /** @param link the event's {@code ticketUrl}, which holds either kind of page */
    public static SignUp of(String link, String price) {
        if (link == null || link.isBlank()) return HERE;
        return price != null && FREE.matcher(price.trim()).matches() ? REGISTRATION : TICKET;
    }
}
