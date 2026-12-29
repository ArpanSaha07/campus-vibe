package com.campusvibe.auth;

import com.campusvibe.user.UserDTO;

/**
 * @param expiresInSeconds how long the token lasts. A duration rather than a
 *                         time, so a browser with a wrong clock still renews
 *                         when it should.
 */
public record AuthenticationResponse(
        String token,
        long expiresInSeconds,
        UserDTO user
) {}
