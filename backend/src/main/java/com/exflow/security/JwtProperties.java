package com.exflow.security;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.charset.StandardCharsets;

@ConfigurationProperties(prefix = "exflow.security.jwt")
public class JwtProperties {

    public static final int MIN_SECRET_BYTES = 32; // 256 bits minimum for HS256

    private String secret;
    private long expirationSeconds = 86400;

    @PostConstruct
    public void validate() {
        validateSecret(secret);
        if (expirationSeconds <= 0) {
            throw new IllegalStateException(
                    "Invalid configuration: exflow.security.jwt.expiration-seconds must be positive."
            );
        }
    }

    public static void validateSecret(String candidateSecret) {
        if (candidateSecret == null || candidateSecret.isBlank()) {
            throw new IllegalStateException(
                    "Invalid configuration: JWT_SECRET (exflow.security.jwt.secret) must be configured and non-blank."
            );
        }
        byte[] keyBytes = candidateSecret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "Invalid configuration: JWT_SECRET must be at least "
                            + MIN_SECRET_BYTES + " bytes (256 bits) for HS256 signing."
            );
        }
    }

    public String getSecret() {
        return secret;
    }

    public void setSecret(String secret) {
        this.secret = secret;
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }

    public void setExpirationSeconds(long expirationSeconds) {
        this.expirationSeconds = expirationSeconds;
    }
}
