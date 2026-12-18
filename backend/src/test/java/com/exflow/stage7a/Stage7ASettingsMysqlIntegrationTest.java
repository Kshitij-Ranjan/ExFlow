package com.exflow.stage7a;

import com.exflow.ExFlowApplication;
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
class Stage7ASettingsMysqlIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private OwnerRepository ownerRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private Clock utcClock;

    @Test
    void settingsEndpointsEnforceAuthValidationOwnershipImmutabilityAndBcryptSecurity() throws Exception {
        String todayIso = LocalDate.now(utcClock).minusDays(10).toString();
        String ownerAEmail = "stage7a.a." + System.nanoTime() + "@exflow.test";
        String ownerBEmail = "stage7a.b." + System.nanoTime() + "@exflow.test";

        // 0. Unauthenticated requests rejected (401)
        mockMvc.perform(patch("/api/v1/owner/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Anon\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/v1/business/profile")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"businessName\":\"X\",\"businessType\":\"Y\",\"location\":\"Z\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/owner/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"a\",\"newPassword\":\"StrongPass!123\",\"confirmPassword\":\"StrongPass!123\"}"))
                .andExpect(status().isUnauthorized());

        // 1. Register Owner A (incomplete onboarding -> 412 on business/profile)
        MvcResult regA = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Owner A Initial",
                                  "email": "%s",
                                  "password": "InitialPass!123"
                                }
                                """.formatted(ownerAEmail)))
                .andExpect(status().isCreated())
                .andReturn();
        String tokenA = objectMapper.readTree(regA.getResponse().getContentAsString()).get("accessToken").asText();

        mockMvc.perform(patch("/api/v1/business/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"businessName\":\"Early\",\"businessType\":\"Retail\",\"location\":\"Pune\"}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));

        // 2. Complete onboarding for Owner A (-50000.00 INR)
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Owner A Crafts",
                                  "businessType": "Retail",
                                  "location": "Jaipur",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": -50000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayIso)))
                .andExpect(status().isCreated());

        // 3. Register & Onboard Owner B (USD) to verify strict cross-owner isolation
        MvcResult regB = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Owner B Stay",
                                  "email": "%s",
                                  "password": "OwnerBPass!123"
                                }
                                """.formatted(ownerBEmail)))
                .andExpect(status().isCreated())
                .andReturn();
        String tokenB = objectMapper.readTree(regB.getResponse().getContentAsString()).get("accessToken").asText();
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Owner B Consulting",
                                  "businessType": "Services",
                                  "location": "Austin",
                                  "baseCurrency": "USD",
                                  "openingBalanceAmount": 12000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayIso)))
                .andExpect(status().isCreated());

        // 4. Update Owner A fullName (OWN-002) & verify email stays unchanged + invalid blank rejected
        mockMvc.perform(patch("/api/v1/owner/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        mockMvc.perform(patch("/api/v1/owner/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"  Aarav Mehta Updated  \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Aarav Mehta Updated"))
                .andExpect(jsonPath("$.email").value(ownerAEmail));

        // 5. Update Owner A business profile (BIZ-003) & verify baseCurrency + openingBalance remain immutable + Owner B untouched
        mockMvc.perform(patch("/api/v1/business/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Owner A Exports LLP",
                                  "businessType": "Wholesale & Exports",
                                  "location": "Mumbai, India"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessName").value("Owner A Exports LLP"))
                .andExpect(jsonPath("$.businessType").value("Wholesale & Exports"))
                .andExpect(jsonPath("$.location").value("Mumbai, India"))
                .andExpect(jsonPath("$.baseCurrency").value("INR"))
                .andExpect(jsonPath("$.openingBalance.amount").value(-50000.0))
                .andExpect(jsonPath("$.openingBalance.currency").value("INR"));

        // Owner B unchanged
        mockMvc.perform(get("/api/v1/business/configuration")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessName").value("Owner B Consulting"))
                .andExpect(jsonPath("$.baseCurrency").value("USD"));

        // 6. Change password validation & security (OWN-003)
        // Wrong current password
        mockMvc.perform(post("/api/v1/owner/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "currentPassword": "WrongOldPass!999",
                                  "newPassword": "UpdatedStrong!789",
                                  "confirmPassword": "UpdatedStrong!789"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_CURRENT_PASSWORD"));

        // Confirmation mismatch
        mockMvc.perform(post("/api/v1/owner/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "currentPassword": "InitialPass!123",
                                  "newPassword": "UpdatedStrong!789",
                                  "confirmPassword": "MismatchStrong!789"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("PASSWORD_CONFIRMATION_MISMATCH"));

        // Valid change password
        MvcResult pwChangeRes = mockMvc.perform(post("/api/v1/owner/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "currentPassword": "InitialPass!123",
                                  "newPassword": "UpdatedStrong!789",
                                  "confirmPassword": "UpdatedStrong!789"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Password updated successfully."))
                .andReturn();

        String pwBody = pwChangeRes.getResponse().getContentAsString();
        assertThat(pwBody).doesNotContain("InitialPass!123", "UpdatedStrong!789", "passwordHash");

        // Verify BCrypt persisted in DB & old password login fails while new password login succeeds
        Owner updatedOwnerA = ownerRepository.findByEmail(ownerAEmail).orElseThrow();
        assertThat(passwordEncoder.matches("UpdatedStrong!789", updatedOwnerA.getPasswordHash())).isTrue();

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"InitialPass!123\"}".formatted(ownerAEmail)))
                .andExpect(status().isUnauthorized());

        MvcResult reloginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"UpdatedStrong!789\"}".formatted(ownerAEmail)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode reloginJson = objectMapper.readTree(reloginRes.getResponse().getContentAsString());
        assertThat(reloginJson.get("owner").get("fullName").asText()).isEqualTo("Aarav Mehta Updated");
        assertThat(reloginJson.get("owner").get("business").get("businessName").asText()).isEqualTo("Owner A Exports LLP");
    }
}
