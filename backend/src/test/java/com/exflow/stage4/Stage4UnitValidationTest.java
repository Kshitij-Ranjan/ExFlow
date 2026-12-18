package com.exflow.stage4;

import com.exflow.auth.LoginRequest;
import com.exflow.auth.RegisterRequest;
import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.UpdateDisplayCurrencyRequest;
import com.exflow.onboarding.BusinessOnboardingRequest;
import com.exflow.owner.Owner;
import com.exflow.owner.OwnerMapper;
import com.exflow.owner.OwnerProfileResponse;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class Stage4UnitValidationTest {

    @Test
    void validatesRegistrationLoginOnboardingAndDisplayCurrencyDtos() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();

            assertThat(validator.validate(new RegisterRequest(
                    "Aarav Mehta", "aarav@mehtatraders.example", "StrongPass123"
            ))).isEmpty();
            assertThat(validator.validate(new RegisterRequest(
                    " ", "not-an-email", "short"
            ))).hasSize(3);

            assertThat(validator.validate(new LoginRequest("aarav@mehtatraders.example", "secret"))).isEmpty();
            assertThat(validator.validate(new LoginRequest("bad-email", ""))).hasSize(2);

            assertThat(validator.validate(new BusinessOnboardingRequest(
                    "Mehta Traders", "Wholesale", "Jaipur", "INR",
                    new BigDecimal("-50000.00"), LocalDate.of(2026, 12, 1)
            ))).isEmpty();

            assertThat(validator.validate(new BusinessOnboardingRequest(
                    "Mehta Traders", "Wholesale", "Jaipur", "JPY",
                    new BigDecimal("1000"), LocalDate.of(2026, 12, 1)
            ))).hasSize(1);

            assertThat(validator.validate(new UpdateDisplayCurrencyRequest("USD"))).isEmpty();
            assertThat(validator.validate(new UpdateDisplayCurrencyRequest("XYZ"))).hasSize(1);
        }
    }

    @Test
    void normalizesOnboardingStringsBeforeValidationAndEnforcesTrimmedBoundaries() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();

            // Padded strings are trimmed on record construction
            BusinessOnboardingRequest padded = new BusinessOnboardingRequest(
                    "  Mehta Wholesale Traders  ",
                    "  Wholesale & Distribution  ",
                    "  Jaipur, India  ",
                    "INR",
                    new BigDecimal("25000.00"),
                    LocalDate.of(2026, 12, 1)
            );
            assertThat(padded.businessName()).isEqualTo("Mehta Wholesale Traders");
            assertThat(padded.businessType()).isEqualTo("Wholesale & Distribution");
            assertThat(padded.location()).isEqualTo("Jaipur, India");
            assertThat(validator.validate(padded)).isEmpty();

            // Whitespace-only values trim to blank and fail @NotBlank cleanly
            BusinessOnboardingRequest whitespaceOnly = new BusinessOnboardingRequest(
                    "   ", "\t ", " \n ", "INR",
                    BigDecimal.ZERO, LocalDate.of(2026, 12, 1)
            );
            assertThat(whitespaceOnly.businessName()).isEmpty();
            assertThat(validator.validate(whitespaceOnly)).hasSize(3);

            // Padded exact max boundaries pass after normalization
            BusinessOnboardingRequest maxBoundary = new BusinessOnboardingRequest(
                    "  " + "B".repeat(150) + "  ",
                    " " + "T".repeat(80) + " ",
                    "  " + "L".repeat(150) + "  ",
                    "USD",
                    BigDecimal.ZERO,
                    LocalDate.of(2026, 12, 1)
            );
            assertThat(validator.validate(maxBoundary)).isEmpty();

            // Over-limit normalized lengths fail @Size
            BusinessOnboardingRequest overLimit = new BusinessOnboardingRequest(
                    " " + "B".repeat(151) + " ",
                    " " + "T".repeat(81) + " ",
                    " " + "L".repeat(151) + " ",
                    "USD",
                    BigDecimal.ZERO,
                    LocalDate.of(2026, 12, 1)
            );
            assertThat(validator.validate(overLimit)).hasSize(3);
        }
    }

    @Test
    void bcryptEncoderHashesPasswordsSecurelyWithoutPlaintext() {
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        String hash = encoder.encode("ExFlowSecure#2026");

        assertThat(hash).startsWith("$2a$").isNotEqualTo("ExFlowSecure#2026");
        assertThat(encoder.matches("ExFlowSecure#2026", hash)).isTrue();
        assertThat(encoder.matches("WrongPassword", hash)).isFalse();
    }

    @Test
    void ownerMapperHandlesPreAndPostOnboardingStates() {
        OwnerMapper mapper = new OwnerMapper();
        Instant now = Instant.parse("2026-12-15T18:00:00Z");
        Owner owner = new Owner("Aarav Mehta", "aarav@exflow.test", "$2a$10$hash", now);

        OwnerProfileResponse pre = mapper.toProfileResponse(owner, Optional.empty(), Optional.empty());
        assertThat(pre.onboarded()).isFalse();
        assertThat(pre.business()).isNull();

        Business biz = new Business(owner, "Mehta Wholesale", "Wholesale", "Jaipur", now);
        BusinessConfiguration cfg = new BusinessConfiguration(biz, "INR", "USD", now);

        OwnerProfileResponse post = mapper.toProfileResponse(owner, Optional.of(biz), Optional.of(cfg));
        assertThat(post.onboarded()).isTrue();
        assertThat(post.business()).isNotNull();
        assertThat(post.business().baseCurrency()).isEqualTo("INR");
        assertThat(post.business().displayCurrency()).isEqualTo("USD");
    }
}
