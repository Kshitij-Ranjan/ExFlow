package com.exflow.stage4;

import com.exflow.business.BusinessConfigurationResponse;
import com.exflow.business.BusinessController;
import com.exflow.business.BusinessService;
import com.exflow.business.DisplayCurrencyPreferenceResponse;
import com.exflow.business.UpdateDisplayCurrencyRequest;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.config.ClockConfig;
import com.exflow.exception.GlobalExceptionHandler;
import com.exflow.onboarding.BusinessOnboardingRequest;
import com.exflow.onboarding.OnboardingController;
import com.exflow.onboarding.OnboardingResponse;
import com.exflow.onboarding.OnboardingService;
import com.exflow.security.CurrentOwnerAccessor;
import com.exflow.security.JsonAccessDeniedHandler;
import com.exflow.security.JsonAuthenticationEntryPoint;
import com.exflow.security.JwtAuthenticationFilter;
import com.exflow.security.JwtTokenProvider;
import com.exflow.security.SecurityConfig;
import com.exflow.validation.DateValidationHelper;
import com.exflow.validation.MonetaryValidationHelper;
import com.exflow.validation.SupportedBaseCurrency;
import com.exflow.validation.SupportedTransactionCurrency;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.support.DependencyInjectionTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextBeforeModesTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextTestExecutionListener;
import org.springframework.test.context.web.ServletTestExecutionListener;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        OnboardingController.class,
        BusinessController.class,
        AudHygieneControllerMockMvcTest.TransactionCurrencyProbeController.class
})
@Import({
        AudHygieneControllerMockMvcTest.TestBootConfig.class,
        AudHygieneControllerMockMvcTest.StubServicesConfig.class,
        OnboardingController.class,
        BusinessController.class,
        AudHygieneControllerMockMvcTest.TransactionCurrencyProbeController.class,
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        JwtTokenProvider.class,
        JsonAuthenticationEntryPoint.class,
        JsonAccessDeniedHandler.class,
        CurrentOwnerAccessor.class,
        ClockConfig.class,
        CurrencyRegistry.class,
        GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
        "exflow.security.jwt.secret=0123456789abcdef0123456789abcdef",
        "exflow.security.jwt.expiration-seconds=3600",
        "exflow.cors.allowed-origins=http://localhost:5173",
        "spring.jackson.time-zone=UTC",
        "spring.jackson.serialization.write-dates-as-timestamps=false",
        "spring.jackson.generator.write-bigdecimal-as-plain=true"
})
@TestExecutionListeners(
        listeners = {
                ServletTestExecutionListener.class,
                DirtiesContextBeforeModesTestExecutionListener.class,
                DependencyInjectionTestExecutionListener.class,
                DirtiesContextTestExecutionListener.class
        },
        mergeMode = TestExecutionListeners.MergeMode.REPLACE_DEFAULTS
)
class AudHygieneControllerMockMvcTest {

    @SpringBootConfiguration
    @EnableAutoConfiguration(exclude = {
            DataSourceAutoConfiguration.class,
            HibernateJpaAutoConfiguration.class
    })
    static class TestBootConfig {
    }

    @Configuration
    static class StubServicesConfig {

        @Bean
        StubOnboardingService onboardingService(CurrencyRegistry currencyRegistry, Clock utcClock) {
            return new StubOnboardingService(currencyRegistry, utcClock);
        }

        @Bean
        StubBusinessService businessService(CurrencyRegistry currencyRegistry, Clock utcClock) {
            return new StubBusinessService(currencyRegistry, utcClock);
        }
    }

    static class StubOnboardingService extends OnboardingService {
        final AtomicReference<BusinessOnboardingRequest> lastRequest = new AtomicReference<>();
        final AtomicReference<RuntimeException> failureToThrow = new AtomicReference<>();
        OnboardingResponse responseToReturn;

        StubOnboardingService(CurrencyRegistry currencyRegistry, Clock utcClock) {
            super(null, null, null, null, null, currencyRegistry,
                    new MonetaryValidationHelper(), new DateValidationHelper(), null, utcClock);
        }

        @Override
        public OnboardingResponse completeOnboarding(BusinessOnboardingRequest request) {
            lastRequest.set(request);
            RuntimeException ex = failureToThrow.get();
            if (ex != null) {
                throw ex;
            }
            return responseToReturn;
        }
    }

    static class StubBusinessService extends BusinessService {
        StubBusinessService(CurrencyRegistry currencyRegistry, Clock utcClock) {
            super(null, null, null, null, currencyRegistry,
                    new DisplayCurrencyResolver(currencyRegistry, (base, target) -> Optional.empty()), utcClock);
        }

        @Override
        public BusinessConfigurationResponse getConfiguration() {
            throw new UnsupportedOperationException("Not exercised in MockMvc hygiene stub");
        }

        @Override
        public DisplayCurrencyPreferenceResponse updateDisplayCurrency(UpdateDisplayCurrencyRequest request) {
            throw new UnsupportedOperationException("Expected controller Bean Validation to reject invalid inputs before reaching service");
        }
    }

    @RestController
    @Validated
    static class TransactionCurrencyProbeController {

        record TxCurrencyPayload(
                @NotBlank(message = "originalCurrency is required.")
                @SupportedTransactionCurrency
                String originalCurrency
        ) {
        }

        @PostMapping("/api/v1/test-tx-currency")
        Map<String, String> validateTxCurrency(@Valid @RequestBody TxCurrencyPayload payload) {
            return Map.of("originalCurrency", payload.originalCurrency());
        }

