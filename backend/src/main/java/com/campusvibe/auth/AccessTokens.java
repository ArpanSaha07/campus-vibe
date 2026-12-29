package com.campusvibe.auth;

import com.campusvibe.auth.session.AuthSession;
import com.campusvibe.jwt.JWTUtil;
import com.campusvibe.user.User;
import com.campusvibe.user.UserDTOMapper;
import org.springframework.stereotype.Component;

/** The one place an access token is created, always on behalf of a session. */
@Component
public class AccessTokens {

    private final JWTUtil jwtUtil;
    private final UserDTOMapper userDTOMapper;

    public AccessTokens(JWTUtil jwtUtil, UserDTOMapper userDTOMapper) {
        this.jwtUtil = jwtUtil;
        this.userDTOMapper = userDTOMapper;
    }

    public AuthenticationResponse issueFor(AuthSession session) {
        User user = session.getUser();
        return new AuthenticationResponse(
                jwtUtil.issueToken(user.getId(), user.getEmail(), user.getRoleNames(), session.getId()),
                JWTUtil.LIFETIME.toSeconds(),
                userDTOMapper.apply(user));
    }
}
