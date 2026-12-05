package com.mockmate.backend.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class BusinessException extends ResponseStatusException {

    private final String errorCode;

    public BusinessException(HttpStatus status, String reason, String errorCode) {
        super(status, reason);
        this.errorCode = errorCode;
    }

    public BusinessException(HttpStatus status, String reason) {
        this(status, reason, status.getReasonPhrase().toUpperCase().replace(' ', '_'));
    }

    public String getErrorCode() {
        return errorCode;
    }
}
