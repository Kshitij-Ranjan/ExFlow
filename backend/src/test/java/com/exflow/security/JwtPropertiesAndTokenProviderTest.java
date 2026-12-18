package com.exflow.security;

import com.exflow.config.ClockConfig;
import com.exflow.exception.ExFlowException;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtPropertiesAndTokenProviderTest {

    private static final String VALID_32_BYTE_SECRET = "0123456789abcdef0123456789abcdef";

    @Configuration
    @EnableConfigurationProperties(JwtProperties.class)
    static class JwtPropsTestConfig {
    }

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withUserConfiguration(JwtPropsTestConfig.class);

    @Test
    void contextFailsFastWhenJwtSecretIsMissing() {
        contextRunner.run(ctx -> {
            assertThat(ctx).hasFailed();
            assertThat(ctx.getStartupFailure())
                    .hasRootCauseInstanceOf(IllegalStateException.class)
                    .rootCause()
                    .hasMessageContaining("JWT_SECRET");
        });
    }

    @Test
    void contextFailsFastWhenJwtSecretIsBlank() {
        contextRunner
                .withPropertyValues("exflow.security.jwt.secret=   ")
                .run(ctx -> {
                    assertThat(ctx).hasFailed();
                    assertThat(ctx.getStartupFailure())
                            .hasRootCauseInstanceOf(IllegalStateException.class)
                            .rootCause()
                            .hasMessageContaining("non-blank");
                });
    }

    @Test
    void contextFailsFastWhenJwtSecretIsShorterThan256Bits() {
        contextRunner
                .withPropertyValues("exflow.security.jwt.secret=too-short-secret-under-32bytes")
                .run(ctx -> {
                    assertThat(ctx).hasFailed();
                    assertThat(ctx.getStartupFailure())
                            .hasRootCauseInstanceOf(IllegalStateException.class)
                            .rootCause()
                            .hasMessageContaining("32 bytes (256 bits)");
                });
    }

    @Test
    void directProviderRejectsWeakSecretAndNonPositiveExpiration() {
        Clock utc = new ClockConfig().utcClock();
        JwtProperties shortProps = new JwtProperties();
        shortProps.setSecret("short");

        assertThatThrownBy(() -> new JwtTokenProvider(shortProps, utc))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 bytes");

        JwtProperties badExpProps = new JwtProperties();
        badExpProps.setSecret(VALID_32_BYTE_SECRET);
        badExpProps.setExpirationSeconds(0);

        assertThatThrownBy(() -> new JwtTokenProvider(badExpProps, utc))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("positive");
    }

    @Test
    void generatesValidTokenAndEnforcesUtcClockExpirationAndSignatureChecks() {
        Instant issuedAt = Instant.parse("2026-12-15T18:00:00Z");
        Clock fixedIssueClock = Clock.fixed(issuedAt, ZoneOffset.UTC);

        JwtProperties props = new JwtProperties();
        props.setSecret(VALID_32_BYTE_SECRET);
        props.setExpirationSeconds(600);

        JwtTokenProvider issuer = new JwtTokenProvider(props, fixedIssueClock);
        String token = issuer.generateAccessToken(42L, "owner@exflow.test");

        AuthenticatedOwnerPrincipal parsed = issuer.parseAndValidate(token);
        assertThat(parsed.ownerId()).isEqualTo(42L);
        assertThat(parsed.email()).isEqualTo("owner@exflow.test");

        // Clock advanced past 600s expiration triggers TOKEN_EXPIRED
        Clock expiredClock = Clock.fixed(issuedAt.plusSeconds(601), ZoneOffset.UTC);
        JwtTokenProvider expiredVerifier = new JwtTokenProvider(props, expiredClock);
        assertThatThrownBy(() -> expiredVerifier.parseAndValidate(token))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("TOKEN_EXPIRED");

        // Different signing secret rejects token cleanly
        JwtProperties otherProps = new JwtProperties();
        otherProps.setSecret("fedcba9876543210fedcba9876543210");
        otherProps.setExpirationSeconds(600);
        JwtTokenProvider wrongKeyVerifier = new JwtTokenProvider(otherProps, fixedIssueClock);
        assertThatThrownBy(() -> wrongKeyVerifier.parseAndValidate(token))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_TOKEN");
    }
}
