package com.mockmate.backend.exception;

public class AccessDeniedBusinessException extends BusinessException {

    public AccessDeniedBusinessException(String message) {
        super(org.springframework.http.HttpStatus.FORBIDDEN, message, "ACCESS_DENIED");
    }
}
