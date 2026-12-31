package com.campusvibe.places;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PlaceSuggestionsIT extends AbstractIntegrationTest {

    @Test
    void onlyTheClubsTeamMayAsk() throws Exception {
        User owner = createUser("Olive", "olive@campus.com", RoleName.ROLE_USER);
        makeClubOwner(createClub("salsa", "Salsa Club"), owner);
        User rival = createUser("Rival", "rival@campus.com", RoleName.ROLE_USER);
        makeClubOwner(createClub("tango", "Tango Club"), rival);
        String url = "/api/v1/places/suggestions?q=trottier&clubId=salsa";

        // No key under test, which is an empty list and not an error.
        mockMvc.perform(get(url).header("Authorization", bearer(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get(url).header("Authorization", bearer(rival))).andExpect(status().isForbidden());
        assertThat(mockMvc.perform(get(url)).andReturn().getResponse().getStatus()).isIn(401, 403);
        mockMvc.perform(get(url.replace("trottier", "a".repeat(201))).header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest());
    }
}
