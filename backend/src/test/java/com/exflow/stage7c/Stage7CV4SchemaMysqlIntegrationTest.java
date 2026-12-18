package com.exflow.stage7c;

import com.exflow.ExFlowApplication;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.support.DependencyInjectionTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextBeforeModesTestExecutionListener;
import org.springframework.test.context.support.DirtiesContextTestExecutionListener;
import org.springframework.test.context.transaction.TransactionalTestExecutionListener;
import org.springframework.test.context.web.ServletTestExecutionListener;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.time.Clock;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
class Stage7CV4SchemaMysqlIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private Clock utcClock;

    @Test
    void v4MigrationEnforcesCompositeFksReversalReasonIntegrityAndExistingDirectRows() throws Exception {
        Integer flywayV4Count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE version = '4' AND success = 1",
                Integer.class
        );
        assertThat(flywayV4Count).isEqualTo(1);

        LocalDate todayUtc = LocalDate.now(utcClock);
        String email = "stage7c.v4." + System.nanoTime() + "@exflow.test";
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Schema Owner",
                                  "email": "%s",
                                  "password": "StrongPass!123"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn();
        String token = objectMapper.readTree(reg.getResponse().getContentAsString()).get("accessToken").asText();

        MvcResult onboard = mockMvc.perform(post("/api/v1/onboarding/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "businessName": "Schema Traders",
                                  "businessType": "Trade",
                                  "location": "Delhi, India",
                                  "baseCurrency": "INR",
                                  "openingBalanceAmount": 10000.00,
                                  "openingBalanceDate": "%s"
                                }
                                """.formatted(todayUtc.minusDays(10))))
                .andExpect(status().isCreated())
                .andReturn();
        long businessId = objectMapper.readTree(onboard.getResponse().getContentAsString()).get("businessId").asLong();

        MvcResult catsRes = mockMvc.perform(get("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode cats = objectMapper.readTree(catsRes.getResponse().getContentAsString());
        long incomeCatId = findCategoryId(cats, "INCOME");
        long expenseCatId = findCategoryId(cats, "EXPENSE");

        long obl1Id = insertObligation(businessId, "RECEIVABLE", "1000.0000", "200.0000", "800.0000", "PARTIALLY_PAID", todayUtc);
        long obl2Id = insertObligation(businessId, "RECEIVABLE", "1000.0000", "0.0000", "1000.0000", "OPEN", todayUtc);

        long settlement1Id = insertSettlement(businessId, obl1Id, "RECEIVABLE", "INCOME", "200.0000", incomeCatId, todayUtc);

        // 1. Category type mismatch on obligation_payments MUST fail (EXPENSE category on RECEIVABLE SETTLEMENT -> INCOME)
        assertThatThrownBy(() -> insertSettlement(businessId, obl1Id, "RECEIVABLE", "INCOME", "100.0000", expenseCatId, todayUtc))
                .isInstanceOf(DataAccessException.class);

        // 2. Cross-obligation mismatch on transactions (payment belongs to obl1Id, source_obligation_id = obl2Id) MUST fail
        assertThatThrownBy(() -> jdbcTemplate.update("""
                INSERT INTO transactions (
                    business_id, category_id, type, description, transaction_date,
                    original_amount, original_currency, exchange_rate_to_base, exchange_rate_source,
                    exchange_rate_captured_at, amount_base, base_currency,
                    origin_type, source_obligation_type, source_obligation_id, source_payment_id,
                    created_at, updated_at
                ) VALUES (?, ?, 'INCOME', 'Cross Obligation Mismatch', ?, 200.0000, 'INR', 1.00000000, 'BASE_CURRENCY',
                    UTC_TIMESTAMP(6), 200.0000, 'INR', 'RECEIVABLE_PAYMENT', 'RECEIVABLE', ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
                """,
                businessId, incomeCatId, Date.valueOf(todayUtc), obl2Id, settlement1Id
        )).isInstanceOf(DataAccessException.class);

        // 3. Reversed SETTLEMENT with NULL or blank reversal_reason MUST fail
        assertThatThrownBy(() -> jdbcTemplate.update("""
                UPDATE obligation_payments
                SET is_reversed = TRUE, reversed_at = UTC_TIMESTAMP(6), reversal_reason = '   '
                WHERE id = ?
                """,
                settlement1Id
        )).isInstanceOf(DataAccessException.class);

        // Mark settlement1 reversed with valid non-blank reason
        jdbcTemplate.update("""
                UPDATE obligation_payments
                SET is_reversed = TRUE, reversed_at = UTC_TIMESTAMP(6), reversal_reason = 'Bounced check'
                WHERE id = ?
                """,
                settlement1Id
        );

        // 4. REVERSAL row carrying non-null reversal_reason MUST fail
        assertThatThrownBy(() -> jdbcTemplate.update("""
                INSERT INTO obligation_payments (
                    business_id, obligation_id, obligation_type, entry_type, transaction_type,
                    reversed_payment_id, reversed_entry_type, payment_amount, payment_currency, payment_date,
                    exchange_rate_to_base, exchange_rate_source, exchange_rate_captured_at,
                    amount_base, base_currency, category_id, is_reversed, reversal_reason, created_at
                ) VALUES (?, ?, 'RECEIVABLE', 'REVERSAL', 'EXPENSE', ?, 'SETTLEMENT',
                    200.0000, 'INR', ?, 1.00000000, 'BASE_CURRENCY', UTC_TIMESTAMP(6),
                    200.0000, 'INR', ?, FALSE, 'Not allowed on reversal', UTC_TIMESTAMP(6))
                """,
                businessId, obl1Id, settlement1Id, Date.valueOf(todayUtc), expenseCatId
        )).isInstanceOf(DataAccessException.class);

        // Valid REVERSAL row succeeds
        GeneratedKeyHolder revKh = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement("""
                    INSERT INTO obligation_payments (
                        business_id, obligation_id, obligation_type, entry_type, transaction_type,
                        reversed_payment_id, reversed_entry_type, payment_amount, payment_currency, payment_date,
                        exchange_rate_to_base, exchange_rate_source, exchange_rate_captured_at,
                        amount_base, base_currency, category_id, is_reversed, created_at
                    ) VALUES (?, ?, 'RECEIVABLE', 'REVERSAL', 'EXPENSE', ?, 'SETTLEMENT',
                        200.0000, 'INR', ?, 1.00000000, 'BASE_CURRENCY', UTC_TIMESTAMP(6),
                        200.0000, 'INR', ?, FALSE, UTC_TIMESTAMP(6))
                    """, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, businessId);
            ps.setLong(2, obl1Id);
            ps.setLong(3, settlement1Id);
            ps.setDate(4, Date.valueOf(todayUtc));
            ps.setLong(5, expenseCatId);
            return ps;
        }, revKh);
        long reversalId = revKh.getKey().longValue();

        // 5. Reversing same settlement twice MUST fail (uk_obl_pay_reversed_once)
        assertThatThrownBy(() -> jdbcTemplate.update("""
                INSERT INTO obligation_payments (
                    business_id, obligation_id, obligation_type, entry_type, transaction_type,
                    reversed_payment_id, reversed_entry_type, payment_amount, payment_currency, payment_date,
                    exchange_rate_to_base, exchange_rate_source, exchange_rate_captured_at,
                    amount_base, base_currency, category_id, is_reversed, created_at
                ) VALUES (?, ?, 'RECEIVABLE', 'REVERSAL', 'EXPENSE', ?, 'SETTLEMENT',
                    200.0000, 'INR', ?, 1.00000000, 'BASE_CURRENCY', UTC_TIMESTAMP(6),
                    200.0000, 'INR', ?, FALSE, UTC_TIMESTAMP(6))
                """,
                businessId, obl1Id, settlement1Id, Date.valueOf(todayUtc), expenseCatId
        )).isInstanceOf(DataAccessException.class);

        // 6. Reversing a REVERSAL MUST fail (fk_obl_pay_reversed_settlement requires entry_type = SETTLEMENT)
        assertThatThrownBy(() -> jdbcTemplate.update("""
                INSERT INTO obligation_payments (
                    business_id, obligation_id, obligation_type, entry_type, transaction_type,
                    reversed_payment_id, reversed_entry_type, payment_amount, payment_currency, payment_date,
                    exchange_rate_to_base, exchange_rate_source, exchange_rate_captured_at,
                    amount_base, base_currency, category_id, is_reversed, created_at
                ) VALUES (?, ?, 'RECEIVABLE', 'REVERSAL', 'EXPENSE', ?, 'SETTLEMENT',
                    200.0000, 'INR', ?, 1.00000000, 'BASE_CURRENCY', UTC_TIMESTAMP(6),
                    200.0000, 'INR', ?, FALSE, UTC_TIMESTAMP(6))
                """,
                businessId, obl1Id, reversalId, Date.valueOf(todayUtc), expenseCatId
        )).isInstanceOf(DataAccessException.class);

        // 7. Over-settled obligation amounts check MUST fail
        assertThatThrownBy(() -> insertObligation(businessId, "RECEIVABLE", "500.0000", "600.0000", "-100.0000", "PAID", todayUtc))
                .isInstanceOf(DataAccessException.class);
    }

    private long findCategoryId(JsonNode cats, String type) {
        for (JsonNode c : cats) {
            if (type.equals(c.get("type").asText())) return c.get("id").asLong();
        }
        throw new IllegalStateException("Missing category type: " + type);
    }

    private long insertObligation(
            long businessId,
            String type,
            String original,
            String settled,
            String outstanding,
            String status,
            LocalDate date
    ) {
        GeneratedKeyHolder kh = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement("""
                    INSERT INTO obligations (
                        business_id, obligation_type, counterparty_name, description,
                        original_amount, settled_amount, outstanding_amount, currency,
                        issue_date, due_date, status, version, created_at, updated_at
                    ) VALUES (?, ?, 'Counterparty', 'Schema Test Invoice', ?, ?, ?, 'INR',
                        ?, ?, ?, 0, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
                    """, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, businessId);
            ps.setString(2, type);
            ps.setBigDecimal(3, new java.math.BigDecimal(original));
            ps.setBigDecimal(4, new java.math.BigDecimal(settled));
            ps.setBigDecimal(5, new java.math.BigDecimal(outstanding));
            ps.setDate(6, Date.valueOf(date.minusDays(5)));
            ps.setDate(7, Date.valueOf(date.plusDays(15)));
            ps.setString(8, status);
            return ps;
        }, kh);
        return kh.getKey().longValue();
    }

    private long insertSettlement(
            long businessId,
            long obligationId,
            String oblType,
            String txType,
            String amount,
            long categoryId,
            LocalDate date
    ) {
        GeneratedKeyHolder kh = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement("""
                    INSERT INTO obligation_payments (
                        business_id, obligation_id, obligation_type, entry_type, transaction_type,
                        payment_amount, payment_currency, payment_date,
                        exchange_rate_to_base, exchange_rate_source, exchange_rate_captured_at,
                        amount_base, base_currency, category_id, is_reversed, created_at
                    ) VALUES (?, ?, ?, 'SETTLEMENT', ?, ?, 'INR', ?,
                        1.00000000, 'BASE_CURRENCY', UTC_TIMESTAMP(6), ?, 'INR', ?, FALSE, UTC_TIMESTAMP(6))
                    """, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, businessId);
            ps.setLong(2, obligationId);
            ps.setString(3, oblType);
            ps.setString(4, txType);
            ps.setBigDecimal(5, new java.math.BigDecimal(amount));
            ps.setDate(6, Date.valueOf(date));
            ps.setBigDecimal(7, new java.math.BigDecimal(amount));
            ps.setLong(8, categoryId);
            return ps;
        }, kh);
        return kh.getKey().longValue();
    }
}
