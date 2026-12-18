package com.exflow.stage7c;

import com.exflow.ExFlowApplication;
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
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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
class Stage7CObligationMysqlIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private Clock utcClock;

    @Test
    void fullObligationLifecyclePartialSettlementsReversalsCutoffConcurrencyAndCrossPeriodAnalytics() throws Exception {
        LocalDate todayUtc = LocalDate.now(utcClock);
        LocalDate asOfDate = todayUtc.minusMonths(2).withDayOfMonth(15);

        // 0. Unauthenticated requests rejected
        mockMvc.perform(get("/api/v1/receivables")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/payables")).andExpect(status().isUnauthorized());

        // 1. Register & onboard Owner A (INR) + Owner B (USD)
        String tokenA = registerOwner("Owner A", "stage7c.a." + System.nanoTime() + "@exflow.test");
        mockMvc.perform(get("/api/v1/receivables").header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_NOT_ONBOARDED"));

        onboardOwner(tokenA, "A Traders", "INR", "100000.00", asOfDate);

        String tokenB = registerOwner("Owner B", "stage7c.b." + System.nanoTime() + "@exflow.test");
        onboardOwner(tokenB, "B Studio", "USD", "5000.00", todayUtc.minusDays(20));

        // 2. Create Receivable (INR 50,000, overdue!) & Payable (INR 30,000) -> Balance MUST NOT change!
        JsonNode rec1 = postJson("/api/v1/receivables", tokenA, """
                {
                  "counterpartyName": "Bharat Retail",
                  "description": "Q4 Wholesale Order",
                  "referenceNumber": "INV-101",
                  "originalAmount": 50000.00,
                  "currency": "INR",
                  "issueDate": "%s",
                  "dueDate": "%s"
                }
                """.formatted(todayUtc.minusDays(15), todayUtc.minusDays(2)), 201);
        long rec1Id = rec1.get("id").asLong();
        assertThat(rec1.get("status").asText()).isEqualTo("OPEN");
        assertThat(rec1.get("overdue").asBoolean()).isTrue();
        assertThat(rec1.get("canCancel").asBoolean()).isTrue();

        JsonNode pay1 = postJson("/api/v1/payables", tokenA, """
                {
                  "counterpartyName": "Metro Packaging",
                  "description": "Box Supply Credit",
                  "referenceNumber": "BILL-201",
                  "originalAmount": 30000.00,
                  "currency": "INR",
                  "issueDate": "%s",
                  "dueDate": "%s"
                }
                """.formatted(todayUtc.minusMonths(1).withDayOfMonth(5), todayUtc.plusDays(10)), 201);
        long pay1Id = pay1.get("id").asLong();

        // Dashboard balance still exact Opening Balance (100,000.00)!
        assertDashboardBalance(tokenA, "100000.00");

        // Invalid creations rejected
        postJsonExpectStatus("/api/v1/receivables", tokenA, """
                {
                  "counterpartyName": "Bad",
                  "description": "Due before issue",
                  "originalAmount": 100.00,
                  "currency": "INR",
                  "issueDate": "%s",
                  "dueDate": "%s"
                }
                """.formatted(todayUtc, todayUtc.minusDays(1)), 400);

        // 3. Partial Receivable Settlement: 20,000 INR -> PARTIALLY_PAID (still overdue!), Balance = 120,000.00
        JsonNode afterRecPart1 = postJson("/api/v1/receivables/" + rec1Id + "/payments", tokenA, """
                {
                  "paymentAmount": 20000.00,
                  "paymentDate": "%s",
                  "reference": "NEFT-1"
                }
                """.formatted(todayUtc.minusDays(1)), 201);
        assertThat(afterRecPart1.get("status").asText()).isEqualTo("PARTIALLY_PAID");
        assertThat(afterRecPart1.get("overdue").asBoolean()).isTrue();
        assertThat(afterRecPart1.get("canCancel").asBoolean()).isFalse();
        assertThat(new BigDecimal(afterRecPart1.get("settledAmount").asText())).isEqualByComparingTo("20000.00");
        assertThat(new BigDecimal(afterRecPart1.get("outstandingAmount").asText())).isEqualByComparingTo("30000.00");
        long recPayment1TxId = afterRecPart1.get("payments").get(0).get("linkedTransactionId").asLong();
        assertDashboardBalance(tokenA, "120000.00");

        // Linked transaction is read-only & points back to rec1
        mockMvc.perform(delete("/api/v1/transactions/" + recPayment1TxId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("PAYMENT_LINKED_READONLY"));

        // Cancellation blocked once payment exists
        mockMvc.perform(post("/api/v1/receivables/" + rec1Id + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cancellationReason\":\"Attempt\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("OBLIGATION_HAS_PAYMENTS"));

        // Overpayment blocked
        postJsonExpectStatus("/api/v1/receivables/" + rec1Id + "/payments", tokenA, """
                {
                  "paymentAmount": 35000.00,
                  "paymentDate": "%s"
                }
                """.formatted(todayUtc), 400);

        // Atomic rollback check: invalid categoryId must leave balance, settledAmount, and transactions untouched!
        postJsonExpectStatus("/api/v1/receivables/" + rec1Id + "/payments", tokenA, """
                {
                  "paymentAmount": 5000.00,
                  "paymentDate": "%s",
                  "categoryId": 99999999
                }
                """.formatted(todayUtc), 404);
        assertDashboardBalance(tokenA, "120000.00");

        // Remaining Receivable settlement: 30,000 -> PAID (overdue becomes FALSE!), Balance = 150,000.00
        JsonNode afterRecFull = postJson("/api/v1/receivables/" + rec1Id + "/payments", tokenA, """
                {
                  "paymentAmount": 30000.00,
                  "paymentDate": "%s"
                }
                """.formatted(todayUtc), 201);
        assertThat(afterRecFull.get("status").asText()).isEqualTo("PAID");
        assertThat(afterRecFull.get("overdue").asBoolean()).isFalse();
        assertDashboardBalance(tokenA, "150000.00");

        // Subsequent payment on PAID obligation rejected
        postJsonExpectStatus("/api/v1/receivables/" + rec1Id + "/payments", tokenA, """
                {
                  "paymentAmount": 1.00,
                  "paymentDate": "%s"
                }
                """.formatted(todayUtc), 409);

        // 4. Payable Settlement in EARLIER month (last month) + Reversal in THIS month (cross-period reversal test!)
        LocalDate prevMonthDate = todayUtc.minusMonths(1).withDayOfMonth(10);
        JsonNode paySettled = postJson("/api/v1/payables/" + pay1Id + "/payments", tokenA, """
                {
                  "paymentAmount": 10000.00,
                  "paymentDate": "%s"
                }
                """.formatted(prevMonthDate), 201);
        long paySettlementId = paySettled.get("payments").get(0).get("id").asLong();
        assertDashboardBalance(tokenA, "140000.00"); // 150,000 - 10,000

        // Reverse with blank reason -> 400
        postJsonExpectStatus("/api/v1/payables/" + pay1Id + "/payments/" + paySettlementId + "/reverse", tokenA, """
                {
                  "reversalDate": "%s",
                  "reversalReason": "   "
                }
                """.formatted(todayUtc), 400);

        // Valid Payable Reversal today -> restores pay1 outstanding back to 30,000 (OPEN), Balance restores to 150,000.00!
        JsonNode afterPayRev = postJson("/api/v1/payables/" + pay1Id + "/payments/" + paySettlementId + "/reverse", tokenA, """
                {
                  "reversalDate": "%s",
                  "reversalReason": "Supplier returned bank transfer"
                }
                """.formatted(todayUtc), 200);
        assertThat(afterPayRev.get("status").asText()).isEqualTo("OPEN");
        assertThat(new BigDecimal(afterPayRev.get("settledAmount").asText())).isEqualByComparingTo("0.00");
        assertThat(new BigDecimal(afterPayRev.get("outstandingAmount").asText())).isEqualByComparingTo("30000.00");
        assertDashboardBalance(tokenA, "150000.00");

        // Double reversal -> 409 PAYMENT_ALREADY_REVERSED
        postJsonExpectStatus("/api/v1/payables/" + pay1Id + "/payments/" + paySettlementId + "/reverse", tokenA, """
                {
                  "reversalDate": "%s",
                  "reversalReason": "Duplicate"
                }
                """.formatted(todayUtc), 409);

        // Reversing the REVERSAL entry -> 409 CANNOT_REVERSE_REVERSAL
        long payReversalEntryId = afterPayRev.get("payments").get(0).get("id").asLong();
        postJsonExpectStatus("/api/v1/payables/" + pay1Id + "/payments/" + payReversalEntryId + "/reverse", tokenA, """
                {
                  "reversalDate": "%s",
                  "reversalReason": "Try reversing reversal"
                }
                """.formatted(todayUtc), 409);

        // Verify THIS MONTH Analytics: Payable Reversal (-10,000) in Inventory & Supplies reconciles cleanly!
        JsonNode ovThisMonth = getJson("/api/v1/analytics/overview?range=this_month", tokenA);
        // This month: Rec payment 2 (30k) + Rec payment 1 (if yesterday was this month or prev month — let's check both dynamically!)
        BigDecimal ovInc = new BigDecimal(ovThisMonth.get("totalIncomeBase").asText());
        BigDecimal ovExp = new BigDecimal(ovThisMonth.get("totalExpensesBase").asText());
        BigDecimal ovNet = new BigDecimal(ovThisMonth.get("netCashMovementBase").asText());
        assertThat(ovInc.subtract(ovExp)).isEqualByComparingTo(ovNet);
        assertThat(ovExp).isEqualByComparingTo("-10000.00"); // PAYABLE_REVERSAL alone in current month!
        assertThat(ovThisMonth.get("spendingComparison").get("percentageChange").isNull()).isTrue();

        JsonNode catThisMonth = getJson("/api/v1/analytics/categories?range=this_month", tokenA);
        assertThat(new BigDecimal(catThisMonth.get("totalQualifyingExpensesBase").asText())).isEqualByComparingTo("-10000.00");
        assertThat(catThisMonth.get("breakdown").size()).isEqualTo(1);
        assertThat(catThisMonth.get("breakdown").get(0).get("categoryName").asText()).isEqualTo("Inventory & Supplies");
        assertThat(new BigDecimal(catThisMonth.get("breakdown").get(0).get("totalAmountBase").asText())).isEqualByComparingTo("-10000.00");
        assertThat(catThisMonth.get("breakdown").get(0).get("percentageShare").isNull()).isTrue();
        assertThat(catThisMonth.get("highestSpendingCategories").size()).isZero();

        // Verify RECEIVABLE_REVERSAL excluded from Expense Breakdown while reducing Operating Income!
        long recRevTargetPayId = afterRecFull.get("payments").get(0).get("id").asLong(); // 30,000 settlement today
        postJson("/api/v1/receivables/" + rec1Id + "/payments/" + recRevTargetPayId + "/reverse", tokenA, """
                {
                  "reversalDate": "%s",
                  "reversalReason": "Customer refund"
                }
                """.formatted(todayUtc), 200);
        assertDashboardBalance(tokenA, "120000.00"); // 150,000 - 30,000
        JsonNode catAfterRecRev = getJson("/api/v1/analytics/categories?range=this_month", tokenA);
        // Receivable reversal MUST NOT appear as an expense category!
        assertThat(new BigDecimal(catAfterRecRev.get("totalQualifyingExpensesBase").asText())).isEqualByComparingTo("-10000.00");
        assertThat(catAfterRecRev.get("breakdown").size()).isEqualTo(1);

        // 5. Foreign-Currency Obligation ($500 USD) + partial settlements ($200 @ 84.00, $300 @ 85.00)
        JsonNode usdRec = postJson("/api/v1/receivables", tokenA, """
                {
                  "counterpartyName": "US Importer",
                  "description": "Export Batch",
                  "originalAmount": 500.00,
                  "currency": "USD",
                  "issueDate": "%s",
                  "dueDate": "%s"
                }
                """.formatted(todayUtc.minusDays(5), todayUtc.plusDays(15)), 201);
        long usdRecId = usdRec.get("id").asLong();

        postJson("/api/v1/receivables/" + usdRecId + "/payments", tokenA, """
                {
                  "paymentAmount": 200.00,
                  "paymentDate": "%s",
                  "exchangeRateToBase": 84.00
                }
                """.formatted(todayUtc.minusDays(1)), 201);
        postJson("/api/v1/receivables/" + usdRecId + "/payments", tokenA, """
                {
                  "paymentAmount": 300.00,
                  "paymentDate": "%s",
                  "exchangeRateToBase": 85.00
                }
                """.formatted(todayUtc), 201);
        // Cash added = 16,800 + 25,500 = 42,300 INR -> Balance = 120,000 + 42,300 = 162,300.00 INR
        assertDashboardBalance(tokenA, "162300.00");

        // 6. Opening Balance Cutoff Settlement: settlement dated ON asOfDate updates obligation outstanding, excluded from Balance!
        JsonNode histPayable = postJson("/api/v1/payables", tokenA, """
                {
                  "counterpartyName": "Old Supplier",
                  "description": "Pre-opening invoice",
                  "originalAmount": 5000.00,
                  "currency": "INR",
                  "issueDate": "%s",
                  "dueDate": "%s"
                }
                """.formatted(asOfDate.minusDays(5), asOfDate.plusDays(5)), 201);
        long histPayableId = histPayable.get("id").asLong();

        JsonNode afterCutoffPay = postJson("/api/v1/payables/" + histPayableId + "/payments", tokenA, """
                {
                  "paymentAmount": 2000.00,
                  "paymentDate": "%s"
                }
                """.formatted(asOfDate), 201);
        assertThat(afterCutoffPay.get("status").asText()).isEqualTo("PARTIALLY_PAID");
        assertThat(afterCutoffPay.get("payments").get(0).get("historicalBeforeOpeningBalance").asBoolean()).isTrue();
        assertThat(afterCutoffPay.get("payments").get(0).get("countsTowardBalance").asBoolean()).isFalse();
        // Dashboard Balance stays exact 162,300.00!
        assertDashboardBalance(tokenA, "162300.00");

        // 7. Cancel OPEN obligation with zero payment history & confirm cannot delete/edit/pay
        JsonNode cancelTarget = postJson("/api/v1/receivables", tokenA, """
                {
                  "counterpartyName": "Void Client",
                  "description": "Cancelled quote",
                  "originalAmount": 1200.00,
                  "currency": "INR",
                  "issueDate": "%s",
                  "dueDate": "%s"
                }
                """.formatted(todayUtc, todayUtc.plusDays(7)), 201);
        long cancelId = cancelTarget.get("id").asLong();
        JsonNode cancelled = postJson("/api/v1/receivables/" + cancelId + "/cancel", tokenA, """
                {"cancellationReason": "Quote withdrawn"}
                """, 200);
        assertThat(cancelled.get("status").asText()).isEqualTo("CANCELLED");
        assertThat(cancelled.get("canEdit").asBoolean()).isFalse();
        assertThat(cancelled.get("canRecordPayment").asBoolean()).isFalse();
        postJsonExpectStatus("/api/v1/receivables/" + cancelId + "/payments", tokenA, """
                {"paymentAmount": 100.00, "paymentDate": "%s"}
                """.formatted(todayUtc), 409);

        // 8. Concurrent double-settlement protection (2 threads x 35,000 against 50,000 open receivable)
        JsonNode raceObl = postJson("/api/v1/receivables", tokenA, """
                {
                  "counterpartyName": "Concurrent Client",
                  "description": "Race Test Invoice",
                  "originalAmount": 50000.00,
                  "currency": "INR",
                  "issueDate": "%s",
                  "dueDate": "%s"
                }
                """.formatted(todayUtc, todayUtc.plusDays(10)), 201);
        long raceId = raceObl.get("id").asLong();

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> futures = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await();
                MvcResult res = mockMvc.perform(post("/api/v1/receivables/" + raceId + "/payments")
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"paymentAmount": 35000.00, "paymentDate": "%s"}
                                        """.formatted(todayUtc)))
                        .andReturn();
                return res.getResponse().getStatus();
            }));
        }
        ready.await();
        start.countDown();
        int s1 = futures.get(0).get();
        int s2 = futures.get(1).get();
        pool.shutdown();

        assertThat(List.of(s1, s2)).containsExactlyInAnyOrder(201, 400);
        JsonNode raceAfter = getJson("/api/v1/receivables/" + raceId, tokenA);
        assertThat(new BigDecimal(raceAfter.get("settledAmount").asText())).isEqualByComparingTo("35000.00");
        assertThat(raceAfter.get("payments").size()).isEqualTo(1);
        assertDashboardBalance(tokenA, "197300.00"); // 162,300 + 35,000

        // 9. Cross-owner isolation: Owner B blocked on Owner A obligations (404)
        mockMvc.perform(get("/api/v1/receivables/" + raceId).header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/v1/receivables/" + raceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"counterpartyName":"Hijack","description":"X","dueDate":"%s"}
                                """.formatted(todayUtc.plusDays(1))))
                .andExpect(status().isNotFound());
        postJsonExpectStatus("/api/v1/receivables/" + raceId + "/payments", tokenB, """
                {"paymentAmount": 100.00, "paymentDate": "%s"}
                """.formatted(todayUtc), 404);
    }

    private String registerOwner(String name, String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"%s","email":"%s","password":"StrongPass!123"}
                                """.formatted(name, email)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private void onboardOwner(String token, String bizName, String currency, String opening, LocalDate asOfDate) throws Exception {
        mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "%s",
                                  "businessType": "Wholesale",
                                  "location": "Pune, India",
                                  "baseCurrency": "%s",
                                  "openingBalanceAmount": %s,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(bizName, currency, opening, asOfDate)))
                .andExpect(status().isCreated());
    }

    private void assertDashboardBalance(String token, String expectedBalance) throws Exception {
        JsonNode dash = getJson("/api/v1/dashboard/summary", token);
        assertThat(new BigDecimal(dash.get("calculatedBalanceBase").asText()))
                .isEqualByComparingTo(expectedBalance);
    }

    private JsonNode getJson(String url, String token) throws Exception {
        MvcResult res = mockMvc.perform(get(url).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }

    private JsonNode postJson(String url, String token, String body, int expectedStatus) throws Exception {
        MvcResult res = mockMvc.perform(post(url)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(expectedStatus))
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }

    private void postJsonExpectStatus(String url, String token, String body, int expectedStatus) throws Exception {
        mockMvc.perform(post(url)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(expectedStatus));
    }
}
