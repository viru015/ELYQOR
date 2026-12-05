package com.mockmate.backend.exception;

public class ResourceNotFoundException extends BusinessException {

    public ResourceNotFoundException(String resource, String field, Object value) {
        super(org.springframework.http.HttpStatus.NOT_FOUND,
                String.format("%s not found with %s: %s", resource, field, value),
                "RESOURCE_NOT_FOUND");
    }

    public ResourceNotFoundException(String message) {
        super(org.springframework.http.HttpStatus.NOT_FOUND, message, "RESOURCE_NOT_FOUND");
    }
}
