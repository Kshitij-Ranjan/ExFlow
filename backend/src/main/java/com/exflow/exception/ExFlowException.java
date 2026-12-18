package com.exflow.exception;

import org.springframework.http.HttpStatus;

import java.util.Collections;
import java.util.List;

public class ExFlowException extends RuntimeException {

    private final HttpStatus status;
    private final String errorCode;
    private final List<ApiErrorResponse.FieldErrorDetail> fieldErrors;

    public ExFlowException(HttpStatus status, String errorCode, String message) {
        this(status, errorCode, message, Collections.emptyList());
    }

    public ExFlowException(
            HttpStatus status,
            String errorCode,
            String message,
            List<ApiErrorResponse.FieldErrorDetail> fieldErrors
    ) {
        super(message);
        this.status = status;
        this.errorCode = errorCode;
        this.fieldErrors = fieldErrors == null ? Collections.emptyList() : List.copyOf(fieldErrors);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public List<ApiErrorResponse.FieldErrorDetail> getFieldErrors() {
        return fieldErrors;
    }

    public static ExFlowException badRequest(String errorCode, String message) {
        return new ExFlowException(HttpStatus.BAD_REQUEST, errorCode, message);
    }

    public static ExFlowException badRequest(
            String errorCode,
            String message,
            List<ApiErrorResponse.FieldErrorDetail> fieldErrors
    ) {
        return new ExFlowException(HttpStatus.BAD_REQUEST, errorCode, message, fieldErrors);
    }

    public static ExFlowException unauthorized(String errorCode, String message) {
        return new ExFlowException(HttpStatus.UNAUTHORIZED, errorCode, message);
    }

    public static ExFlowException forbidden(String errorCode, String message) {
        return new ExFlowException(HttpStatus.FORBIDDEN, errorCode, message);
    }

    public static ExFlowException notFound(String errorCode, String message) {
        return new ExFlowException(HttpStatus.NOT_FOUND, errorCode, message);
    }

    public static ExFlowException conflict(String errorCode, String message) {
        return new ExFlowException(HttpStatus.CONFLICT, errorCode, message);
    }

    public static ExFlowException preconditionFailed(String errorCode, String message) {
        return new ExFlowException(HttpStatus.PRECONDITION_FAILED, errorCode, message);
    }
}
