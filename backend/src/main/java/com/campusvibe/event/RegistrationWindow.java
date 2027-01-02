package com.campusvibe.event;

import com.campusvibe.exception.RequestValidationException;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * When people can register for an event, or buy its tickets. The frontend's
 * {@code registrationOf} agrees.
 *
 * @param opensAt  null when it is open from the start
 * @param closesAt null when it is open until the event is over
 */
public record RegistrationWindow(Instant opensAt, Instant closesAt) {

    /** Where every event takes place. */
    private static final ZoneId ZONE = ZoneId.of("America/Toronto");
    private static final DateTimeFormatter DAY_AND_TIME =
            DateTimeFormatter.ofPattern("EEE MMM d, h:mm a", Locale.US).withZone(ZONE);

    public boolean opensAfter(Instant now) {
        return opensAt != null && opensAt.isAfter(now);
    }

    public boolean closedBy(Instant now) {
        return closesAt != null && !closesAt.isAfter(now);
    }

    /** Refuses a spot on CampusVibe before registration opens and once it has closed. */
    public void requireOpen(Instant now) {
        if (opensAfter(now)) {
            throw new RequestValidationException("Registration opens " + DAY_AND_TIME.format(opensAt) + ".");
        }
        if (closedBy(now)) throw new RequestValidationException("Registration is closed.");
    }

    void requireValid(Instant eventEnd) {
        if (opensAt != null && closesAt != null && !closesAt.isAfter(opensAt)) {
            throw new RequestValidationException("Registration must close after it opens");
        }
        requireOpensBefore(eventEnd);
        if (closesAt != null && closesAt.isAfter(eventEnd)) {
            throw new RequestValidationException("Registration must close before the event ends");
        }
    }

    /** All that another date of a repeating event needs: closing after its end changes nothing. */
    void requireOpensBefore(Instant eventEnd) {
        if (opensAt != null && !opensAt.isBefore(eventEnd)) {
            throw new RequestValidationException("Registration would open after the event on "
                    + DAY_AND_TIME.format(eventEnd) + " is over");
        }
    }

    /** The same clock times, that many days later. */
    RegistrationWindow plusDays(long days) {
        return new RegistrationWindow(plusDays(opensAt, days), plusDays(closesAt, days));
    }

    private static Instant plusDays(Instant at, long days) {
        return at == null ? null : at.atZone(ZONE).plusDays(days).toInstant();
    }
}
