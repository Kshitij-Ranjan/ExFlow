package com.exflow.security;

import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.config.ClockConfig;
import com.exflow.exception.ExFlowException;
import com.exflow.exception.GlobalExceptionHandler;
import com.exflow.validation.SupportedBaseCurrency;
import com.exflow.validation.SupportedTransactionCurrency;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.support.DependencyInjectionTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextBeforeModesTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextTestExecutionListener;
import org.springframework.test.context.web.ServletTestExecutionListener;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = SecurityFoundationMockMvcTest.TestProbeController.class)
@Import({
        SecurityFoundationMockMvcTest.TestBootConfig.class,
        SecurityFoundationMockMvcTest.TestProbeController.class,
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
class SecurityFoundationMockMvcTest {

    @SpringBootConfiguration
    @EnableAutoConfiguration(exclude = {
            DataSourceAutoConfiguration.class,
            HibernateJpaAutoConfiguration.class
    })
    static class TestBootConfig {
    }

    /**
     * Test-only controller verifying Stage 3 SecurityFilterChain, JWT filter,
     * CurrentOwnerAccessor, validation annotations, and GlobalExceptionHandler.
     */
    @RestController
    static class TestProbeController {

        private final CurrentOwnerAccessor ownerAccessor;

        TestProbeController(CurrentOwnerAccessor ownerAccessor) {
            this.ownerAccessor = ownerAccessor;
        }

        record ProbePayload(
                @NotBlank String label,
                @SupportedBaseCurrency String baseCurrency,
                @SupportedTransactionCurrency String transactionCurrency
        ) {
        }

        @PostMapping("/api/v1/auth/login")
        Map<String, String> publicAuthProbe() {
            return Map.of("status", "public-ok");
        }

        @GetMapping("/api/v1/test-protected")
        Map<String, Object> protectedProbe() {
            AuthenticatedOwnerPrincipal owner = ownerAccessor.requireCurrentOwner();
            return Map.of("ownerId", owner.ownerId(), "email", owner.email());
        }

        @PostMapping("/api/v1/test-validation")
        Map<String, String> validationProbe(@Valid @RequestBody ProbePayload payload) {
            return Map.of("baseCurrency", payload.baseCurrency(), "txCurrency", payload.transactionCurrency());
        }

        @GetMapping("/api/v1/test-domain-error")
        void domainErrorProbe() {
            throw ExFlowException.conflict("PAYMENT_LINKED_READONLY", "Protected record.");
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Test
    void permitsAuthRoutesAndRejectsUnauthenticatedOrInvalidJwtWithJson401() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("public-ok"));

        mockMvc.perform(get("/api/v1/test-protected"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.path").value("/api/v1/test-protected"));

        mockMvc.perform(get("/api/v1/test-protected")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("INVALID_TOKEN"));

        // Ensure HTTP Basic default-user fallback is rejected with JSON 401
        mockMvc.perform(get("/api/v1/test-protected")
                        .header(HttpHeaders.AUTHORIZATION, "Basic dXNlcjpwYXNzd29yZA=="))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));
    }

    @Test
    void authenticatesValidBearerJwtAndResolvesOwnerPrincipal() throws Exception {
        String jwt = jwtTokenProvider.generateAccessToken(99L, "aarav@mehtatraders.example");

        mockMvc.perform(get("/api/v1/test-protected")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ownerId").value(99))
                .andExpect(jsonPath("$.email").value("aarav@mehtatraders.example"));
    }

    @Test
    void formatsValidationAndDomainErrorsViaGlobalExceptionHandlerWithUtcTimestamp() throws Exception {
        String jwt = jwtTokenProvider.generateAccessToken(99L, "aarav@mehtatraders.example");

        mockMvc.perform(post("/api/v1/test-validation")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"label\":\" \",\"baseCurrency\":\"JPY\",\"transactionCurrency\":\"XYZ\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors.length()").value(3));

        mockMvc.perform(get("/api/v1/test-domain-error")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.errorCode").value("PAYMENT_LINKED_READONLY"));
    }

    @Test
    void handlesMissingRoutesUnsupportedMethodsAndMediaTypesCleanlyWithout500() throws Exception {
        String jwt = jwtTokenProvider.generateAccessToken(99L, "aarav@mehtatraders.example");

        mockMvc.perform(get("/api/v1/nonexistent-endpoint")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.errorCode").value("RESOURCE_NOT_FOUND"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.path").value("/api/v1/nonexistent-endpoint"));

        mockMvc.perform(delete("/api/v1/test-protected")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.errorCode").value("METHOD_NOT_ALLOWED"))
                .andExpect(jsonPath("$.timestamp").isString());

        mockMvc.perform(post("/api/v1/test-validation")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt)
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("plain text payload"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415))
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_MEDIA_TYPE"))
                .andExpect(jsonPath("$.timestamp").isString());
    }
}
