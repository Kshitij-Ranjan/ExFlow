package com.exflow.stage7b;

import com.exflow.analytics.AnalyticsCategoryBreakdownResponse;
import com.exflow.analytics.AnalyticsOverviewResponse;
import com.exflow.analytics.AnalyticsPeriodHelper;
import com.exflow.analytics.AnalyticsPeriodHelper.AggregationGranularity;
import com.exflow.analytics.AnalyticsPeriodHelper.ResolvedAnalyticsPeriod;
import com.exflow.analytics.AnalyticsRepository;
import com.exflow.analytics.AnalyticsService;
import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessService;
import com.exflow.business.OpeningBalance;
import com.exflow.business.OwnedWorkspaceContext;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.common.finance.TransactionType;
import com.exflow.exception.ExFlowException;
import com.exflow.owner.Owner;
import com.exflow.transaction.TransactionOriginType;
import com.exflow.validation.DateValidationHelper;
import org.junit.jupiter.api.BeforeEach;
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
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class Stage7BAnalyticsUnitTest {

    private static final Instant FIXED_INSTANT = Instant.parse("2026-12-17T12:00:00Z");
    private static final LocalDate TODAY_UTC = LocalDate.of(2026, 12, 17);

    private AnalyticsPeriodHelper periodHelper;
    private CurrencyRegistry currencyRegistry;
    private DisplayCurrencyResolver displayCurrencyResolver;

    @BeforeEach
    void setUp() {
        periodHelper = new AnalyticsPeriodHelper(new DateValidationHelper());
        currencyRegistry = new CurrencyRegistry();
        displayCurrencyResolver = new DisplayCurrencyResolver(currencyRegistry, (base, req) -> Optional.empty());
    }

    @Test
    void periodHelperResolvesPresetsQualifyingMonthsAndPreviousWindowsDeterministically() {
        LocalDate asOfDate = LocalDate.of(2026, 10, 15);

        ResolvedAnalyticsPeriod thisMonth = periodHelper.resolvePeriod("this_month", null, null, asOfDate, TODAY_UTC);
        assertThat(thisMonth.appliedStartDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(thisMonth.appliedEndDate()).isEqualTo(TODAY_UTC);
        assertThat(thisMonth.effectiveQualifyingStartDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(thisMonth.applicableReportingMonths()).isEqualTo(1);
        assertThat(thisMonth.previousPeriodStart()).isEqualTo(LocalDate.of(2026, 11, 14));
        assertThat(thisMonth.previousPeriodEnd()).isEqualTo(LocalDate.of(2026, 11, 30));

        // 30 days spanning Nov 18 .. Dec 17 -> 2 touched calendar months
        ResolvedAnalyticsPeriod last30 = periodHelper.resolvePeriod("last_30_days", null, null, asOfDate, TODAY_UTC);
        assertThat(last30.appliedStartDate()).isEqualTo(LocalDate.of(2026, 11, 18));
        assertThat(last30.applicableReportingMonths()).isEqualTo(2);
        assertThat(last30.previousPeriodStart()).isEqualTo(LocalDate.of(2026, 10, 19));
        assertThat(last30.previousPeriodEnd()).isEqualTo(LocalDate.of(2026, 11, 17));

        // All time since asOfDate + 1d (Oct 16 .. Dec 17) -> Oct, Nov, Dec = 3 calendar months
        ResolvedAnalyticsPeriod allTime = periodHelper.resolvePeriod("all_time", null, null, asOfDate, TODAY_UTC);
        assertThat(allTime.appliedStartDate()).isNull();
        assertThat(allTime.appliedEndDate()).isNull();
        assertThat(allTime.effectiveQualifyingStartDate()).isEqualTo(LocalDate.of(2026, 10, 16));
        assertThat(allTime.effectiveQualifyingEndDate()).isEqualTo(TODAY_UTC);
        assertThat(allTime.applicableReportingMonths()).isEqualTo(3);
        assertThat(allTime.previousPeriodStart()).isNull();

        // Cross-year custom span Nov 2025 .. Feb 2026 -> 4 months
        ResolvedAnalyticsPeriod crossYear = periodHelper.resolvePeriod(
                "custom",
                LocalDate.of(2025, 11, 20),
                LocalDate.of(2026, 2, 10),
                LocalDate.of(2025, 1, 1),
                TODAY_UTC
        );
        assertThat(crossYear.applicableReportingMonths()).isEqualTo(4);

        // Fully pre-opening custom range -> 0 qualifying months
        ResolvedAnalyticsPeriod preOpening = periodHelper.resolvePeriod(
                "custom",
                LocalDate.of(2026, 10, 1),
                LocalDate.of(2026, 10, 15),
                asOfDate,
                TODAY_UTC
        );
        assertThat(preOpening.hasQualifyingWindow()).isFalse();
        assertThat(preOpening.applicableReportingMonths()).isZero();
    }

    @Test
    void periodHelperRejectsInvalidRangesAndExcessiveDailyGrouping() {
        LocalDate asOfDate = LocalDate.of(2024, 1, 1);

        assertThatThrownBy(() -> periodHelper.resolvePeriod("quarterly", null, null, asOfDate, TODAY_UTC))
                .isInstanceOf(ExFlowException.class)
                .extracting(e -> ((ExFlowException) e).getErrorCode())
                .isEqualTo("INVALID_DATE_RANGE");

        assertThatThrownBy(() -> periodHelper.resolvePeriod(
                "custom",
                LocalDate.of(2026, 12, 15),
                LocalDate.of(2026, 12, 1),
                asOfDate,
                TODAY_UTC
        ))
                .isInstanceOf(ExFlowException.class)
                .extracting(e -> ((ExFlowException) e).getErrorCode())
                .isEqualTo("INVALID_DATE_RANGE");

        assertThatThrownBy(() -> periodHelper.normalizeGroupBy("hourly"))
                .isInstanceOf(ExFlowException.class)
                .extracting(e -> ((ExFlowException) e).getErrorCode())
                .isEqualTo("INVALID_GROUP_BY");

        ResolvedAnalyticsPeriod multiYear = periodHelper.resolvePeriod(
                "custom",
                LocalDate.of(2024, 1, 2),
                LocalDate.of(2026, 12, 17),
                asOfDate,
                TODAY_UTC
        );
        assertThat(periodHelper.resolveGranularity("auto", multiYear)).isEqualTo(AggregationGranularity.MONTH);
        assertThatThrownBy(() -> periodHelper.resolveGranularity("day", multiYear))
                .isInstanceOf(ExFlowException.class)
                .extracting(e -> ((ExFlowException) e).getErrorCode())
                .isEqualTo("INVALID_GROUP_BY");
    }

    @Test
    void overviewComputesExactBigDecimalMetricsAndSafeZeroBaselineComparisons() {
        OwnedWorkspaceContext ctx = stubWorkspace("INR", LocalDate.of(2026, 10, 15), "USD");
        AtomicReference<BigDecimal> previousExpenseRef = new AtomicReference<>(new BigDecimal("10000.00"));

        AnalyticsRepository repo = stubRepository(
                2L,
                List.of(
                        typeProjection(TransactionOriginType.DIRECT, TransactionType.INCOME, new BigDecimal("25000.50"), 3L),
                        typeProjection(TransactionOriginType.DIRECT, TransactionType.EXPENSE, new BigDecimal("12000.00"), 4L)
                ),
                previousExpenseRef,
                List.of()
        );
        AnalyticsService service = buildAnalyticsService(ctx, repo);

        AnalyticsOverviewResponse response = service.getOverview("last_30_days", null, null, null);

        assertThat(response.totalIncomeBase()).isEqualByComparingTo("25000.50");
        assertThat(response.totalExpensesBase()).isEqualByComparingTo("12000.00");
        assertThat(response.netCashMovementBase()).isEqualByComparingTo("13000.50");
        assertThat(response.applicableReportingMonths()).isEqualTo(2);
        assertThat(response.averageMonthlyExpensesBase()).isEqualByComparingTo("6000.00");
        assertThat(response.excludedHistoricalCount()).isEqualTo(2L);
        assertThat(response.displayResolution().status().name()).isEqualTo("UNAVAILABLE");
        assertThat(response.displayAmounts()).isNull();

        assertThat(response.spendingComparison().applicable()).isTrue();
        assertThat(response.spendingComparison().currentPeriodExpensesBase()).isEqualByComparingTo("12000.00");
        assertThat(response.spendingComparison().previousPeriodExpensesBase()).isEqualByComparingTo("10000.00");
        assertThat(response.spendingComparison().absoluteChangeBase()).isEqualByComparingTo("2000.00");
        assertThat(response.spendingComparison().percentageChange()).isEqualByComparingTo("20.00");
        assertThat(response.spendingComparison().baselineStatus()).isEqualTo("COMPARABLE");

        // Zero previous baseline -> no division by zero
        previousExpenseRef.set(BigDecimal.ZERO);
        AnalyticsOverviewResponse zeroBaseline = service.getOverview("last_30_days", null, null, "INR");
        assertThat(zeroBaseline.spendingComparison().percentageChange()).isNull();
        assertThat(zeroBaseline.spendingComparison().baselineStatus()).isEqualTo("NO_PREVIOUS_BASELINE");
        assertThat(zeroBaseline.spendingComparison().comparisonLabel()).isEqualTo("No previous-period baseline");
    }

    @Test
    void categoryBreakdownOmitsPercentageWhenZeroExpensesExist() {
        OwnedWorkspaceContext ctx = stubWorkspace("INR", LocalDate.of(2026, 10, 15), "INR");
        AnalyticsRepository repo = stubRepository(0L, List.of(), new AtomicReference<>(BigDecimal.ZERO), List.of());
        AnalyticsService service = buildAnalyticsService(ctx, repo);

        AnalyticsCategoryBreakdownResponse breakdown = service.getCategoryBreakdown("this_month", null, null, null);
        assertThat(breakdown.totalQualifyingExpensesBase()).isEqualByComparingTo("0.00");
        assertThat(breakdown.breakdown()).isEmpty();
        assertThat(breakdown.highestSpendingCategories()).isEmpty();
    }

    private AnalyticsService buildAnalyticsService(OwnedWorkspaceContext ctx, AnalyticsRepository repo) {
        BusinessService stubBusinessService = new BusinessService(
                null,
                null,
                null,
                null,
                currencyRegistry,
                displayCurrencyResolver,
                Clock.fixed(FIXED_INSTANT, ZoneOffset.UTC)
        ) {
            @Override
            public OwnedWorkspaceContext requireOwnedWorkspace() {
                return ctx;
            }

            @Override
            public DisplayCurrencyResolution resolveDisplayCurrency(BusinessConfiguration config, String requested) {
                String target = (requested == null || requested.isBlank()) ? config.getDisplayCurrency() : requested;
                return displayCurrencyResolver.resolve(config.getBaseCurrency(), target);
            }
        };

        return new AnalyticsService(
                stubBusinessService,
                repo,
                periodHelper,
                currencyRegistry,
                displayCurrencyResolver,
                Clock.fixed(FIXED_INSTANT, ZoneOffset.UTC)
        );
    }

    private AnalyticsRepository stubRepository(
            long excludedHistoricalCount,
            List<AnalyticsRepository.OriginTypeAggregateProjection> typeAggs,
            AtomicReference<BigDecimal> previousExpenseRef,
            List<AnalyticsRepository.CategorySpendProjection> categoryAggs
    ) {
        return (AnalyticsRepository) Proxy.newProxyInstance(
                AnalyticsRepository.class.getClassLoader(),
                new Class<?>[]{AnalyticsRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "countExcludedHistoricalInRange" -> excludedHistoricalCount;
                    case "aggregateQualifyingByOriginAndType" -> typeAggs;
                    case "sumQualifyingExpensesBetween" -> previousExpenseRef.get();
                    case "aggregateExpenseCategories" -> categoryAggs;
                    case "aggregatePayableReversalCategoryOffsets",
                         "aggregateDailyQualifying",
                         "aggregateMonthlyQualifying" -> List.of();
                    default -> throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );
    }

    private OwnedWorkspaceContext stubWorkspace(String baseCurrency, LocalDate asOfDate, String displayCurrency) {
        Owner owner = new Owner("Analytics Owner", "analytics.unit@exflow.test", "$2a$10$hash", FIXED_INSTANT);
        ReflectionTestUtils.setField(owner, "id", 1L);
        Business business = new Business(owner, "Analytics Co", "Services", "Bengaluru", FIXED_INSTANT);
        ReflectionTestUtils.setField(business, "id", 10L);
        BusinessConfiguration config = new BusinessConfiguration(business, baseCurrency, displayCurrency, FIXED_INSTANT);
        OpeningBalance openingBalance = new OpeningBalance(business, new BigDecimal("-50000.00"), baseCurrency, asOfDate, FIXED_INSTANT);
        return new OwnedWorkspaceContext(business, config, openingBalance);
    }

    private AnalyticsRepository.OriginTypeAggregateProjection typeProjection(
            TransactionOriginType originType,
            TransactionType type,
            BigDecimal total,
            long count
    ) {
        return new AnalyticsRepository.OriginTypeAggregateProjection() {
            @Override
            public TransactionOriginType getOriginType() {
                return originType;
            }

            @Override
            public TransactionType getType() {
                return type;
            }

            @Override
            public BigDecimal getTotalAmount() {
                return total;
            }

            @Override
            public Long getRowCount() {
                return count;
            }
        };
    }
}
