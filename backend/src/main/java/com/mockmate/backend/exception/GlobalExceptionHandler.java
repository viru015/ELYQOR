package com.mockmate.backend.exception;

import com.mockmate.backend.dto.ErrorDto.ApiError;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.HashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiError> handleBusinessException(BusinessException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build(ex.getErrorCode(), ex.getReason(), HttpStatus.valueOf(ex.getStatusCode().value()), request, ex);
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiError> handleNotFound(ResourceNotFoundException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build(ex.getErrorCode(), ex.getMessage(), org.springframework.http.HttpStatus.NOT_FOUND, request, ex);
    }

    @ExceptionHandler(AccessDeniedBusinessException.class)
    public ResponseEntity<ApiError> handleAccessDenied(AccessDeniedBusinessException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build(ex.getErrorCode(), ex.getMessage(), org.springframework.http.HttpStatus.FORBIDDEN, request, ex);
    }

    @ExceptionHandler(AiServiceException.class)
    public ResponseEntity<ApiError> handleAiService(AiServiceException ex, jakarta.servlet.http.HttpServletRequest request) {
        log.warn("AI service error: {}", ex.getMessage());
        return build(ex.getErrorCode(), ex.getMessage(), org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, request, ex);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ApiError> handleBadCredentials(BadCredentialsException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build("INVALID_CREDENTIALS", "Invalid email or password", org.springframework.http.HttpStatus.UNAUTHORIZED, request, ex);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ApiError> handleAuthenticationException(AuthenticationException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build("INVALID_CREDENTIALS", "Invalid email or password", org.springframework.http.HttpStatus.UNAUTHORIZED, request, ex);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiError> handleSpringAccessDenied(AccessDeniedException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build("ACCESS_DENIED", "Access denied", org.springframework.http.HttpStatus.FORBIDDEN, request, ex);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex, jakarta.servlet.http.HttpServletRequest request) {
        Map<String, String> fields = new HashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            fields.put(error.getField(), error.getDefaultMessage());
        }
        String message = "Validation failed: " + fields;
        return build("VALIDATION_ERROR", message, org.springframework.http.HttpStatus.BAD_REQUEST, request, ex);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build("INVALID_PARAMETER", "Invalid request parameter", org.springframework.http.HttpStatus.BAD_REQUEST, request, ex);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiError> handleIllegalArgument(IllegalArgumentException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build("INVALID_REQUEST", ex.getMessage(), org.springframework.http.HttpStatus.BAD_REQUEST, request, ex);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleUnreadableBody(HttpMessageNotReadableException ex, jakarta.servlet.http.HttpServletRequest request) {
        return build("INVALID_REQUEST", "Malformed request payload", org.springframework.http.HttpStatus.BAD_REQUEST, request, ex);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleGeneric(Exception ex, jakarta.servlet.http.HttpServletRequest request) {
        log.error("Unexpected error", ex);
        return build("INTERNAL_SERVER_ERROR", "An unexpected error occurred", org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR, request, ex);
    }

    private ResponseEntity<ApiError> build(String errorCode, String message, org.springframework.http.HttpStatus status,
                                           jakarta.servlet.http.HttpServletRequest request, Throwable ex) {
        ApiError apiError = new ApiError(errorCode, message, request.getRequestURI());
        return ResponseEntity.status(status).body(apiError);
    }
}
