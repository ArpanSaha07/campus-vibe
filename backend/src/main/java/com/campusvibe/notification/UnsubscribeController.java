package com.campusvibe.notification;

import com.campusvibe.exception.RequestValidationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Turns one kind of email off, signed out.
 *
 * <p>Called by the page behind the footer link, and by mail apps themselves when
 * someone presses their Unsubscribe button (RFC 8058, one-click). POST only:
 * mail scanners open every link in a message, and a GET would let them
 * unsubscribe people.
 */
@RestController
public class UnsubscribeController {

    private final UnsubscribeTokens tokens;
    private final EmailDeliveries deliveries;

    public UnsubscribeController(UnsubscribeTokens tokens, EmailDeliveries deliveries) {
        this.tokens = tokens;
        this.deliveries = deliveries;
    }

    @PostMapping("/api/v1/email/unsubscribe")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(@RequestParam String token) {
        UnsubscribeTokens.Target target = tokens.read(token).orElseThrow(
                () -> new RequestValidationException("This unsubscribe link is not complete."));
        deliveries.switchOff(target.userId(), target.kind());
    }
}
