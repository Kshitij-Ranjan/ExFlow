package com.exflow.stage7c;

import com.exflow.analytics.AnalyticsCategoryBreakdownResponse;
import com.exflow.analytics.AnalyticsOverviewResponse;
import com.exflow.analytics.AnalyticsPeriodHelper;
import com.exflow.analytics.AnalyticsRepository;
import com.exflow.analytics.AnalyticsService;
import com.exflow.analytics.AnalyticsTrendsResponse;
import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessService;
import com.exflow.business.OpeningBalance;
import com.exflow.business.OwnedWorkspaceContext;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.common.finance.TransactionType;
import com.exflow.obligation.Obligation;
import com.exflow.obligation.ObligationStatus;
import com.exflow.obligation.ReverseObligationPaymentRequest;
import com.exflow.owner.Owner;
import com.exflow.transaction.SourceObligationType;
import com.exflow.transaction.TransactionOriginType;
import com.exflow.validation.DateValidationHelper;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class Stage7CObligationUnitTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-18T12:00:00Z");
    private static final LocalDate TODAY_UTC = LocalDate.of(2026, 12, 18);

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void reversePaymentRequestRequiresNonBlankReversalReason() {
        ReverseObligationPaymentRequest blank = new ReverseObligationPaymentRequest(
                TODAY_UTC,
                "   ",
                null,
                null,
                null
        );
        assertThat(validator.validate(blank)).isNotEmpty();

        ReverseObligationPaymentRequest valid = new ReverseObligationPaymentRequest(
                TODAY_UTC,
                "Duplicate supplier charge",
                null,
                null,
                null
        );
        assertThat(validator.validate(valid)).isEmpty();
    }

    @Test
    void obligationDerivedOverdueStateRespectsStatusBalanceAndDate() {
        Owner owner = new Owner("O", "o@exflow.test", "$2a$10$h", FIXED_NOW);
        Business biz = new Business(owner, "Biz", "Trade", "Pune", FIXED_NOW);
        Obligation openPastDue = Obligation.createOpen(
                biz, SourceObligationType.RECEIVABLE, "Cust", "Inv", null, null,
                new BigDecimal("1000.00"), "INR", TODAY_UTC.minusDays(10), TODAY_UTC.minusDays(1), FIXED_NOW
        );
        assertThat(openPastDue.isOverdueAt(TODAY_UTC)).isTrue();

        openPastDue.applyReconciledBalances(new BigDecimal("400.00"), FIXED_NOW);
        assertThat(openPastDue.getStatus()).isEqualTo(ObligationStatus.PARTIALLY_PAID);
        assertThat(openPastDue.isOverdueAt(TODAY_UTC)).isTrue();

        openPastDue.applyReconciledBalances(new BigDecimal("1000.00"), FIXED_NOW);
        assertThat(openPastDue.getStatus()).isEqualTo(ObligationStatus.PAID);
        assertThat(openPastDue.isOverdueAt(TODAY_UTC)).isFalse();
    }

    @Test
    void analyticsReconcilesNegativeReversalsWithoutSilentFlooringAndHandlesNegativePriorBaseline() {
        CurrencyRegistry currencyRegistry = new CurrencyRegistry();
        DisplayCurrencyResolver displayResolver = new DisplayCurrencyResolver(currencyRegistry, (a, b) -> Optional.empty());
        AnalyticsPeriodHelper periodHelper = new AnalyticsPeriodHelper(new DateValidationHelper());

        Owner owner = new Owner("Owner", "rev@exflow.test", "$2a$10$h", FIXED_NOW);
        ReflectionTestUtils.setField(owner, "id", 1L);
        Business biz = new Business(owner, "Biz", "Trade", "Pune", FIXED_NOW);
        ReflectionTestUtils.setField(biz, "id", 10L);
        BusinessConfiguration cfg = new BusinessConfiguration(biz, "INR", "INR", FIXED_NOW);
        OpeningBalance ob = new OpeningBalance(biz, new BigDecimal("50000.00"), "INR", LocalDate.of(2026, 9, 1), FIXED_NOW);
        OwnedWorkspaceContext ctx = new OwnedWorkspaceContext(biz, cfg, ob);

        // Current period (Dec): Direct Expense Rent = 15,000; Payable Reversal (Inventory) = 10,000; Receivable Reversal = 4,000
        // => Total Income = -4,000.00; Total Expenses = 15,000 - 10,000 = 5,000.00; Net Cash = -9,000.00
        // Category breakdown: Rent = +15,000.00, Inventory = -10,000.00 => SUM = +5,000.00 == Total Expenses!
        // Prior period had -2,000.00 net expense recovery -> percentageChange = null ("No positive previous-period baseline")
        AnalyticsRepository repo = (AnalyticsRepository) Proxy.newProxyInstance(
                AnalyticsRepository.class.getClassLoader(),
                new Class<?>[]{AnalyticsRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "countExcludedHistoricalInRange" -> 0L;
                    case "aggregateQualifyingByOriginAndType" -> List.of(
                            originProj(TransactionOriginType.DIRECT, TransactionType.EXPENSE, new BigDecimal("15000.00"), 1L),
                            originProj(TransactionOriginType.PAYABLE_REVERSAL, TransactionType.INCOME, new BigDecimal("10000.00"), 1L),
                            originProj(TransactionOriginType.RECEIVABLE_REVERSAL, TransactionType.EXPENSE, new BigDecimal("4000.00"), 1L)
                    );
                    case "sumQualifyingExpensesBetween" -> new BigDecimal("-2000.00");
                    case "aggregateExpenseCategories" -> List.of(
                            catProj(5L, "Rent & Utilities", true, new BigDecimal("15000.00"), 1L)
                    );
                    case "aggregatePayableReversalCategoryOffsets" -> List.of(
                            catProj(4L, "Inventory & Supplies", true, new BigDecimal("10000.00"), 1L)
                    );
                    case "aggregateMonthlyQualifying" -> List.of(
                            monthProj(2026, 12, TransactionOriginType.RECEIVABLE_REVERSAL, TransactionType.EXPENSE, new BigDecimal("4000.00"), 1L),
                            monthProj(2026, 12, TransactionOriginType.PAYABLE_REVERSAL, TransactionType.INCOME, new BigDecimal("10000.00"), 1L),
                            monthProj(2026, 12, TransactionOriginType.DIRECT, TransactionType.EXPENSE, new BigDecimal("15000.00"), 1L)
                    );
                    case "aggregateDailyQualifying" -> List.of();
                    default -> throw new UnsupportedOperationException(method.getName());
                }
        );

        BusinessService stubBiz = new BusinessService(null, null, null, null, currencyRegistry, displayResolver, Clock.fixed(FIXED_NOW, ZoneOffset.UTC)) {
            @Override
            public OwnedWorkspaceContext requireOwnedWorkspace() {
                return ctx;
            }

            @Override
            public DisplayCurrencyResolution resolveDisplayCurrency(BusinessConfiguration c, String req) {
                return displayResolver.resolve("INR", "INR");
            }
        };

        AnalyticsService service = new AnalyticsService(
                stubBiz,
                repo,
                periodHelper,
                currencyRegistry,
                displayResolver,
                Clock.fixed(FIXED_NOW, ZoneOffset.UTC)
        );

        AnalyticsOverviewResponse overview = service.getOverview("this_month", null, null, "INR");
        assertThat(overview.totalIncomeBase()).isEqualByComparingTo("-4000.00");
        assertThat(overview.totalExpensesBase()).isEqualByComparingTo("5000.00");
        assertThat(overview.netCashMovementBase()).isEqualByComparingTo("-9000.00");
        assertThat(overview.totalIncomeBase().subtract(overview.totalExpensesBase()))
                .isEqualByComparingTo(overview.netCashMovementBase());
        assertThat(overview.spendingComparison().previousPeriodExpensesBase()).isEqualByComparingTo("-2000.00");
        assertThat(overview.spendingComparison().percentageChange()).isNull();
        assertThat(overview.spendingComparison().comparisonLabel()).isEqualTo("No positive previous-period baseline");

        AnalyticsCategoryBreakdownResponse categories = service.getCategoryBreakdown("this_month", null, null, "INR");
        assertThat(categories.totalQualifyingExpensesBase()).isEqualByComparingTo("5000.00");
        assertThat(categories.breakdown()).hasSize(2);
        assertThat(categories.breakdown().get(0).categoryName()).isEqualTo("Rent & Utilities");
        assertThat(categories.breakdown().get(0).totalAmountBase()).isEqualByComparingTo("15000.00");
        assertThat(categories.breakdown().get(0).percentageShare()).isNull();
        assertThat(categories.breakdown().get(1).categoryName()).isEqualTo("Inventory & Supplies");
        assertThat(categories.breakdown().get(1).totalAmountBase()).isEqualByComparingTo("-10000.00");
        assertThat(categories.breakdown().get(1).percentageShare()).isNull();
        BigDecimal sumBreakdown = categories.breakdown().stream()
                .map(AnalyticsCategoryBreakdownResponse.CategorySpendItem::totalAmountBase)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(sumBreakdown).isEqualByComparingTo(overview.totalExpensesBase());
        assertThat(categories.highestSpendingCategories()).hasSize(1);
        assertThat(categories.highestSpendingCategories().get(0).categoryName()).isEqualTo("Rent & Utilities");

        AnalyticsTrendsResponse trends = service.getTrends("this_month", null, null, "month", "INR");
        assertThat(trends.monthlyTrends()).hasSize(1);
        assertThat(trends.monthlyTrends().get(0).incomeBase()).isEqualByComparingTo("-4000.00");
        assertThat(trends.monthlyTrends().get(0).expenseBase()).isEqualByComparingTo("5000.00");
        assertThat(trends.monthlyTrends().get(0).netMovementBase()).isEqualByComparingTo("-9000.00");
    }

    private AnalyticsRepository.OriginTypeAggregateProjection originProj(
            TransactionOriginType origin, TransactionType type, BigDecimal amt, long count
    ) {
        return new AnalyticsRepository.OriginTypeAggregateProjection() {
            public TransactionOriginType getOriginType() { return origin; }
            public TransactionType getType() { return type; }
            public BigDecimal getTotalAmount() { return amt; }
            public Long getRowCount() { return count; }
        };
    }

    private AnalyticsRepository.CategorySpendProjection catProj(
            long id, String name, boolean sys, BigDecimal amt, long count
    ) {
        return new AnalyticsRepository.CategorySpendProjection() {
            public Long getCategoryId() { return id; }
            public String getCategoryName() { return name; }
            public Boolean getSystemDefault() { return sys; }
            public BigDecimal getTotalAmount() { return amt; }
            public Long getRowCount() { return count; }
        };
    }

    private AnalyticsRepository.MonthlyTrendProjection monthProj(
            int y, int m, TransactionOriginType origin, TransactionType type, BigDecimal amt, long count
    ) {
        return new AnalyticsRepository.MonthlyTrendProjection() {
            public Integer getYearNumber() { return y; }
            public Integer getMonthNumber() { return m; }
            public TransactionOriginType getOriginType() { return origin; }
            public TransactionType getType() { return type; }
            public BigDecimal getTotalAmount() { return amt; }
            public Long getRowCount() { return count; }
        };
    }
}
