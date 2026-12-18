package com.exflow.exception;

import com.exflow.validation.SupportedBaseCurrency;
import com.exflow.validation.SupportedTransactionCurrency;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.lang.annotation.Annotation;
import java.time.Clock;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private final Clock utcClock;

    public GlobalExceptionHandler(Clock utcClock) {
        this.utcClock = utcClock;
    }

    @ExceptionHandler(ExFlowException.class)
    public ResponseEntity<ApiErrorResponse> handleExFlowException(
            ExFlowException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(ex.getStatus()).body(new ApiErrorResponse(
                Instant.now(utcClock),
                ex.getStatus().value(),
                ex.getErrorCode(),
                ex.getMessage(),
                request.getRequestURI(),
                ex.getFieldErrors()
        ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiErrorResponse> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex,
            HttpServletRequest request
    ) {
        List<FieldError> bindingFieldErrors = ex.getBindingResult().getFieldErrors();
        List<ApiErrorResponse.FieldErrorDetail> fieldErrors = bindingFieldErrors
                .stream()
                .map(err -> new ApiErrorResponse.FieldErrorDetail(
                        err.getField(),
                        err.getDefaultMessage() != null ? err.getDefaultMessage() : "Invalid value"
                ))
                .toList();

        boolean hasObjectErrors = !ex.getBindingResult().getGlobalErrors().isEmpty();
        List<String> constraintCodes = bindingFieldErrors.stream()
                .map(this::resolveFieldErrorCode)
                .toList();

        String errorCode = (!hasObjectErrors)
                ? resolveValidationErrorCode(constraintCodes)
                : "VALIDATION_ERROR";
        String message = resolveValidationMessage(errorCode, "Request validation failed.");

        return ResponseEntity.badRequest().body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.BAD_REQUEST.value(),
                errorCode,
                message,
                request.getRequestURI(),
                fieldErrors
        ));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiErrorResponse> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest request
    ) {
        var violations = ex.getConstraintViolations();
        List<ApiErrorResponse.FieldErrorDetail> fieldErrors = violations
                .stream()
                .map(violation -> new ApiErrorResponse.FieldErrorDetail(
                        extractLeafFieldName(violation.getPropertyPath().toString()),
                        violation.getMessage()
                ))
                .toList();

        List<String> constraintCodes = violations.stream()
                .map(this::resolveViolationErrorCode)
                .toList();

        String errorCode = resolveValidationErrorCode(constraintCodes);
        String message = resolveValidationMessage(errorCode, "Request parameter validation failed.");

        return ResponseEntity.badRequest().body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.BAD_REQUEST.value(),
                errorCode,
                message,
                request.getRequestURI(),
                fieldErrors
        ));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiErrorResponse> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request
    ) {
        String field = ex.getName();
        return ResponseEntity.badRequest().body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.BAD_REQUEST.value(),
                "VALIDATION_ERROR",
                "Invalid parameter value for '" + field + "'.",
                request.getRequestURI(),
                List.of(new ApiErrorResponse.FieldErrorDetail(field, "Invalid format or unsupported value."))
        ));
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiErrorResponse> handleMissingParam(
            MissingServletRequestParameterException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest().body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.BAD_REQUEST.value(),
                "VALIDATION_ERROR",
                "Required request parameter '" + ex.getParameterName() + "' is missing.",
                request.getRequestURI(),
                List.of(new ApiErrorResponse.FieldErrorDetail(ex.getParameterName(), "Parameter is required."))
        ));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleUnreadableBody(
            HttpMessageNotReadableException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest().body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.BAD_REQUEST.value(),
                "MALFORMED_REQUEST",
                "Malformed JSON request body or invalid field format.",
                request.getRequestURI(),
                Collections.emptyList()
        ));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiErrorResponse> handleNoResourceFound(
            NoResourceFoundException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.NOT_FOUND.value(),
                "RESOURCE_NOT_FOUND",
                "The requested resource was not found.",
                request.getRequestURI(),
                Collections.emptyList()
        ));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiErrorResponse> handleMethodNotSupported(
            HttpRequestMethodNotSupportedException ex,
            HttpServletRequest request
    ) {
        String method = ex.getMethod() != null ? ex.getMethod() : "UNKNOWN";
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.METHOD_NOT_ALLOWED.value(),
                "METHOD_NOT_ALLOWED",
                "HTTP method '" + method + "' is not supported for this endpoint.",
                request.getRequestURI(),
                Collections.emptyList()
        ));
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ApiErrorResponse> handleMediaTypeNotSupported(
            HttpMediaTypeNotSupportedException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE).body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.UNSUPPORTED_MEDIA_TYPE.value(),
                "UNSUPPORTED_MEDIA_TYPE",
                "Unsupported content media type.",
                request.getRequestURI(),
                Collections.emptyList()
        ));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnhandledException(
            Exception ex,
            HttpServletRequest request
    ) {
        log.error("Unhandled exception at {}: {}", request.getRequestURI(), ex.getMessage(), ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.INTERNAL_SERVER_ERROR.value(),
                "INTERNAL_SERVER_ERROR",
                "An unexpected error occurred.",
                request.getRequestURI(),
                Collections.emptyList()
        ));
    }

    private String resolveFieldErrorCode(FieldError fieldError) {
        if (fieldError.contains(ConstraintViolation.class)) {
            return resolveViolationErrorCode(fieldError.unwrap(ConstraintViolation.class));
        }
        return "VALIDATION_ERROR";
    }

    private String resolveViolationErrorCode(ConstraintViolation<?> violation) {
        Annotation annotation = violation.getConstraintDescriptor().getAnnotation();
        if (annotation instanceof SupportedBaseCurrency baseAnn) {
            return baseAnn.errorCode();
        }
        if (annotation instanceof SupportedTransactionCurrency txAnn) {
            return txAnn.errorCode();
        }
        return "VALIDATION_ERROR";
    }

    private String resolveValidationErrorCode(List<String> constraintCodes) {
        if (constraintCodes.isEmpty()) {
            return "VALIDATION_ERROR";
        }
        Set<String> distinct = new LinkedHashSet<>(constraintCodes);
        if (distinct.size() == 1) {
            String singleCode = distinct.iterator().next();
            if (!"VALIDATION_ERROR".equals(singleCode)) {
                return singleCode;
            }
        }
        return "VALIDATION_ERROR";
    }

    private String resolveValidationMessage(String errorCode, String defaultMessage) {
        return switch (errorCode) {
            case "UNSUPPORTED_BASE_CURRENCY" -> "Unsupported business base currency.";
            case "UNSUPPORTED_DISPLAY_CURRENCY" -> "Unsupported display currency.";
            case "UNSUPPORTED_TRANSACTION_CURRENCY" -> "Unsupported ISO 4217 transaction currency.";
            default -> defaultMessage;
        };
    }

    private String extractLeafFieldName(String path) {
        if (path == null || path.isBlank()) {
            return "parameter";
        }
        int lastDot = path.lastIndexOf('.');
        return lastDot >= 0 && lastDot < path.length() - 1 ? path.substring(lastDot + 1) : path;
    }
}
