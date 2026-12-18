package com.exflow.stage4;

import com.exflow.ExFlowApplication;
import com.exflow.business.BusinessConfigurationRepository;
import com.exflow.business.BusinessRepository;
import com.exflow.business.OpeningBalance;
import com.exflow.business.OpeningBalanceRepository;
import com.exflow.owner.Owner;
import com.exflow.owner.OwnerRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.support.DependencyInjectionTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextBeforeModesTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextTestExecutionListener;
import org.springframework.test.context.transaction.TransactionalTestExecutionListener;
import org.springframework.test.context.web.ServletTestExecutionListener;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Clock;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(classes = ExFlowApplication.class)
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "EXFLOW_MYSQL_IT", matches = "true")
@TestExecutionListeners(
        listeners = {
                ServletTestExecutionListener.class,
                DirtiesContextBeforeModesTestExecutionListener.class,
                DependencyInjectionTestExecutionListener.class,
                DirtiesContextTestExecutionListener.class,
                TransactionalTestExecutionListener.class
        },
        mergeMode = TestExecutionListeners.MergeMode.REPLACE_DEFAULTS
)
class Stage4BackendMysqlIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private OwnerRepository ownerRepository;

    @Autowired
    private BusinessRepository businessRepository;

    @Autowired
    private BusinessConfigurationRepository configurationRepository;

    @Autowired
    private OpeningBalanceRepository openingBalanceRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private Clock utcClock;

    @Test
    void fullEndToEndStage4IdentityOnboardingBusinessConfigAndIsolationWithFlywayAndDdlValidate() throws Exception {
        // 1. Protected routes reject unauthenticated calls with JSON 401
        mockMvc.perform(get("/api/v1/owner/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/business/configuration"))
                .andExpect(status().isUnauthorized());

        // 2. Register Owner A (verifies 201, JWT issuance, BCrypt hashing, and email normalization)
        MvcResult regA = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Aarav Mehta",
                                  "email": "  Aarav@MehtaTraders.Example ",
                                  "password": "StrongPassword!1"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.owner.email").value("aarav@mehtatraders.example"))
                .andExpect(jsonPath("$.owner.onboarded").value(false))
                .andExpect(jsonPath("$.owner.business").isEmpty())
                .andReturn();

        JsonNode regANode = objectMapper.readTree(regA.getResponse().getContentAsString());
        String tokenA = regANode.get("accessToken").asText();

        Owner storedOwnerA = ownerRepository.findByEmail("aarav@mehtatraders.example").orElseThrow();
        assertThat(storedOwnerA.getPasswordHash()).isNotEqualTo("StrongPassword!1");
        assertThat(passwordEncoder.matches("StrongPassword!1", storedOwnerA.getPasswordHash())).isTrue();

        // 3. Duplicate registration rejected with 409 EMAIL_ALREADY_EXISTS
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Duplicate Aarav",
                                  "email": "aarav@mehtatraders.example",
                                  "password": "AnotherPassword!2"
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("EMAIL_ALREADY_EXISTS"));

        // 4. Failed login rejected with 401 INVALID_CREDENTIALS
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "aarav@mehtatraders.example",
                                  "password": "WrongPassword!"
                                }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("INVALID_CREDENTIALS"));

        // 5. Before onboarding, GET /api/v1/business/configuration returns 412 BUSINESS_NOT_ONBOARDED
        mockMvc.perform(get("/api/v1/business/configuration")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));

        // 6. Onboarding validation checks: unsupported base currency, excess decimals, future opening date
        LocalDate todayUtc = LocalDate.now(utcClock);
        LocalDate futureUtc = todayUtc.plusDays(1);

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Wholesale",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "JPY",
                                  "openingBalanceAmount": 1000,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_BASE_CURRENCY"));

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Wholesale",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "   ",
                                  "openingBalanceAmount": 1000,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Wholesale",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": 100.123,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_MONETARY_PRECISION"));

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Wholesale",
                                  "businessType": "Wholesale",
                                  "location": "Jaipur",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": -50000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(futureUtc)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_OPENING_BALANCE_DATE"));

        // 7. Successful onboarding with signed negative Opening Balance (-50000.00 INR)
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Mehta Wholesale Traders",
                                  "businessType": "Wholesale & Distribution",
                                  "location": "Jaipur, India",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": -50000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.baseCurrency").value("INR"))
                .andExpect(jsonPath("$.displayCurrency").value("INR"))
                .andExpect(jsonPath("$.openingBalance.amount").value(-50000.00))
                .andExpect(jsonPath("$.openingBalance.currency").value("INR"))
                .andExpect(jsonPath("$.openingBalance.asOfDate").value(todayUtc.toString()));

        // Verify persistence in DB tables cleanly
        Long bizAId = businessRepository.findByOwnerId(storedOwnerA.getId()).orElseThrow().getId();
        OpeningBalance storedOpeningA = openingBalanceRepository.findByBusinessId(bizAId).orElseThrow();
        assertThat(storedOpeningA.getAmount()).isEqualByComparingTo("-50000.00");
        assertThat(storedOpeningA.getCurrency()).isEqualTo("INR");

        // 8. One business per owner enforced (second onboarding fails 409 ALREADY_ONBOARDED)
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Second Shop",
                                  "businessType": "Retail",
                                  "location": "Delhi",
                                  "baseCurrency": "USD",
                                  "openingBalanceAmount": 1000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ALREADY_ONBOARDED"));

        // 9. Successful login & /api/v1/owner/me show onboarded=true and business summary
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "aarav@mehtatraders.example",
                                  "password": "StrongPassword!1"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.owner.onboarded").value(true))
                .andExpect(jsonPath("$.owner.business.businessName").value("Mehta Wholesale Traders"));

        mockMvc.perform(get("/api/v1/owner/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.onboarded").value(true))
                .andExpect(jsonPath("$.business.baseCurrency").value("INR"));

        // 10. Display currency update & Option 3 UNAVAILABLE behavior (without mutating baseCurrency)
        mockMvc.perform(patch("/api/v1/business/display-currency")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayCurrency\":\"JPY\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_DISPLAY_CURRENCY"));

        mockMvc.perform(patch("/api/v1/business/display-currency")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayCurrency\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        mockMvc.perform(patch("/api/v1/business/display-currency")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayCurrency\":\"USD\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.baseCurrency").value("INR"))
                .andExpect(jsonPath("$.displayCurrency").value("USD"))
                .andExpect(jsonPath("$.displayResolution.status").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.displayResolution.effectiveCurrency").value("INR"))
                .andExpect(jsonPath("$.displayResolution.conversionApplied").value(false));

        mockMvc.perform(get("/api/v1/business/configuration")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.baseCurrency").value("INR"))
                .andExpect(jsonPath("$.displayCurrency").value("USD"))
                .andExpect(jsonPath("$.openingBalance.amount").value(-50000.00));

        // Reset display currency to match base -> MATCHED
        mockMvc.perform(patch("/api/v1/business/display-currency")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayCurrency\":\"INR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayResolution.status").value("MATCHED"));

        // 11. Ownership isolation: Register Owner B, verify Owner B cannot access Owner A's workspace
        MvcResult regB = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Priya Nair",
                                  "email": "priya@coastalcraft.example",
                                  "password": "CoastalPass!9"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String tokenB = objectMapper.readTree(regB.getResponse().getContentAsString()).get("accessToken").asText();

        mockMvc.perform(get("/api/v1/business/configuration")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));

        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Coastal Crafts",
                                  "businessType": "Export",
                                  "location": "Kochi",
                                  "baseCurrency": "USD",
                                  "openingBalanceAmount": 15000.50,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc)))
                .andExpect(status().isCreated());

        // Owner B sees strictly USD / Coastal Crafts; Owner A's INR / Mehta Traders remains isolated
        mockMvc.perform(get("/api/v1/business/configuration")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessName").value("Coastal Crafts"))
                .andExpect(jsonPath("$.baseCurrency").value("USD"))
                .andExpect(jsonPath("$.openingBalance.amount").value(15000.50));

        mockMvc.perform(get("/api/v1/business/configuration")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessName").value("Mehta Wholesale Traders"))
                .andExpect(jsonPath("$.baseCurrency").value("INR"))
                .andExpect(jsonPath("$.openingBalance.amount").value(-50000.00));

        assertThat(configurationRepository.findByBusinessId(bizAId)).isPresent();
    }
}
