package com.exflow.stage7b;

import com.exflow.ExFlowApplication;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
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
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
class Stage7BAnalyticsMysqlIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private Clock utcClock;

    @Test
    void analyticsEnforcesFinancialRulesPrecisionCutoffMultiYearTrendsAndOwnershipIsolation() throws Exception {
        LocalDate todayUtc = LocalDate.now(utcClock);
        // Pick an opening balance cutoff that leaves 2024-07 .. todayUtc as qualifying, spanning 3 calendar years!
        LocalDate asOfDate = LocalDate.of(2024, 6, 15);

        // 0. Unauthenticated requests rejected (401)
        mockMvc.perform(get("/api/v1/analytics/overview")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/analytics/trends")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/analytics/categories")).andExpect(status().isUnauthorized());

        // 1. Register Owner A (unboarded -> 412 BUSINESS_NOT_ONBOARDED)
        String emailA = "stage7b.a." + System.nanoTime() + "@exflow.test";
        String tokenA = registerAndGetToken("Owner A Analytics", emailA, "StrongPass!123");

        mockMvc.perform(get("/api/v1/analytics/overview")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));

        // 2. Onboard Owner A with NEGATIVE opening balance (-50000.00 INR as of 2024-06-15)
        MvcResult onboardA = mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Owner A Analytics Traders",
                                  "businessType": "Retail & Wholesale",
                                  "location": "Mumbai, India",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": -50000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(asOfDate)))
                .andExpect(status().isCreated())
                .andReturn();
        long businessAId = objectMapper.readTree(onboardA.getResponse().getContentAsString()).get("businessId").asLong();

        // 3. Register & onboard Owner B (USD) for strict isolation verification
        String emailB = "stage7b.b." + System.nanoTime() + "@exflow.test";
        String tokenB = registerAndGetToken("Owner B Analytics", emailB, "StrongPass!123");
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Owner B Studio",
                                  "businessType": "Design",
                                  "location": "Austin, USA",
                                  "baseCurrency": "USD",
                                  "openingBalanceAmount": 10000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc.minusDays(60))))
                .andExpect(status().isCreated());

        // 4. Empty state check for Owner A before any transactions
        mockMvc.perform(get("/api/v1/analytics/overview?range=last_30_days")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalIncomeBase").value(0.00))
                .andExpect(jsonPath("$.totalExpensesBase").value(0.00))
                .andExpect(jsonPath("$.netCashMovementBase").value(0.00))
                .andExpect(jsonPath("$.averageMonthlyExpensesBase").value(0.00))
                .andExpect(jsonPath("$.qualifyingTransactionCount").value(0))
                .andExpect(jsonPath("$.spendingComparison.percentageChange").doesNotExist())
                .andExpect(jsonPath("$.spendingComparison.comparisonLabel").value("No previous-period baseline"));

        // 5. Fetch Owner A categories & create two custom EXPENSE categories (for deterministic tie-breaking + System vs Custom)
        JsonNode catsA = fetchJson("/api/v1/categories", tokenA);
        long salesCatId = findCategoryId(catsA, "Sales Revenue", "INCOME");
        long softwareCatId = findCategoryId(catsA, "Software & Tools", "EXPENSE");
        long rentCatId = findCategoryId(catsA, "Rent & Utilities", "EXPENSE");

        long customAlphaCatId = createCategory(tokenA, "Alpha Logistics", "EXPENSE");
        long customZuluCatId = createCategory(tokenA, "Zulu Packaging", "EXPENSE");

        // Also record transactions for Owner B to prove zero cross-tenant leakage
        JsonNode catsB = fetchJson("/api/v1/categories", tokenB);
        long salesBCatId = findCategoryId(catsB, "Sales Revenue", "INCOME");
        long rentBCatId = findCategoryId(catsB, "Rent & Utilities", "EXPENSE");
        createTx(tokenB, "INCOME", salesBCatId, todayUtc.minusDays(2), "9999.00", "USD", null, "Owner B Income");
        createTx(tokenB, "EXPENSE", rentBCatId, todayUtc.minusDays(2), "4444.00", "USD", null, "Owner B Rent");

        // 6. Seed controlled transactions for Owner A:
        // (a) Pre-opening historical entries (MUST BE EXCLUDED from all analytics totals):
        createTx(tokenA, "INCOME", salesCatId, asOfDate, "90000.00", "INR", null, "Pre-opening on cutoff date");
        createTx(tokenA, "EXPENSE", rentCatId, asOfDate.minusDays(5), "25000.00", "INR", null, "Pre-opening before cutoff");

        // (b) Multi-year historical entries in 2024-07 (zero activity throughout 2025!)
        createTx(tokenA, "INCOME", salesCatId, LocalDate.of(2024, 7, 10), "50000.00", "INR", null, "2024 Jul Sale");
        createTx(tokenA, "EXPENSE", rentCatId, LocalDate.of(2024, 7, 20), "15000.00", "INR", null, "2024 Jul Rent");

        // (c) Recent 60 days for exact current vs previous 30-day comparison:
        // Current 30d: [todayUtc - 29 .. todayUtc]
        // Previous 30d: [todayUtc - 59 .. todayUtc - 30]
        // Previous 30d expenses = 10,000.00 INR
        createTx(tokenA, "EXPENSE", softwareCatId, todayUtc.minusDays(45), "10000.00", "INR", null, "Prev 30d Software");

        // Current 30d:
        // Income: Large decimal 100000000000.25 INR + 1000 JPY @ 0.56 -> 560.00 INR = 100000000560.25
        createTx(tokenA, "INCOME", salesCatId, todayUtc.minusDays(3), "100000000000.25", "INR", null, "Large enterprise settlement");
        createTx(tokenA, "INCOME", salesCatId, todayUtc.minusDays(2), "1000", "JPY", "0.56", "JPY Client Retainer");

        // Current 30d Expenses:
        // - Foreign currency: $100.00 USD @ 84.50 = 8,450.00 INR (Software)
        // - Custom tie categories: Alpha Logistics = 2,000.00 (2 txns x 1,000.00) vs Zulu Packaging = 2,000.00 (1 txn x 2,000.00)
        //   Deterministic tie-breaker: Alpha Logistics ranks above Zulu Packaging (both have 2,000.00, Alpha has 2 txns > 1 txn!)
        // - Payment-linked PAYABLE_PAYMENT inserted directly via SQL: 1,550.00 INR (Rent) — must count ONCE!
        // Total current 30d expenses = 8450 + 2000 + 2000 + 1550 = 14,000.00 INR
        createTx(tokenA, "EXPENSE", softwareCatId, todayUtc.minusDays(4), "100.00", "USD", "84.50", "Cloud USD License");
        createTx(tokenA, "EXPENSE", customAlphaCatId, todayUtc.minusDays(5), "1000.00", "INR", null, "Alpha Run 1");
        createTx(tokenA, "EXPENSE", customAlphaCatId, todayUtc.minusDays(4), "1000.00", "INR", null, "Alpha Run 2");
        createTx(tokenA, "EXPENSE", customZuluCatId, todayUtc.minusDays(1), "2000.00", "INR", null, "Zulu Box Batch");

        long parentObligationId = 901L + (System.nanoTime() % 100000L);
        long parentPaymentId = System.nanoTime();
        java.sql.Date payablePayDate = java.sql.Date.valueOf(todayUtc.minusDays(2));
        jdbcTemplate.update(
                """
                INSERT INTO obligations (
                    id, business_id, obligation_type, counterparty_name, description,
                    original_amount, settled_amount, outstanding_amount, currency,
                    issue_date, due_date, status, version, created_at, updated_at
                ) VALUES (?, ?, 'PAYABLE', 'Fixture Vendor', 'Vendor Bill Settlement',
                    1550.0000, 1550.0000, 0.0000, 'INR', ?, ?, 'PAID', 0, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
                """,
                parentObligationId, businessAId, payablePayDate, payablePayDate
        );
        jdbcTemplate.update(
                """
                INSERT INTO obligation_payments (
                    id, business_id, obligation_id, obligation_type, entry_type, transaction_type,
                    payment_amount, payment_currency, payment_date,
                    exchange_rate_to_base, exchange_rate_source, exchange_rate_captured_at,
                    amount_base, base_currency, category_id, is_reversed, created_at
                ) VALUES (?, ?, ?, 'PAYABLE', 'SETTLEMENT', 'EXPENSE',
                    1550.0000, 'INR', ?, 1.00000000, 'BASE_CURRENCY', UTC_TIMESTAMP(6),
                    1550.0000, 'INR', ?, FALSE, UTC_TIMESTAMP(6))
                """,
                parentPaymentId, businessAId, parentObligationId, payablePayDate, rentCatId
        );
        jdbcTemplate.update(
                """
                INSERT INTO transactions (
                    business_id, category_id, type, description, transaction_date,
                    original_amount, original_currency, exchange_rate_to_base, exchange_rate_source,
                    exchange_rate_captured_at, amount_base, base_currency,
                    origin_type, source_obligation_type, source_obligation_id, source_payment_id,
                    created_at, updated_at
                ) VALUES (?, ?, 'EXPENSE', 'Vendor Bill Settlement', ?, 1550.0000, 'INR', 1.00000000, 'BASE_CURRENCY',
                    UTC_TIMESTAMP(6), 1550.0000, 'INR', 'PAYABLE_PAYMENT', 'PAYABLE', ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
                """,
                businessAId,
                rentCatId,
                payablePayDate,
                parentObligationId,
                parentPaymentId
        );
        entityManager.clear();

        // 7. Verify Last 30 Days Overview + Spending Comparison
        MvcResult overview30 = mockMvc.perform(get("/api/v1/analytics/overview?range=last_30_days&displayCurrency=USD")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode ov30Json = objectMapper.readTree(overview30.getResponse().getContentAsString());
        assertThat(new BigDecimal(ov30Json.get("totalIncomeBase").asText())).isEqualByComparingTo("100000000560.25");
        assertThat(new BigDecimal(ov30Json.get("totalExpensesBase").asText())).isEqualByComparingTo("14000.00");
        assertThat(new BigDecimal(ov30Json.get("netCashMovementBase").asText())).isEqualByComparingTo("99999986560.25");
        assertThat(ov30Json.get("qualifyingTransactionCount").asLong()).isEqualTo(7L);
        // Option 3 display resolution
        assertThat(ov30Json.get("displayResolution").get("status").asText()).isEqualTo("UNAVAILABLE");
        assertThat(ov30Json.get("displayAmounts").isNull()).isTrue();
        // Period-over-period: current 14,000 vs prev 10,000 -> +4,000.00 (+40.00%)
        JsonNode cmp = ov30Json.get("spendingComparison");
        assertThat(cmp.get("applicable").asBoolean()).isTrue();
        assertThat(new BigDecimal(cmp.get("currentPeriodExpensesBase").asText())).isEqualByComparingTo("14000.00");
        assertThat(new BigDecimal(cmp.get("previousPeriodExpensesBase").asText())).isEqualByComparingTo("10000.00");
        assertThat(new BigDecimal(cmp.get("absoluteChangeBase").asText())).isEqualByComparingTo("4000.00");
        assertThat(new BigDecimal(cmp.get("percentageChange").asText())).isEqualByComparingTo("40.00");

        // 8. Verify All Time Overview + Multi-year Monthly Trends (including partial 2024-06 + zero-activity 2025!)
        long expectedAllTimeMonths = ChronoUnit.MONTHS.between(
                YearMonth.from(asOfDate.plusDays(1)),
                YearMonth.from(todayUtc)
        ) + 1;
        // Total all-time qualifying expenses: 15000 (2024-07) + 10000 (prev30d) + 14000 (curr30d) = 39000.00
        BigDecimal expectedAllTimeAvg = new BigDecimal("39000.00")
                .divide(BigDecimal.valueOf(expectedAllTimeMonths), 2, RoundingMode.HALF_UP);

        MvcResult overviewAll = mockMvc.perform(get("/api/v1/analytics/overview?range=all_time")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode ovAllJson = objectMapper.readTree(overviewAll.getResponse().getContentAsString());
        assertThat(ovAllJson.get("excludedHistoricalCount").asLong()).isEqualTo(2L);
        assertThat(new BigDecimal(ovAllJson.get("totalIncomeBase").asText())).isEqualByComparingTo("100000050560.25");
        assertThat(new BigDecimal(ovAllJson.get("totalExpensesBase").asText())).isEqualByComparingTo("39000.00");
        assertThat(ovAllJson.get("applicableReportingMonths").asLong()).isEqualTo(expectedAllTimeMonths);
        assertThat(new BigDecimal(ovAllJson.get("averageMonthlyExpensesBase").asText())).isEqualByComparingTo(expectedAllTimeAvg);
        assertThat(ovAllJson.get("spendingComparison").get("applicable").asBoolean()).isFalse();

        // 9. Verify Multi-year Trends (All Time) returns every month without arbitrary limits & preserves zero-activity months
        MvcResult trendsAll = mockMvc.perform(get("/api/v1/analytics/trends?range=all_time")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode trendsAllJson = objectMapper.readTree(trendsAll.getResponse().getContentAsString());
        assertThat(trendsAllJson.get("comparisonGranularity").asText()).isEqualTo("MONTH");
        JsonNode monthly = trendsAllJson.get("monthlyTrends");
        assertThat(monthly.size()).isEqualTo((int) expectedAllTimeMonths);
        assertThat(monthly.get(0).get("monthKey").asText()).isEqualTo("2024-06");
        assertThat(monthly.get(0).get("transactionCount").asLong()).isZero();
        JsonNode jul2024 = findMonth(monthly, "2024-07");
        assertThat(jul2024).isNotNull();
        assertThat(new BigDecimal(jul2024.get("incomeBase").asText())).isEqualByComparingTo("50000.00");
        assertThat(new BigDecimal(jul2024.get("expenseBase").asText())).isEqualByComparingTo("15000.00");
        // Verify a 2025 zero-activity month has exact 0.00 and transactionCount 0
        JsonNode mid2025 = findMonth(monthly, "2025-06");
        assertThat(mid2025).isNotNull();
        assertThat(mid2025.get("transactionCount").asLong()).isZero();
        assertThat(new BigDecimal(mid2025.get("expenseBase").asText())).isEqualByComparingTo("0.00");

        // Verify short range uses DAY comparison granularity while invalid groupBy=day on all_time > 366d fails cleanly
        mockMvc.perform(get("/api/v1/analytics/trends?range=last_7_days")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.comparisonGranularity").value("DAY"))
                .andExpect(jsonPath("$.comparisonSeries.length()").value(7));

        mockMvc.perform(get("/api/v1/analytics/trends?range=all_time&groupBy=day")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_GROUP_BY"));

        // 10. Verify Category Breakdown & Highest Spending Deterministic Ranking (Last 30 Days):
        // Software: 8450.00 (1 tx, 60.36%) | Alpha Logistics: 2000.00 (2 tx, 14.29%) |
        // Zulu Packaging: 2000.00 (1 tx, 14.29%) | Rent: 1550.00 (1 tx, 11.07%)
        MvcResult catsRes = mockMvc.perform(get("/api/v1/analytics/categories?range=last_30_days")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode catsJson = objectMapper.readTree(catsRes.getResponse().getContentAsString());
        assertThat(new BigDecimal(catsJson.get("totalQualifyingExpensesBase").asText())).isEqualByComparingTo("14000.00");
        JsonNode bd = catsJson.get("breakdown");
        assertThat(bd.size()).isEqualTo(4);
        assertThat(bd.get(0).get("categoryName").asText()).isEqualTo("Software & Tools");
        assertThat(new BigDecimal(bd.get(0).get("percentageShare").asText())).isEqualByComparingTo("60.36");
        // Tie break between Alpha Logistics (2 txns) and Zulu Packaging (1 txn)
        assertThat(bd.get(1).get("categoryName").asText()).isEqualTo("Alpha Logistics");
        assertThat(bd.get(1).get("systemDefault").asBoolean()).isFalse();
        assertThat(bd.get(2).get("categoryName").asText()).isEqualTo("Zulu Packaging");
        assertThat(bd.get(3).get("categoryName").asText()).isEqualTo("Rent & Utilities");
        assertThat(bd.get(3).get("systemDefault").asBoolean()).isTrue();
        // Sales Revenue (INCOME) never appears in expense categories
        for (JsonNode item : bd) {
            assertThat(item.get("categoryName").asText()).isNotEqualTo("Sales Revenue");
        }

        // 11. Verify Invalid Custom Date Range & Unsupported Currency rejected cleanly
        mockMvc.perform(get("/api/v1/analytics/overview?range=custom&startDate=2026-12-10&endDate=2026-12-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_DATE_RANGE"));

        mockMvc.perform(get("/api/v1/analytics/overview?range=this_month&displayCurrency=JPY")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("UNSUPPORTED_DISPLAY_CURRENCY"));

        // 12. Verify Owner B receives strictly Owner B's USD totals (never Owner A's)
        mockMvc.perform(get("/api/v1/analytics/overview?range=last_30_days")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.baseCurrency").value("USD"))
                .andExpect(jsonPath("$.totalIncomeBase").value(9999.00))
                .andExpect(jsonPath("$.totalExpensesBase").value(4444.00));
    }

    private String registerAndGetToken(String fullName, String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "%s",
                                  "email": "%s",
                                  "password": "%s"
                                }
                                """.formatted(fullName, email, password)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private JsonNode fetchJson(String path, String token) throws Exception {
        MvcResult res = mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }

    private long findCategoryId(JsonNode cats, String name, String type) {
        for (JsonNode cat : cats) {
            if (name.equals(cat.get("name").asText()) && type.equals(cat.get("type").asText())) {
                return cat.get("id").asLong();
            }
        }
        throw new IllegalStateException("Category missing: " + name + " (" + type + ")");
    }

    private long createCategory(String token, String name, String type) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "type": "%s"
                                }
                                """.formatted(name, type)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private void createTx(
            String token,
            String type,
            long categoryId,
            LocalDate date,
            String amount,
            String currency,
            String rate,
            String description
    ) throws Exception {
        String rateField = rate != null ? ", \"exchangeRateToBase\": " + rate : "";
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "type": "%s",
                                  "categoryId": %d,
                                  "date": "%s",
                                  "originalAmount": %s,
                                  "originalCurrency": "%s",
                                  "description": "%s"
                                  %s
                                }
                                """.formatted(type, categoryId, date, amount, currency, description, rateField)))
                .andExpect(status().isCreated());
    }

    private JsonNode findMonth(JsonNode monthly, String monthKey) {
        for (JsonNode item : monthly) {
            if (monthKey.equals(item.get("monthKey").asText())) {
                return item;
            }
        }
        return null;
    }
}
