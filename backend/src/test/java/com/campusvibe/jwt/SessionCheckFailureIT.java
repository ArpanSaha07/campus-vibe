package com.campusvibe.jwt;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import com.campusvibe.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

/**
 * A token the server could not check is not a token it refused (BUG-072).
 *
 * <p>The frontend deletes the login on a 401 or 403, so a database failure must
 * not look like one. On a real port because the 403 came from Tomcat's second
 * dispatch, to {@code /error}, which MockMvc never makes.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class SessionCheckFailureIT extends AbstractIntegrationTest {

    @LocalServerPort
    private int port;

    @MockitoSpyBean
    private UserRepository users;

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void databaseFailureWhileCheckingTheTokenIsA500() throws Exception {
        User user = createUser("Alice", "alice@campus.com", "password123", RoleName.ROLE_USER);
        String bearer = bearer(user);
        doThrow(new DataAccessResourceFailureException("connection refused to db-host"))
                .when(users).findById(any());

        HttpResponse<String> response = get("/api/v1/users/me", bearer);

        assertThat(response.statusCode()).isEqualTo(500);
        assertThat(response.body()).doesNotContain("trace", "at com.campusvibe");
    }

    @Test
    void aRefusedTokenIsStillA403() throws Exception {
        assertThat(get("/api/v1/users/me", "Bearer a.b.c").statusCode()).isEqualTo(403);
    }

    @Test
    void theErrorPageItselfIsNotOpenedToCallers() throws Exception {
        assertThat(get("/error", "Bearer a.b.c").statusCode()).isEqualTo(403);
    }

    private HttpResponse<String> get(String path, String bearer) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Authorization", bearer).build(), HttpResponse.BodyHandlers.ofString());
    }
}
