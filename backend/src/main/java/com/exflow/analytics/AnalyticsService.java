package com.exflow.analytics;

import com.exflow.analytics.AnalyticsCategoryBreakdownResponse.CategorySpendItem;
import com.exflow.analytics.AnalyticsOverviewResponse.ComparisonDisplayAmounts;
import com.exflow.analytics.AnalyticsOverviewResponse.OverviewDisplayAmounts;
import com.exflow.analytics.AnalyticsOverviewResponse.SpendingComparisonSummary;
import com.exflow.analytics.AnalyticsPeriodHelper.AggregationGranularity;
import com.exflow.analytics.AnalyticsPeriodHelper.ResolvedAnalyticsPeriod;
import com.exflow.analytics.AnalyticsTrendsResponse.MonthlyTrendItem;
import com.exflow.analytics.AnalyticsTrendsResponse.TrendBucketItem;
import com.exflow.analytics.AnalyticsTrendsResponse.TrendDisplayAmounts;
import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessService;
import com.exflow.business.OpeningBalance;
import com.exflow.business.OwnedWorkspaceContext;
import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.common.finance.TransactionType;
import com.exflow.transaction.TransactionOriginType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class AnalyticsService {

    private static final int TOP_CATEGORIES_LIMIT = 5;
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);
    private static final DateTimeFormatter SHORT_DAY_LABEL = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);
    private static final DateTimeFormatter SHORT_MONTH_LABEL = DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH);

    private final BusinessService businessService;
    private final AnalyticsRepository analyticsRepository;
    private final AnalyticsPeriodHelper periodHelper;
    private final CurrencyRegistry currencyRegistry;
    private final DisplayCurrencyResolver displayCurrencyResolver;
    private final Clock utcClock;

    public AnalyticsService(
            BusinessService businessService,
            AnalyticsRepository analyticsRepository,
            AnalyticsPeriodHelper periodHelper,
            CurrencyRegistry currencyRegistry,
            DisplayCurrencyResolver displayCurrencyResolver,
            Clock utcClock
    ) {
        this.businessService = businessService;
        this.analyticsRepository = analyticsRepository;
        this.periodHelper = periodHelper;
        this.currencyRegistry = currencyRegistry;
        this.displayCurrencyResolver = displayCurrencyResolver;
        this.utcClock = utcClock;
    }

    @Transactional(readOnly = true)
    public AnalyticsOverviewResponse getOverview(
            String rawRange,
            LocalDate startDate,
            LocalDate endDate,
            String requestedDisplayCurrency
    ) {
        AnalyticsWorkspaceContext ctx = loadContext(rawRange, startDate, endDate, requestedDisplayCurrency);
        ResolvedAnalyticsPeriod period = ctx.period();
        int scale = ctx.baseCurrency().minorUnitDigits();
        BigDecimal zero = zeroScaled(scale);

        long excludedHistoricalCount = analyticsRepository.countExcludedHistoricalInRange(
                ctx.businessId(),
                ctx.asOfDate(),
                period.appliedStartDate(),
                period.appliedEndDate()
        );

        MutableBucketAccumulator totals = new MutableBucketAccumulator(zero);
        if (period.hasQualifyingWindow()) {
            List<AnalyticsRepository.OriginTypeAggregateProjection> rows =
                    analyticsRepository.aggregateQualifyingByOriginAndType(
                            ctx.businessId(),
                            ctx.asOfDate(),
                            period.effectiveQualifyingStartDate(),
                            period.effectiveQualifyingEndDate()
                    );
            for (AnalyticsRepository.OriginTypeAggregateProjection row : rows) {
                BigDecimal amount = row.getTotalAmount() != null ? row.getTotalAmount() : BigDecimal.ZERO;
                long count = row.getRowCount() != null ? row.getRowCount() : 0L;
                totals.add(row.getOriginType(), row.getType(), amount, count);
            }
        }

        BigDecimal totalIncome = totals.income.setScale(scale, RoundingMode.HALF_UP);
        BigDecimal totalExpenses = totals.expense.setScale(scale, RoundingMode.HALF_UP);
        BigDecimal netCashMovement = totalIncome.subtract(totalExpenses).setScale(scale, RoundingMode.HALF_UP);

        int months = period.applicableReportingMonths();
        BigDecimal averageMonthlyExpenses = months > 0
                ? totalExpenses.divide(BigDecimal.valueOf(months), scale, RoundingMode.HALF_UP)
                : zero;

        String avgNote = months > 0
                ? "Divided across " + months + " calendar " + (months == 1 ? "month" : "months")
                        + " in the qualifying window (includes partial boundary months and zero-activity months)."
                : "No post-opening qualifying calendar days fall within the selected reporting range.";

        OverviewDisplayAmounts overviewDisplayAmounts = ctx.resolution().conversionApplied()
                ? new OverviewDisplayAmounts(
                displayCurrencyResolver.resolveAmountForDisplay(totalIncome, ctx.resolution()),
                displayCurrencyResolver.resolveAmountForDisplay(totalExpenses, ctx.resolution()),
                displayCurrencyResolver.resolveAmountForDisplay(netCashMovement, ctx.resolution()),
                displayCurrencyResolver.resolveAmountForDisplay(averageMonthlyExpenses, ctx.resolution())
        )
                : null;

        SpendingComparisonSummary comparison = buildSpendingComparison(ctx, totalExpenses, zero, scale);

        return new AnalyticsOverviewResponse(
                period.appliedRange(),
                period.appliedStartDate(),
                period.appliedEndDate(),
                period.effectiveQualifyingStartDate(),
                period.effectiveQualifyingEndDate(),
                ctx.asOfDate(),
                period.todayUtc(),
                ctx.baseCurrency().code(),
                ctx.resolution(),
                totals.count,
                excludedHistoricalCount,
                totalIncome,
                totalExpenses,
                netCashMovement,
                averageMonthlyExpenses,
                months,
                avgNote,
                overviewDisplayAmounts,
                comparison
        );
    }

    @Transactional(readOnly = true)
    public AnalyticsTrendsResponse getTrends(
            String rawRange,
            LocalDate startDate,
            LocalDate endDate,
            String rawGroupBy,
            String requestedDisplayCurrency
    ) {
        AnalyticsWorkspaceContext ctx = loadContext(rawRange, startDate, endDate, requestedDisplayCurrency);
        ResolvedAnalyticsPeriod period = ctx.period();
        String normalizedGroupBy = periodHelper.normalizeGroupBy(rawGroupBy);
        AggregationGranularity granularity = periodHelper.resolveGranularity(normalizedGroupBy, period);

        List<MonthlyTrendItem> monthlyTrends = buildMonthlyTrends(ctx);
        List<TrendBucketItem> comparisonSeries = (granularity == AggregationGranularity.DAY)
                ? buildDailyComparisonSeries(ctx)
                : monthlyTrendsToBuckets(monthlyTrends);

        return new AnalyticsTrendsResponse(
                period.appliedRange(),
                period.appliedStartDate(),
                period.appliedEndDate(),
                period.effectiveQualifyingStartDate(),
                period.effectiveQualifyingEndDate(),
                ctx.asOfDate(),
                ctx.baseCurrency().code(),
                ctx.resolution(),
                normalizedGroupBy,
                granularity,
                comparisonSeries,
                monthlyTrends
        );
    }

    @Transactional(readOnly = true)
    public AnalyticsCategoryBreakdownResponse getCategoryBreakdown(
            String rawRange,
            LocalDate startDate,
            LocalDate endDate,
            String requestedDisplayCurrency
    ) {
        AnalyticsWorkspaceContext ctx = loadContext(rawRange, startDate, endDate, requestedDisplayCurrency);
        ResolvedAnalyticsPeriod period = ctx.period();
        int scale = ctx.baseCurrency().minorUnitDigits();
        BigDecimal zero = zeroScaled(scale);

        Map<Long, MutableCategoryAccumulator> byCategory = new LinkedHashMap<>();
        if (period.hasQualifyingWindow()) {
            List<AnalyticsRepository.CategorySpendProjection> positiveRows =
                    analyticsRepository.aggregateExpenseCategories(
                            ctx.businessId(),
                            ctx.asOfDate(),
                            period.effectiveQualifyingStartDate(),
                            period.effectiveQualifyingEndDate()
                    );
            for (AnalyticsRepository.CategorySpendProjection row : positiveRows) {
                BigDecimal amount = row.getTotalAmount() != null ? row.getTotalAmount() : BigDecimal.ZERO;
                long count = row.getRowCount() != null ? row.getRowCount() : 0L;
                byCategory.computeIfAbsent(
                        row.getCategoryId(),
                        id -> new MutableCategoryAccumulator(
                                id,
                                row.getCategoryName(),
                                Boolean.TRUE.equals(row.getSystemDefault()),
                                zero
                        )
                ).add(amount, count);
            }

            List<AnalyticsRepository.CategorySpendProjection> reversalOffsets =
                    analyticsRepository.aggregatePayableReversalCategoryOffsets(
                            ctx.businessId(),
                            ctx.asOfDate(),
                            period.effectiveQualifyingStartDate(),
                            period.effectiveQualifyingEndDate()
                    );
            for (AnalyticsRepository.CategorySpendProjection row : reversalOffsets) {
                BigDecimal amount = row.getTotalAmount() != null ? row.getTotalAmount() : BigDecimal.ZERO;
                long count = row.getRowCount() != null ? row.getRowCount() : 0L;
                byCategory.computeIfAbsent(
                        row.getCategoryId(),
                        id -> new MutableCategoryAccumulator(
                                id,
                                row.getCategoryName(),
                                Boolean.TRUE.equals(row.getSystemDefault()),
                                zero
                        )
                ).subtract(amount, count);
            }
        }

        List<MutableCategoryAccumulator> nonZeroCategories = byCategory.values().stream()
                .filter(cat -> cat.netAmount.setScale(scale, RoundingMode.HALF_UP).compareTo(BigDecimal.ZERO) != 0)
                .sorted(Comparator
                        .comparing((MutableCategoryAccumulator c) -> c.netAmount.setScale(scale, RoundingMode.HALF_UP))
                        .reversed()
                        .thenComparing(Comparator.comparingLong((MutableCategoryAccumulator c) -> c.txCount).reversed())
                        .thenComparing(c -> c.categoryName.toLowerCase(Locale.ROOT))
                        .thenComparingLong(c -> c.categoryId))
                .toList();

        BigDecimal totalExpenses = zero;
        long totalCount = 0L;
        boolean hasNegativeCategory = false;
        for (MutableCategoryAccumulator cat : nonZeroCategories) {
            BigDecimal scaledAmount = cat.netAmount.setScale(scale, RoundingMode.HALF_UP);
            totalExpenses = totalExpenses.add(scaledAmount);
            totalCount += cat.txCount;
            if (scaledAmount.compareTo(BigDecimal.ZERO) < 0) {
                hasNegativeCategory = true;
            }
        }
        totalExpenses = totalExpenses.setScale(scale, RoundingMode.HALF_UP);
        boolean shareMeaningful = totalExpenses.compareTo(BigDecimal.ZERO) > 0 && !hasNegativeCategory;

        List<CategorySpendItem> breakdown = new ArrayList<>(nonZeroCategories.size());
        List<CategorySpendItem> positiveOnly = new ArrayList<>();
        int rank = 1;
        for (MutableCategoryAccumulator cat : nonZeroCategories) {
            BigDecimal categoryTotal = cat.netAmount.setScale(scale, RoundingMode.HALF_UP);
            BigDecimal displayAmount = ctx.resolution().conversionApplied()
                    ? displayCurrencyResolver.resolveAmountForDisplay(categoryTotal, ctx.resolution())
                    : null;
            BigDecimal percentageShare = shareMeaningful
                    ? categoryTotal.multiply(ONE_HUNDRED).divide(totalExpenses, 2, RoundingMode.HALF_UP)
                    : null;

            CategorySpendItem item = new CategorySpendItem(
                    rank++,
                    cat.categoryId,
                    cat.categoryName,
                    cat.systemDefault,
                    categoryTotal,
                    displayAmount,
                    cat.txCount,
                    percentageShare
            );
            breakdown.add(item);
            if (categoryTotal.compareTo(BigDecimal.ZERO) > 0) {
                positiveOnly.add(item);
            }
        }

        List<CategorySpendItem> highestSpending = positiveOnly.size() > TOP_CATEGORIES_LIMIT
                ? List.copyOf(positiveOnly.subList(0, TOP_CATEGORIES_LIMIT))
                : List.copyOf(positiveOnly);

        BigDecimal displayTotalExpenses = ctx.resolution().conversionApplied()
                ? displayCurrencyResolver.resolveAmountForDisplay(totalExpenses, ctx.resolution())
                : null;

        return new AnalyticsCategoryBreakdownResponse(
                period.appliedRange(),
                period.appliedStartDate(),
                period.appliedEndDate(),
                period.effectiveQualifyingStartDate(),
                period.effectiveQualifyingEndDate(),
                ctx.asOfDate(),
                ctx.baseCurrency().code(),
                ctx.resolution(),
                totalExpenses,
                displayTotalExpenses,
                totalCount,
                breakdown.size(),
                List.copyOf(breakdown),
                highestSpending
        );
    }

    private SpendingComparisonSummary buildSpendingComparison(
            AnalyticsWorkspaceContext ctx,
            BigDecimal currentExpenses,
            BigDecimal zero,
            int scale
    ) {
        ResolvedAnalyticsPeriod period = ctx.period();
        if ("all_time".equals(period.appliedRange())) {
            return new SpendingComparisonSummary(
                    false,
                    period.effectiveQualifyingStartDate(),
                    period.effectiveQualifyingEndDate(),
                    currentExpenses,
                    null,
                    null,
                    zero,
                    null,
                    null,
                    "UNBOUNDED_RANGE",
                    "Period-over-period comparison is not applicable for All Time.",
                    null
            );
        }

        LocalDate prevStart = period.previousPeriodStart();
        LocalDate prevEnd = period.previousPeriodEnd();
        BigDecimal previousExpenses = zero;

        if (prevStart != null && prevEnd != null && prevEnd.isAfter(ctx.asOfDate())) {
            LocalDate effectivePrevStart = prevStart.isAfter(ctx.asOfDate().plusDays(1))
                    ? prevStart
                    : ctx.asOfDate().plusDays(1);
            BigDecimal rawPrev = analyticsRepository.sumQualifyingExpensesBetween(
                    ctx.businessId(),
                    ctx.asOfDate(),
                    effectivePrevStart,
                    prevEnd
            );
            if (rawPrev != null) {
                previousExpenses = rawPrev.setScale(scale, RoundingMode.HALF_UP);
            }
        }

        BigDecimal absoluteChange = currentExpenses.subtract(previousExpenses).setScale(scale, RoundingMode.HALF_UP);
        ComparisonDisplayAmounts comparisonDisplay = ctx.resolution().conversionApplied()
                ? new ComparisonDisplayAmounts(
                displayCurrencyResolver.resolveAmountForDisplay(currentExpenses, ctx.resolution()),
                displayCurrencyResolver.resolveAmountForDisplay(previousExpenses, ctx.resolution()),
                displayCurrencyResolver.resolveAmountForDisplay(absoluteChange, ctx.resolution())
        )
                : null;

        if (previousExpenses.compareTo(BigDecimal.ZERO) <= 0) {
            String label = previousExpenses.compareTo(BigDecimal.ZERO) == 0
                    ? "No previous-period baseline"
                    : "No positive previous-period baseline";
            return new SpendingComparisonSummary(
                    true,
                    period.appliedStartDate(),
                    period.appliedEndDate(),
                    currentExpenses,
                    prevStart,
                    prevEnd,
                    previousExpenses,
                    absoluteChange,
                    null,
                    "NO_PREVIOUS_BASELINE",
                    label,
                    comparisonDisplay
            );
        }

        BigDecimal pctChange = absoluteChange
                .multiply(ONE_HUNDRED)
                .divide(previousExpenses, 2, RoundingMode.HALF_UP);

        return new SpendingComparisonSummary(
                true,
                period.appliedStartDate(),
                period.appliedEndDate(),
                currentExpenses,
                prevStart,
                prevEnd,
                previousExpenses,
                absoluteChange,
                pctChange,
                "COMPARABLE",
                "Compared against preceding equal-duration period",
                comparisonDisplay
        );
    }

    private List<TrendBucketItem> buildDailyComparisonSeries(AnalyticsWorkspaceContext ctx) {
        ResolvedAnalyticsPeriod period = ctx.period();
        if (!period.hasQualifyingWindow()) {
            return List.of();
        }

        int scale = ctx.baseCurrency().minorUnitDigits();
        BigDecimal zero = zeroScaled(scale);
        LocalDate start = period.effectiveQualifyingStartDate();
        LocalDate end = period.effectiveQualifyingEndDate();

        List<AnalyticsRepository.DailyTrendProjection> rows = analyticsRepository.aggregateDailyQualifying(
                ctx.businessId(),
                ctx.asOfDate(),
                start,
                end
        );

        Map<LocalDate, MutableBucketAccumulator> byDate = new LinkedHashMap<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            byDate.put(d, new MutableBucketAccumulator(zero));
        }

        for (AnalyticsRepository.DailyTrendProjection row : rows) {
            MutableBucketAccumulator acc = byDate.get(row.getBucketDate());
            if (acc == null) {
                continue;
            }
            BigDecimal amount = row.getTotalAmount() != null ? row.getTotalAmount() : BigDecimal.ZERO;
            long count = row.getRowCount() != null ? row.getRowCount() : 0L;
            acc.add(row.getOriginType(), row.getType(), amount, count);
        }

        List<TrendBucketItem> items = new ArrayList<>(byDate.size());
        for (Map.Entry<LocalDate, MutableBucketAccumulator> entry : byDate.entrySet()) {
            LocalDate date = entry.getKey();
            MutableBucketAccumulator acc = entry.getValue();
            BigDecimal income = acc.income.setScale(scale, RoundingMode.HALF_UP);
            BigDecimal expense = acc.expense.setScale(scale, RoundingMode.HALF_UP);
            BigDecimal net = income.subtract(expense).setScale(scale, RoundingMode.HALF_UP);

            items.add(new TrendBucketItem(
                    date.toString(),
                    SHORT_DAY_LABEL.format(date),
                    date,
                    date,
                    income,
                    expense,
                    net,
                    acc.count,
                    toTrendDisplay(ctx.resolution(), income, expense, net)
            ));
        }
        return List.copyOf(items);
    }

    private List<MonthlyTrendItem> buildMonthlyTrends(AnalyticsWorkspaceContext ctx) {
        ResolvedAnalyticsPeriod period = ctx.period();
        if (!period.hasQualifyingWindow()) {
            return List.of();
        }

        int scale = ctx.baseCurrency().minorUnitDigits();
        BigDecimal zero = zeroScaled(scale);
        LocalDate start = period.effectiveQualifyingStartDate();
        LocalDate end = period.effectiveQualifyingEndDate();

        List<AnalyticsRepository.MonthlyTrendProjection> rows = analyticsRepository.aggregateMonthlyQualifying(
                ctx.businessId(),
                ctx.asOfDate(),
                start,
                end
        );

        YearMonth startMonth = YearMonth.from(start);
        YearMonth endMonth = YearMonth.from(end);
        Map<YearMonth, MutableBucketAccumulator> byMonth = new LinkedHashMap<>();
        for (YearMonth ym = startMonth; !ym.isAfter(endMonth); ym = ym.plusMonths(1)) {
            byMonth.put(ym, new MutableBucketAccumulator(zero));
        }

        for (AnalyticsRepository.MonthlyTrendProjection row : rows) {
            if (row.getYearNumber() == null || row.getMonthNumber() == null) {
                continue;
            }
            YearMonth ym = YearMonth.of(row.getYearNumber(), row.getMonthNumber());
            MutableBucketAccumulator acc = byMonth.get(ym);
            if (acc == null) {
                continue;
            }
            BigDecimal amount = row.getTotalAmount() != null ? row.getTotalAmount() : BigDecimal.ZERO;
            long count = row.getRowCount() != null ? row.getRowCount() : 0L;
            acc.add(row.getOriginType(), row.getType(), amount, count);
        }

        List<MonthlyTrendItem> items = new ArrayList<>(byMonth.size());
        for (Map.Entry<YearMonth, MutableBucketAccumulator> entry : byMonth.entrySet()) {
            YearMonth ym = entry.getKey();
            MutableBucketAccumulator acc = entry.getValue();
            BigDecimal income = acc.income.setScale(scale, RoundingMode.HALF_UP);
            BigDecimal expense = acc.expense.setScale(scale, RoundingMode.HALF_UP);
            BigDecimal net = income.subtract(expense).setScale(scale, RoundingMode.HALF_UP);

            items.add(new MonthlyTrendItem(
                    ym.toString(),
                    SHORT_MONTH_LABEL.format(ym.atDay(1)),
                    ym.getYear(),
                    ym.getMonthValue(),
                    income,
                    expense,
                    net,
                    acc.count,
                    toTrendDisplay(ctx.resolution(), income, expense, net)
            ));
        }
        return List.copyOf(items);
    }

    private List<TrendBucketItem> monthlyTrendsToBuckets(List<MonthlyTrendItem> monthlyTrends) {
        List<TrendBucketItem> result = new ArrayList<>(monthlyTrends.size());
        for (MonthlyTrendItem item : monthlyTrends) {
            YearMonth ym = YearMonth.of(item.year(), item.month());
            result.add(new TrendBucketItem(
                    item.monthKey(),
                    item.label(),
                    ym.atDay(1),
                    ym.atEndOfMonth(),
                    item.incomeBase(),
                    item.expenseBase(),
                    item.netMovementBase(),
                    item.transactionCount(),
                    item.displayAmounts()
            ));
        }
        return List.copyOf(result);
    }

    private TrendDisplayAmounts toTrendDisplay(
            DisplayCurrencyResolution resolution,
            BigDecimal income,
            BigDecimal expense,
            BigDecimal net
    ) {
        if (!resolution.conversionApplied()) {
            return null;
        }
        return new TrendDisplayAmounts(
                displayCurrencyResolver.resolveAmountForDisplay(income, resolution),
                displayCurrencyResolver.resolveAmountForDisplay(expense, resolution),
                displayCurrencyResolver.resolveAmountForDisplay(net, resolution)
        );
    }

    private AnalyticsWorkspaceContext loadContext(
            String rawRange,
            LocalDate startDate,
            LocalDate endDate,
            String requestedDisplayCurrency
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Business business = workspace.business();
        BusinessConfiguration config = workspace.configuration();
        OpeningBalance openingBalance = workspace.openingBalance();

        CurrencyDefinition baseCurrency = currencyRegistry.requireBaseCurrency(
                config.getBaseCurrency(),
                "baseCurrency"
        );
        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(
                config,
                requestedDisplayCurrency
        );

        LocalDate todayUtc = LocalDate.now(utcClock);
        ResolvedAnalyticsPeriod period = periodHelper.resolvePeriod(
                rawRange,
                startDate,
                endDate,
                openingBalance.getAsOfDate(),
                todayUtc
        );

        return new AnalyticsWorkspaceContext(
                business.getId(),
                openingBalance.getAsOfDate(),
                baseCurrency,
                resolution,
                period
        );
    }

    private static BigDecimal zeroScaled(int scale) {
        return BigDecimal.ZERO.setScale(scale, RoundingMode.HALF_UP);
    }

    private record AnalyticsWorkspaceContext(
            Long businessId,
            LocalDate asOfDate,
            CurrencyDefinition baseCurrency,
            DisplayCurrencyResolution resolution,
            ResolvedAnalyticsPeriod period
    ) {
    }

    private static final class MutableBucketAccumulator {
        private BigDecimal income;
        private BigDecimal expense;
        private long count;

        private MutableBucketAccumulator(BigDecimal zero) {
            this.income = zero;
            this.expense = zero;
            this.count = 0L;
        }

        private void add(TransactionOriginType originType, TransactionType type, BigDecimal amount, long rowCount) {
            this.count += rowCount;
            TransactionOriginType effectiveOrigin = originType != null ? originType : TransactionOriginType.DIRECT;
            switch (effectiveOrigin) {
                case DIRECT -> {
                    if (type == TransactionType.INCOME) {
                        this.income = this.income.add(amount);
                    } else if (type == TransactionType.EXPENSE) {
                        this.expense = this.expense.add(amount);
                    }
                }
                case RECEIVABLE_PAYMENT -> this.income = this.income.add(amount);
                case PAYABLE_PAYMENT -> this.expense = this.expense.add(amount);
                case RECEIVABLE_REVERSAL -> this.income = this.income.subtract(amount);
                case PAYABLE_REVERSAL -> this.expense = this.expense.subtract(amount);
            }
        }
    }

    private static final class MutableCategoryAccumulator {
        private final Long categoryId;
        private final String categoryName;
        private final boolean systemDefault;
        private BigDecimal netAmount;
        private long txCount;

        private MutableCategoryAccumulator(
                Long categoryId,
                String categoryName,
                boolean systemDefault,
                BigDecimal zero
        ) {
            this.categoryId = categoryId;
            this.categoryName = categoryName;
            this.systemDefault = systemDefault;
            this.netAmount = zero;
            this.txCount = 0L;
        }

        private void add(BigDecimal amount, long count) {
            this.netAmount = this.netAmount.add(amount);
            this.txCount += count;
        }

        private void subtract(BigDecimal amount, long count) {
            this.netAmount = this.netAmount.subtract(amount);
            this.txCount += count;
        }
    }
}
