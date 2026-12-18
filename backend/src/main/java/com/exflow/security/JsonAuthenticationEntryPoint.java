package com.exflow.security;

import com.exflow.exception.ApiErrorResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.Collections;

@Component
public class JsonAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final ObjectMapper objectMapper;
    private final Clock utcClock;

    public JsonAuthenticationEntryPoint(ObjectMapper objectMapper, Clock utcClock) {
        this.objectMapper = objectMapper;
        this.utcClock = utcClock;
    }

    @Override
    public void commence(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException authException
    ) throws IOException {
        Object attrCode = request.getAttribute(JwtAuthenticationFilter.AUTH_ERROR_CODE_ATTR);
        Object attrMessage = request.getAttribute(JwtAuthenticationFilter.AUTH_ERROR_MESSAGE_ATTR);

        String errorCode = attrCode instanceof String s ? s : "UNAUTHORIZED";
        String message = attrMessage instanceof String s ? s : "Authentication is required to access this resource.";

        ApiErrorResponse payload = new ApiErrorResponse(
                Instant.now(utcClock),
                HttpStatus.UNAUTHORIZED.value(),
                errorCode,
                message,
                request.getRequestURI(),
                Collections.emptyList()
        );

        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), payload);
    }
}
