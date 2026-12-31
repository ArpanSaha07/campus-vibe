package com.campusvibe.exception;

import com.campusvibe.ai.AiServiceUnavailableException;
import com.campusvibe.auth.AdminMustUseGoogleException;
import com.campusvibe.auth.EmailNotVerifiedException;
import com.campusvibe.auth.SignInUnavailableException;
import com.campusvibe.common.Logs;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.time.LocalDateTime;

/**
 * Maps exceptions to the {@link ApiError} the API answers with.
 *
 * <p>Every handler has a distinct name rather than thirteen overloads of
 * {@code handleException}. Spring dispatches on the {@code @ExceptionHandler}
 * annotation, never on the parameter type, so the overloading bought nothing and
 * cost two things: a reader had to match brace to signature to see which one ran,
 * and a stack trace named {@code handleException} thirteen times over.
 *
 * <p><b>A handler a streaming endpoint can reach must preset its content type</b>
 * ({@link #json}). The planner's message endpoint is asked for
 * {@code Accept: text/event-stream}, and an {@code ApiError} negotiated against
 * that header finds no JSON writer: Spring gives up on the handler and the
 * refusal leaves as a 500 with no body. A preset {@code Content-Type} skips
 * negotiation. The 400 and 404 used to survive only because their exceptions
 * carry {@code @ResponseStatus}, which a fallback resolver honours without a
 * body.
 */
