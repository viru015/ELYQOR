package com.mockmate.backend.exception;

public class AiServiceException extends BusinessException {

    public AiServiceException(String message) {
        super(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, message, "AI_SERVICE_ERROR");
    }

    public AiServiceException(String message, Throwable cause) {
        super(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, message, "AI_SERVICE_ERROR");
        this.initCause(cause);
    }
}
