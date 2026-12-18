package com.exflow.security;

import com.exflow.exception.ExFlowException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;

/**
 * Stateless HS256 JWT token issuer and validator built on JJWT 0.11.5 and ExFlow's UTC Clock.
 */
@Component
public class JwtTokenProvider {

    private static final String CLAIM_EMAIL = "email";

    private final SecretKey signingKey;
    private final long expirationSeconds;
    private final Clock utcClock;

    public JwtTokenProvider(JwtProperties properties, Clock utcClock) {
        if (properties == null) {
            throw new IllegalStateException("JwtProperties must not be null.");
        }
        JwtProperties.validateSecret(properties.getSecret());
        if (properties.getExpirationSeconds() <= 0) {
            throw new IllegalStateException("JWT expirationSeconds must be positive.");
        }
        this.signingKey = Keys.hmacShaKeyFor(properties.getSecret().getBytes(StandardCharsets.UTF_8));
        this.expirationSeconds = properties.getExpirationSeconds();
        this.utcClock = utcClock;
    }

    public String generateAccessToken(Long ownerId, String email) {
        if (ownerId == null || email == null || email.isBlank()) {
            throw new IllegalArgumentException("ownerId and email are required to generate JWT.");
        }
        Instant now = Instant.now(utcClock);
        Instant expiresAt = now.plusSeconds(expirationSeconds);

        return Jwts.builder()
                .setSubject(String.valueOf(ownerId))
                .claim(CLAIM_EMAIL, email)
                .setIssuedAt(Date.from(now))
                .setExpiration(Date.from(expiresAt))
                .signWith(signingKey, SignatureAlgorithm.HS256)
                .compact();
    }

    public AuthenticatedOwnerPrincipal parseAndValidate(String token) {
        try {
            Claims claims = Jwts.parserBuilder()
                    .setSigningKey(signingKey)
                    .setClock(() -> Date.from(Instant.now(utcClock)))
                    .build()
                    .parseClaimsJws(token)
                    .getBody();

            String sub = claims.getSubject();
            String email = claims.get(CLAIM_EMAIL, String.class);
            if (sub == null || email == null || email.isBlank()) {
                throw ExFlowException.unauthorized("INVALID_TOKEN", "JWT token is missing required owner claims.");
            }
            Long ownerId = Long.parseLong(sub);
            return new AuthenticatedOwnerPrincipal(ownerId, email);
        } catch (ExpiredJwtException ex) {
            throw ExFlowException.unauthorized("TOKEN_EXPIRED", "Authentication token has expired.");
        } catch (JwtException | IllegalArgumentException ex) {
            throw ExFlowException.unauthorized("INVALID_TOKEN", "Invalid authentication token.");
        }
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }
}