        @GetMapping("/api/v1/test-display-query")
        Map<String, String> validateDisplayQueryParam(
                @RequestParam
                @SupportedBaseCurrency(
                        errorCode = "UNSUPPORTED_DISPLAY_CURRENCY",
                        message = "Must be a supported ExFlow display currency (INR, USD, EUR, GBP, SGD, AED)."
                )
                String displayCurrency
        ) {
            return Map.of("displayCurrency", displayCurrency);
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private StubOnboardingService stubOnboardingService;

    @BeforeEach
    void resetStub() {
        stubOnboardingService.lastRequest.set(null);
        stubOnboardingService.failureToThrow.set(null);
        stubOnboardingService.responseToReturn = null;
    }

    private String authHeader() {
        return "Bearer " + jwtTokenProvider.generateAccessToken(10L, "aarav@mehtatraders.example");
    }

    @Test
    void returnsConsistentCurrencySpecificErrorCodesAcrossRealControllers() throws Exception {
        // Onboarding baseCurrency: JPY (valid TX currency, unsupported base) & XYZ -> UNSUPPORTED_BASE_CURRENCY
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Traders",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "JPY",
                                  "openingBalanceAmount": 1000.00,
                                  "openingBalanceDate": "2026-12-01"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_BASE_CURRENCY"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("baseCurrency"));

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Traders",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "XYZ",
                                  "openingBalanceAmount": 1000.00,
                                  "openingBalanceDate": "2026-12-01"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_BASE_CURRENCY"));

        // Blank/missing baseCurrency -> VALIDATION_ERROR
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Traders",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "   ",
                                  "openingBalanceAmount": 1000.00,
                                  "openingBalanceDate": "2026-12-01"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("baseCurrency"));

        // Business displayCurrency update -> UNSUPPORTED_DISPLAY_CURRENCY
        mockMvc.perform(patch("/api/v1/business/display-currency")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayCurrency\":\"JPY\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_DISPLAY_CURRENCY"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("displayCurrency"));

        mockMvc.perform(patch("/api/v1/business/display-currency")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayCurrency\":\"XYZ\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_DISPLAY_CURRENCY"));

        // Blank displayCurrency -> VALIDATION_ERROR
        mockMvc.perform(patch("/api/v1/business/display-currency")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayCurrency\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        // Query parameter displayCurrency -> UNSUPPORTED_DISPLAY_CURRENCY
        mockMvc.perform(get("/api/v1/test-display-query")
                        .param("displayCurrency", "JPY")
                        .header(HttpHeaders.AUTHORIZATION, authHeader()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_DISPLAY_CURRENCY"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("displayCurrency"));

        // Transaction originalCurrency -> UNSUPPORTED_TRANSACTION_CURRENCY for XYZ, 200 OK for JPY
        mockMvc.perform(post("/api/v1/test-tx-currency")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalCurrency\":\"XYZ\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_TRANSACTION_CURRENCY"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("originalCurrency"));

        mockMvc.perform(post("/api/v1/test-tx-currency")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalCurrency\":\"JPY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.originalCurrency").value("JPY"));
    }

    @Test
    void normalizesPaddedOnboardingPayloadAndMasksUnexpectedDbViolationsWithoutLeakingSql() throws Exception {
        stubOnboardingService.responseToReturn = new OnboardingResponse(
                1L,
                "Mehta Traders",
                "Wholesale",
                "Jaipur",
                "INR",
                "INR",
                new OnboardingResponse.OpeningBalanceDetails(
                        new BigDecimal("1000.00"), "INR", LocalDate.of(2026, 12, 1)
                ),
                Instant.parse("2026-12-15T12:00:00Z")
        );

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "  Mehta Traders  ",
                                  "businessType": "  Wholesale  ",
                                  "location": "  Jaipur  ",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": 1000.00,
                                  "openingBalanceDate": "2026-12-01"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.businessName").value("Mehta Traders"));

        assertThat(stubOnboardingService.lastRequest.get()).isEqualTo(new BusinessOnboardingRequest(
                "Mehta Traders",
                "Wholesale",
                "Jaipur",
                "INR",
                new BigDecimal("1000.00"),
                LocalDate.of(2026, 12, 1)
        ));

        // Whitespace-only strings rejected with 400 VALIDATION_ERROR
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "   ",
                                  "businessType": "   ",
                                  "location": "   ",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": 1000.00,
                                  "openingBalanceDate": "2026-12-01"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.length()").value(3));

        // Unrelated DataIntegrityViolationException never leaks raw SQL or returns ALREADY_ONBOARDED
        stubOnboardingService.failureToThrow.set(new DataIntegrityViolationException(
                "could not execute statement",
                new ConstraintViolationException(
                        "SQL INSERT failed",
                        new SQLException("Duplicate entry for secret column", "23000", 1062),
                        "uk_other_internal_constraint"
                )
        ));

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, authHeader())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Traders",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": 1000.00,
                                  "openingBalanceDate": "2026-12-01"
                                }
                                """))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.errorCode").value("INTERNAL_SERVER_ERROR"))
                .andExpect(jsonPath("$.message").value("An unexpected error occurred."))
                .andExpect(content().string(not(containsString("ALREADY_ONBOARDED"))))
                .andExpect(content().string(not(containsString("uk_other_internal_constraint"))))
                .andExpect(content().string(not(containsString("Duplicate entry"))));
    }
}
