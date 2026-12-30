package com.campusvibe.user;

import com.campusvibe.s3.MediaCleanup;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

	private final UserService userService;
	private final AccountClosureService closureService;
	private final MediaCleanup mediaCleanup;

	public UserController(UserService userService, AccountClosureService closureService,
	                      MediaCleanup mediaCleanup) {
		this.userService = userService;
		this.closureService = closureService;
		this.mediaCleanup = mediaCleanup;
	}

	@GetMapping("/me")
	public UserDTO me(Authentication authentication) {
		return userService.getMe(authentication);
	}

	// Returns the updated account so the caller can put it straight back into
	// its auth state -- otherwise the navbar keeps showing the old name until
	// something else happens to refetch.
	@PatchMapping("/me")
	public UserDTO updateMe(Authentication authentication,
	                        @Valid @RequestBody UserUpdateRequest request) {
		return userService.updateMe(authentication, request);
	}

	/** Closes the account for good. 400 with what to do first, if it cannot be closed yet. */
	@DeleteMapping("/me")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void closeMe(@AuthenticationPrincipal User user) {
		mediaCleanup.delete(closureService.close(user.getId()));
	}
}
