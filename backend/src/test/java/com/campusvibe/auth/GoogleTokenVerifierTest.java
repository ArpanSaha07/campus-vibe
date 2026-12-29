package com.campusvibe.auth;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class GoogleTokenVerifierTest {

    /** Without dots, Google's parser throws an unchecked exception (BUG-028). */
    @ParameterizedTest
    @ValueSource(strings = {"not-a-real-token", "aaa.bbb.ccc"})
    void aMalformedTokenIsRejectedNotThrown(String token) throws Exception {
        assertThat(new GoogleTokenVerifier("some-client-id").verify(token)).isNull();
    }

    /** A null audience would accept any application's token (BUG-030). */
    @ParameterizedTest
    @ValueSource(strings = {"", "  "})
    void withNoClientIdEverythingIsRejected(String clientId) throws Exception {
        assertThat(new GoogleTokenVerifier(clientId).verify("aaa.bbb.ccc")).isNull();
    }
}