@ControllerAdvice
public class DefaultExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(DefaultExceptionHandler.class);

    @Value("${spring.servlet.multipart.max-file-size}")
    private String maxFileSize;

    @Value("${spring.servlet.multipart.max-request-size}")
    private String maxRequestSize;

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiError> handleResourceNotFound(ResourceNotFoundException e,
                                                           HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.NOT_FOUND.value(),
                LocalDateTime.now()
        );

        return json(HttpStatus.NOT_FOUND, apiError);
    }

    @ExceptionHandler(InsufficientAuthenticationException.class)
    public ResponseEntity<ApiError> handleInsufficientAuthentication(InsufficientAuthenticationException e,
                                                                     HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.FORBIDDEN.value(),
                LocalDateTime.now()
        );

        // Preset like the others: the planner's stream request with an expired
        // token arrives here, and left as a bodiless 500 (BUG-081).
        return json(HttpStatus.FORBIDDEN, apiError);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ApiError> handleBadCredentials(BadCredentialsException e,
                                                         HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.UNAUTHORIZED.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.UNAUTHORIZED);
    }

    // Without this, the generic Exception handler below would turn method-security
    // denials (@PreAuthorize) into 500s instead of 403s. No exception parameter:
    // the message is a fixed string, so there is nothing to read off the
    // exception, and Spring takes the type from the annotation.
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiError> handleAccessDenied(HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                "Access denied",
                HttpStatus.FORBIDDEN.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.FORBIDDEN);
    }

    @ExceptionHandler(DuplicateResourceException.class)
    public ResponseEntity<ApiError> handleDuplicateResource(DuplicateResourceException e,
                                                            HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.CONFLICT.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.CONFLICT);
    }

    /** A body that is not JSON, or holds a value its field cannot be. */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleUnreadableBody(HttpServletRequest request) {
        return json(HttpStatus.BAD_REQUEST, new ApiError(
                request.getRequestURI(),
                "The request could not be read.",
                HttpStatus.BAD_REQUEST.value(),
                LocalDateTime.now()
        ));
    }

    @ExceptionHandler(RequestValidationException.class)
    public ResponseEntity<ApiError> handleRequestValidation(RequestValidationException e,
                                                            HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.BAD_REQUEST.value(),
                LocalDateTime.now()
        );

        return json(HttpStatus.BAD_REQUEST, apiError);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleMethodArgumentNotValid(MethodArgumentNotValidException e,
                                                                 HttpServletRequest request) {
        String message = e.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + " " + err.getDefaultMessage())
                .findFirst()
                .orElse("Validation failed");
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                message,
                HttpStatus.BAD_REQUEST.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.BAD_REQUEST);
    }

    // A path variable that cannot be converted — /api/v1/events/dance-party for
    // a Long id — is a malformed request, not a server fault. Without this the
    // catch-all below answered 500, which told the caller we had broken when in
    // fact they had asked for something that could never name a resource.
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException e,
                                                       HttpServletRequest request) {
        // Deliberately does not echo e.getMessage(): it names the target Java
        // type and the controller parameter, which is internal detail.
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                "Invalid value for '%s'".formatted(e.getName()),
                HttpStatus.BAD_REQUEST.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.BAD_REQUEST);
    }

    // An upload over the multipart caps in application.yml. Without this it fell
    // through to the catch-all and answered 500 -- reachable by any phone photo
    // once the per-file cap went to 5MB (BUG-039). Spring's exception does not
    // say which of the two caps was hit (Tomcat reports -1), so the sentence
    // names both, read from the same properties that enforce them. The type is
    // named on the annotation rather than taken as a parameter, since nothing
    // here reads the exception (CodeQL java/unused-parameter, alert 53).
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiError> handleMaxUploadSize(HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                "Each image must be %s or smaller, and one upload no more than %s in total"
                        .formatted(maxFileSize, maxRequestSize),
                HttpStatus.CONTENT_TOO_LARGE.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.CONTENT_TOO_LARGE);
    }

    @ExceptionHandler(AdminMustUseGoogleException.class)
    public ResponseEntity<ApiError> handleAdminMustUseGoogle(AdminMustUseGoogleException e,
                                                             HttpServletRequest request) {
        return json(HttpStatus.FORBIDDEN, new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.FORBIDDEN.value(),
                LocalDateTime.now()
        ));
    }

    @ExceptionHandler(SignInUnavailableException.class)
    public ResponseEntity<ApiError> handleSignInUnavailable(SignInUnavailableException e,
                                                            HttpServletRequest request) {
        return json(HttpStatus.SERVICE_UNAVAILABLE, new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.SERVICE_UNAVAILABLE.value(),
                LocalDateTime.now()
        ));
    }

    // Signed in, but the address was never proven. 403 with its own message,
    // because the person can act on it.
    @ExceptionHandler(EmailNotVerifiedException.class)
    public ResponseEntity<ApiError> handleEmailNotVerified(EmailNotVerifiedException e,
                                                           HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.FORBIDDEN.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.FORBIDDEN);
    }

    // A rate limit. Retry-After says how long to wait.
    @ExceptionHandler(TooManyAttemptsException.class)
    public ResponseEntity<ApiError> handleTooManyAttempts(TooManyAttemptsException e,
                                                          HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.TOO_MANY_REQUESTS.value(),
                LocalDateTime.now()
        );

        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header("Retry-After", String.valueOf(e.getRetryAfterSeconds()))
                .contentType(MediaType.APPLICATION_JSON)
                .body(apiError);
    }

    // A generative feature with no provider key. 503 rather than 500: nothing
    // is broken, the feature is switched off, and the planner page shows its
    // unavailable state for exactly this status.
    @ExceptionHandler(AiServiceUnavailableException.class)
    public ResponseEntity<ApiError> handleAiServiceUnavailable(AiServiceUnavailableException e,
                                                               HttpServletRequest request) {
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                e.getMessage(),
                HttpStatus.SERVICE_UNAVAILABLE.value(),
                LocalDateTime.now()
        );

        return json(HttpStatus.SERVICE_UNAVAILABLE, apiError);
    }

    // Constraints on @RequestParam / @PathVariable (a @Validated controller)
    // surface as this rather than MethodArgumentNotValidException, which only
    // covers @Valid request bodies. Without this entry the catch-all below
    // answered 500 for an ordinary malformed query parameter.
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiError> handleConstraintViolation(ConstraintViolationException e,
                                                              HttpServletRequest request) {
        String message = e.getConstraintViolations().stream()
                .findFirst()
                .map(v -> {
                    String path = v.getPropertyPath().toString();
                    String field = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : path;
                    return field + " " + v.getMessage();
                })
                .orElse("Validation failed");
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                message,
                HttpStatus.BAD_REQUEST.value(),
                LocalDateTime.now()
        );

        return new ResponseEntity<>(apiError, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception e,
                                                     HttpServletRequest request) {
        // Logged in full, returned as a fixed string. Echoing e.getMessage()
        // handed internal detail to the caller for every exception nothing above
        // maps — a JVM helpful-NPE naming a private field and its type is the
        // example that prompted this (BUG-029). Anything a client legitimately
        // needs to act on deserves its own handler and its own status.
        //
        // The URI is scrubbed first: this is the line someone reads when working
        // out what went wrong, so it is the last one that should be forgeable by
        // the caller who caused it.
        log.error("Unhandled exception for {} {}",
                Logs.safe(request.getMethod()), Logs.safe(request.getRequestURI()), e);
        ApiError apiError = new ApiError(
                request.getRequestURI(),
                "Something went wrong. Please try again.",
                HttpStatus.INTERNAL_SERVER_ERROR.value(),
                LocalDateTime.now()
        );

        return json(HttpStatus.INTERNAL_SERVER_ERROR, apiError);
    }

    /** An ApiError with its content type preset, so no Accept header can refuse it (see the class comment). */
    private static ResponseEntity<ApiError> json(HttpStatus status, ApiError apiError) {
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON).body(apiError);
    }

}
