package com.campusvibe.event;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SignUpTest {

    @Test
    void thePriceSaysWhatTheLinkIsFor() {
        assertThat(SignUp.of(null, "Free")).isEqualTo(SignUp.HERE);
        assertThat(SignUp.of("https://forms.gle/a", "Free")).isEqualTo(SignUp.REGISTRATION);
        assertThat(SignUp.of("https://forms.gle/a", "$0.00")).isEqualTo(SignUp.REGISTRATION);
        assertThat(SignUp.of("https://showpass.com/a", "$10")).isEqualTo(SignUp.TICKET);
        assertThat(SignUp.of("https://showpass.com/a", "Free for members, $5")).isEqualTo(SignUp.TICKET);
        assertThat(SignUp.of("https://showpass.com/a", null)).isEqualTo(SignUp.TICKET);
    }
}
