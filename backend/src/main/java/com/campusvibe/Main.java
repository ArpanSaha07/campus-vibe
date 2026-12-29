package com.campusvibe;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

// Without the exclusion Boot invents a user with a generated password, because
// nothing here signs in by username (ADR-031).
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class Main {

	public static void main(String[] args) {
		SpringApplication.run(Main.class, args);
	}

}
