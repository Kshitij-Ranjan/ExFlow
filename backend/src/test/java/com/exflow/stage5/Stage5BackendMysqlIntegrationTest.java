package com.exflow.stage5;

import com.exflow.ExFlowApplication;
import com.exflow.business.BusinessRepository;
import com.exflow.business.OpeningBalance;
import com.exflow.business.OpeningBalanceRepository;
import com.exflow.category.TransactionCategoryRepository;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.support.DependencyInjectionTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextBeforeModesTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextTestExecutionListener;
import org.springframework.test.context.transaction.TransactionalTestExecutionListener;
import org.springframework.test.context.web.ServletTestExecutionListener;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
class Stage5BackendMysqlIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private Clock utcClock;

    @Autowired
    private OwnerRepository ownerRepository;

    @Autowired
    private BusinessRepository businessRepository;

    @Autowired
    private TransactionCategoryRepository categoryRepository;

    @Autowired
    private OpeningBalanceRepository openingBalanceRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String registerOwner(String fullName, String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "%s",
                                  "email": "%s",
                                  "password": "Stage5StrongPass!1"
                                }
                                """.formatted(fullName, email)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void fullEndToEndStage5CategoriesTransactionsDashboardCutoffIsolationAndFxWithMySql8() throws Exception {
        LocalDate todayUtc = LocalDate.now(utcClock);
        // Keep opening balance inside current month if day > 5 so month/range cutoffs stay testable safely
        LocalDate asOfDate = todayUtc.getDayOfMonth() > 4
                ? todayUtc.minusDays(3)
                : todayUtc.minusDays(1);
        LocalDate qualifyingDay1 = asOfDate.plusDays(1);
        LocalDate beforeAsOfDate = asOfDate.minusDays(2);
        LocalDate futureDate = todayUtc.plusDays(1);

        // 1. Pre-onboarding checks return 412 BUSINESS_NOT_ONBOARDED cleanly
        String tokenA = registerOwner("Rohan Verma", "stage5.ownerA@exflow.test");
        mockMvc.perform(get("/api/v1/categories").header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));
        mockMvc.perform(get("/api/v1/transactions").header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));
        mockMvc.perform(get("/api/v1/dashboard/summary").header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));

        // 2. Complete onboarding with negative opening balance (-50000.00 INR) -> seeds 11 starter categories atomically
        MvcResult onboardA = mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Verma Traders",
                                  "businessType": "Retail",
                                  "location": "Pune, India",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": -50000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(asOfDate)))
                .andExpect(status().isCreated())
                .andReturn();
        Long bizAId = objectMapper.readTree(onboardA.getResponse().getContentAsString()).get("businessId").asLong();

        // Duplicate onboarding must not re-seed or modify categories
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Verma Second",
                                  "businessType": "Retail",
                                  "location": "Mumbai",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": 0.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(asOfDate)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ALREADY_ONBOARDED"));
        assertThat(categoryRepository.findByBusinessIdOrderByTypeAscSystemDefaultDescNameAscIdAsc(bizAId)).hasSize(11);

        // 3. Dashboard with opening balance only (negative opening balance, 0 expenses)
        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ownerName").value("Rohan Verma"))
                .andExpect(jsonPath("$.openingBalanceBase").value(-50000.0))
                .andExpect(jsonPath("$.calculatedBalanceBase").value(-50000.0))
                .andExpect(jsonPath("$.currentMonthExpensesBase").value(0.0))
                .andExpect(jsonPath("$.displayResolution.status").value("MATCHED"))
                .andExpect(jsonPath("$.displayAmounts").doesNotExist());

        // 4. Category API checks (list, type filter, create, duplicate, case-insensitive, same name other type)
        mockMvc.perform(get("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(11))
                .andExpect(jsonPath("$[0].isSystemDefault").value(true));

        mockMvc.perform(get("/api/v1/categories").param("type", "INCOME")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4));

        mockMvc.perform(get("/api/v1/categories").param("type", "EXPENSE")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(7));

        mockMvc.perform(get("/api/v1/categories").param("type", "INVALID")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_TRANSACTION_TYPE"));

        MvcResult incomeCatRes = mockMvc.perform(post("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Packaging Rebates\",\"type\":\"INCOME\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Packaging Rebates"))
                .andExpect(jsonPath("$.isSystemDefault").value(false))
                .andReturn();
        Long incomeCatId = objectMapper.readTree(incomeCatRes.getResponse().getContentAsString()).get("id").asLong();

        // Case-insensitive duplicate for same business & type fails 409 DUPLICATE_CATEGORY
        mockMvc.perform(post("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"  packaging rebates \",\"type\":\"INCOME\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DUPLICATE_CATEGORY"));

        // Same name allowed for opposite transaction type
        MvcResult expenseCatRes = mockMvc.perform(post("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Packaging Rebates\",\"type\":\"EXPENSE\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("EXPENSE"))
                .andReturn();
        Long expenseCatId = objectMapper.readTree(expenseCatRes.getResponse().getContentAsString()).get("id").asLong();

        // 5. Register & onboard Owner B -> verify same category names allowed across businesses & strict isolation
        String tokenB = registerOwner("Meera Rao", "stage5.ownerB@exflow.test");
        MvcResult onboardB = mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Rao Studio",
                                  "businessType": "Design",
                                  "location": "Bengaluru",
                                  "baseCurrency": "USD",
                                  "openingBalanceAmount": 5000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(asOfDate)))
                .andExpect(status().isCreated())
                .andReturn();
        Long bizBId = objectMapper.readTree(onboardB.getResponse().getContentAsString()).get("businessId").asLong();

        MvcResult catBRes = mockMvc.perform(post("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Packaging Rebates\",\"type\":\"INCOME\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        Long ownerBCatId = objectMapper.readTree(catBRes.getResponse().getContentAsString()).get("id").asLong();

        // 6. Transaction validation matrix (base/FX, precision, zero/neg, future date, category mismatch, origin)
        // Base currency with custom FX rate != 1 rejected
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Invalid base rate",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 500.00,
                                  "originalCurrency": "INR",
                                  "exchangeRateToBase": 84.5
                                }
                                """.formatted(incomeCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_EXCHANGE_RATE"));

        // Unsupported currency rejected with UNSUPPORTED_TRANSACTION_CURRENCY
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Unknown currency",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 100.00,
                                  "originalCurrency": "XYZ",
                                  "exchangeRateToBase": 10.00
                                }
                                """.formatted(incomeCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_TRANSACTION_CURRENCY"));

        // JPY decimal precision (0 minor units): 1500.5 fails INVALID_MONETARY_PRECISION
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "JPY precision error",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 1500.5,
                                  "originalCurrency": "JPY",
                                  "exchangeRateToBase": 0.55
                                }
                                """.formatted(expenseCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_MONETARY_PRECISION"));

        // Missing exchange rate for foreign currency -> INVALID_EXCHANGE_RATE
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Missing FX rate",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 100.00,
                                  "originalCurrency": "USD"
                                }
                                """.formatted(expenseCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_EXCHANGE_RATE"));

        // Tiny converted amount rounding to 0.00 -> CONVERTED_AMOUNT_ROUNDS_TO_ZERO
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Rounds to zero",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 0.01,
                                  "originalCurrency": "USD",
                                  "exchangeRateToBase": 0.0001
                                }
                                """.formatted(expenseCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("CONVERTED_AMOUNT_ROUNDS_TO_ZERO"));

        // Future date -> FUTURE_TRANSACTION_DATE_NOT_ALLOWED
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Future sale",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 1000.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(incomeCatId, futureDate)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("FUTURE_TRANSACTION_DATE_NOT_ALLOWED"));

        // Zero and negative originalAmount -> VALIDATION_ERROR
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Zero amount",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 0,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(incomeCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Negative amount",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": -50.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(expenseCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        // Category/type mismatch -> CATEGORY_TYPE_MISMATCH
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Wrong type category",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 100.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(expenseCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("CATEGORY_TYPE_MISMATCH"));

        // Cross-business category rejected -> 404 CATEGORY_NOT_FOUND
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Cross tenant cat",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 100.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(ownerBCatId, qualifyingDay1)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("CATEGORY_NOT_FOUND"));

        // Client attempting to supply payment-linked origin rejected -> 400 INVALID_ORIGIN_TYPE
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Spoofed payment",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 100.00,
                                  "originalCurrency": "INR",
                                  "originType": "RECEIVABLE_PAYMENT",
                                  "sourcePaymentId": 999
                                }
                                """.formatted(incomeCatId, qualifyingDay1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_ORIGIN_TYPE"));

        // 7. Create valid qualifying & historical transactions
        // Qualifying INR Income: +80000.00
        MvcResult txIncRes = mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Wholesale Invoice A",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 80000.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(incomeCatId, qualifyingDay1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.exchangeRateToBase").value(1.0))
                .andExpect(jsonPath("$.exchangeRateSource").value("BASE_CURRENCY"))
                .andExpect(jsonPath("$.amountBase").value(80000.0))
                .andExpect(jsonPath("$.countsTowardBalance").value(true))
                .andExpect(jsonPath("$.historicalBeforeOpeningBalance").value(false))
                .andReturn();
        Long txIncId = objectMapper.readTree(txIncRes.getResponse().getContentAsString()).get("id").asLong();

        // Qualifying USD Expense: 149.00 * 84.65 = 12612.85 INR
        MvcResult txUsdRes = mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Cloud Ledger Subscription",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 149.00,
                                  "originalCurrency": "USD",
                                  "exchangeRateToBase": 84.65
                                }
                                """.formatted(expenseCatId, todayUtc)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalCurrency").value("USD"))
                .andExpect(jsonPath("$.exchangeRateToBase").value(84.65))
                .andExpect(jsonPath("$.exchangeRateSource").value("MANUAL"))
                .andExpect(jsonPath("$.exchangeRateCapturedAt").isNotEmpty())
                .andExpect(jsonPath("$.amountBase").value(12612.85))
                .andReturn();
        Long txUsdId = objectMapper.readTree(txUsdRes.getResponse().getContentAsString()).get("id").asLong();

        // Qualifying KWD Expense (3 minor digits): 10.125 * 270.00 = 2733.75 INR
        MvcResult txKwdRes = mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Courier KWD Fee",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 10.125,
                                  "originalCurrency": "KWD",
                                  "exchangeRateToBase": 270.00
                                }
                                """.formatted(expenseCatId, todayUtc)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalAmount").value(10.125))
                .andExpect(jsonPath("$.amountBase").value(2733.75))
                .andReturn();
        Long txKwdId = objectMapper.readTree(txKwdRes.getResponse().getContentAsString()).get("id").asLong();

        // Historical Income BEFORE as_of_date -> MUST NOT count toward balance or summary
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Historical Pre-Cutoff Sale",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 99999.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(incomeCatId, beforeAsOfDate)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.countsTowardBalance").value(false))
                .andExpect(jsonPath("$.historicalBeforeOpeningBalance").value(true));

        // Historical Expense ON as_of_date -> MUST NOT count toward balance or summary
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Cutoff Boundary Expense",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 5000.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(expenseCatId, asOfDate)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.countsTowardBalance").value(false))
                .andExpect(jsonPath("$.historicalBeforeOpeningBalance").value(true));

        // 8. Verify Dashboard balance & Option 3 MATCHED vs UNAVAILABLE
        // Expected Balance = -50000.00 + 80000.00 - (12612.85 + 2733.75) = 14653.40
        // If qualifyingDay1 was created in prev month? No, asOfDate is <= todayUtc-1 inside same month or close; check expenses in current month:
        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.calculatedBalanceBase").value(14653.40))
                .andExpect(jsonPath("$.currentMonthExpensesBase").value(15346.60))
                .andExpect(jsonPath("$.displayResolution.status").value("MATCHED"))
                .andExpect(jsonPath("$.displayAmounts").doesNotExist());

        // Request ?displayCurrency=USD -> MUST return UNAVAILABLE with original INR numbers (NOT 84.65!)
        mockMvc.perform(get("/api/v1/dashboard/summary").param("displayCurrency", "USD")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.baseCurrency").value("INR"))
                .andExpect(jsonPath("$.calculatedBalanceBase").value(14653.40))
                .andExpect(jsonPath("$.displayResolution.status").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.displayResolution.effectiveCurrency").value("INR"))
                .andExpect(jsonPath("$.displayResolution.conversionApplied").value(false))
                .andExpect(jsonPath("$.displayAmounts").doesNotExist());

        mockMvc.perform(get("/api/v1/dashboard/summary").param("displayCurrency", "JPY")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_DISPLAY_CURRENCY"));

        // 9. Update & Delete checks + verify OpeningBalance untouched
        // Edit KWD fee to JPY 1500 @ 0.50 -> 750.00 INR (saves 1983.75 INR -> balance 16637.15)
        mockMvc.perform(put("/api/v1/transactions/" + txKwdId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Updated JPY Expense",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 1500,
                                  "originalCurrency": "JPY",
                                  "exchangeRateToBase": 0.50
                                }
                                """.formatted(expenseCatId, todayUtc)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amountBase").value(750.0))
                .andExpect(jsonPath("$.originalCurrency").value("JPY"));

        // Delete the JPY expense -> balance reverts to -50000 + 80000 - 12612.85 = 17387.15
        mockMvc.perform(delete("/api/v1/transactions/" + txKwdId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/transactions/" + txKwdId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("TRANSACTION_NOT_FOUND"));

        OpeningBalance untouchedOpening = openingBalanceRepository.findByBusinessId(bizAId).orElseThrow();
        assertThat(untouchedOpening.getAmount()).isEqualByComparingTo("-50000.00");

        // 10. Payment-linked row read-only protection (backed by real V4 parent obligation & payment rows)
        Timestamp ts = Timestamp.from(Instant.now(utcClock));
        jdbcTemplate.update("""
                        INSERT INTO obligations (
                            id, business_id, obligation_type, counterparty_name, description,
                            original_amount, settled_amount, outstanding_amount, currency,
                            issue_date, due_date, status, version, created_at, updated_at
                        ) VALUES (9001, ?, 'PAYABLE', 'Fixture Supplier', 'Settled Vendor Payable',
                                  100.0000, 100.0000, 0.0000, 'INR', ?, ?, 'PAID', 0, ?, ?)
                        """,
                bizAId, java.sql.Date.valueOf(todayUtc), java.sql.Date.valueOf(todayUtc), ts, ts
        );
        jdbcTemplate.update("""
                        INSERT INTO obligation_payments (
                            id, business_id, obligation_id, obligation_type, entry_type, transaction_type,
                            payment_amount, payment_currency, payment_date,
                            exchange_rate_to_base, exchange_rate_source, exchange_rate_captured_at,
                            amount_base, base_currency, category_id, is_reversed, created_at
                        ) VALUES (8001, ?, 9001, 'PAYABLE', 'SETTLEMENT', 'EXPENSE',
                                  100.0000, 'INR', ?, 1.00000000, 'BASE_CURRENCY', ?, 100.0000, 'INR', ?, FALSE, ?)
                        """,
                bizAId, java.sql.Date.valueOf(todayUtc), ts, expenseCatId, ts
        );
        jdbcTemplate.update("""
                        INSERT INTO transactions (
                            business_id, category_id, type, description, transaction_date,
                            original_amount, original_currency, exchange_rate_to_base, exchange_rate_source,
                            exchange_rate_captured_at, amount_base, base_currency,
                            origin_type, source_obligation_type, source_obligation_id, source_payment_id,
                            created_at, updated_at
                        ) VALUES (?, ?, 'EXPENSE', 'Settled Vendor Payable', ?, 100.00, 'INR', 1.00000000, 'BASE_CURRENCY', ?, 100.00, 'INR',
                                  'PAYABLE_PAYMENT', 'PAYABLE', 9001, 8001, ?, ?)
                        """,
                bizAId, expenseCatId, java.sql.Date.valueOf(todayUtc), ts, ts, ts
        );
        Long linkedTxId = jdbcTemplate.queryForObject(
                "SELECT id FROM transactions WHERE source_payment_id = 8001",
                Long.class
        );

        mockMvc.perform(get("/api/v1/transactions/" + linkedTxId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isPaymentLinked").value(true))
                .andExpect(jsonPath("$.originType").value("PAYABLE_PAYMENT"))
                .andExpect(jsonPath("$.linkedObligation.obligationType").value("PAYABLE"))
                .andExpect(jsonPath("$.linkedObligation.paymentId").value(8001));

        mockMvc.perform(put("/api/v1/transactions/" + linkedTxId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Tamper Attempt",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 100.00,
                                  "originalCurrency": "INR"
                                }
                                """.formatted(expenseCatId, todayUtc)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("PAYMENT_LINKED_READONLY"));

        mockMvc.perform(delete("/api/v1/transactions/" + linkedTxId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("PAYMENT_LINKED_READONLY"));

        // 11. Listing, sorting, pagination, custom date range, and range-only summary independence
        MvcResult unfilteredAll = mockMvc.perform(get("/api/v1/transactions")
                        .param("range", "all_time")
                        .param("sort", "amount")
                        .param("dir", "asc")
                        .param("page", "1")
                        .param("size", "10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalFilteredCount").value(5))
                .andExpect(jsonPath("$.summary.totalIncomeBase").value(80000.0))
                .andExpect(jsonPath("$.summary.totalExpensesBase").value(12712.85))
                .andExpect(jsonPath("$.summary.netCashFlowBase").value(67287.15))
                .andExpect(jsonPath("$.summary.qualifyingTransactionCount").value(3))
                .andReturn();
        JsonNode summaryAll = objectMapper.readTree(unfilteredAll.getResponse().getContentAsString()).get("summary");

        // Search + type filter + category filter narrows items ONLY, while summary remains IDENTICAL
        MvcResult filtered = mockMvc.perform(get("/api/v1/transactions")
                        .param("range", "all_time")
                        .param("type", "EXPENSE")
                        .param("search", "Cloud")
                        .param("categoryId", expenseCatId.toString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalFilteredCount").value(1))
                .andExpect(jsonPath("$.totalWorkspaceCount").value(5))
                .andExpect(jsonPath("$.items[0].description").value("Cloud Ledger Subscription"))
                .andReturn();
        JsonNode summaryFiltered = objectMapper.readTree(filtered.getResponse().getContentAsString()).get("summary");
        assertThat(summaryFiltered).isEqualTo(summaryAll);

        // Invalid custom date ranges & pagination rejected cleanly
        mockMvc.perform(get("/api/v1/transactions")
                        .param("range", "custom")
                        .param("startDate", todayUtc.toString())
                        .param("endDate", beforeAsOfDate.toString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_DATE_RANGE"));

        mockMvc.perform(get("/api/v1/transactions")
                        .param("range", "custom")
                        .param("startDate", todayUtc.toString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_DATE_RANGE"));

        mockMvc.perform(get("/api/v1/transactions").param("page", "0")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_PAGINATION"));

        mockMvc.perform(get("/api/v1/transactions").param("size", "25")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_PAGINATION"));

        // 12. Cross-owner isolation (Owner B cannot read/modify/delete Owner A's transaction or see A's dashboard)
        mockMvc.perform(get("/api/v1/transactions/" + txUsdId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("TRANSACTION_NOT_FOUND"));

        mockMvc.perform(delete("/api/v1/transactions/" + txIncId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("TRANSACTION_NOT_FOUND"));

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessName").value("Rao Studio"))
                .andExpect(jsonPath("$.baseCurrency").value("USD"))
                .andExpect(jsonPath("$.calculatedBalanceBase").value(5000.0))
                .andExpect(jsonPath("$.currentMonthExpensesBase").value(0.0));

        // Owner B income-only -> expense-only -> mixed verification on Dashboard
        MvcResult bInc = mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "INCOME",
                                  "description": "Design Retainer",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 1200.00,
                                  "originalCurrency": "USD"
                                }
                                """.formatted(ownerBCatId, todayUtc)))
                .andExpect(status().isCreated())
                .andReturn();
        Long bIncId = objectMapper.readTree(bInc.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.calculatedBalanceBase").value(6200.0))
                .andExpect(jsonPath("$.currentMonthExpensesBase").value(0.0));

        // Remove income, add one EXPENSE for expense-only verification
        mockMvc.perform(delete("/api/v1/transactions/" + bIncId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNoContent());

        MvcResult bExpCatRes = mockMvc.perform(get("/api/v1/categories")
                        .param("type", "EXPENSE")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();
        Long ownerBExpCatId = objectMapper.readTree(bExpCatRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "EXPENSE",
                                  "description": "Studio Rent",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": 450.50,
                                  "originalCurrency": "USD"
                                }
                                """.formatted(ownerBExpCatId, todayUtc)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.calculatedBalanceBase").value(4549.50))
                .andExpect(jsonPath("$.currentMonthExpensesBase").value(450.50));

        assertThat(bizBId).isNotEqualTo(bizAId);
        Owner storedA = ownerRepository.findByEmail("stage5.ownerA@exflow.test").orElseThrow();
        assertThat(businessRepository.findByOwnerId(storedA.getId())).isPresent();
    }
}
