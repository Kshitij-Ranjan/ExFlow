package com.exflow.analytics;

import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import com.exflow.validation.DateValidationHelper;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;

/**
 * Resolves reporting periods, UTC calendar boundaries, applicable reporting months,
 * aggregation granularity, and previous comparable period windows consistently across
 * all Expense Analytics endpoints.
 */
@Component
public class AnalyticsPeriodHelper {

    public static final int MAX_DAILY_BUCKET_DAYS = 366;
    private static final int AUTO_DAILY_MAX_DAYS = 35;

    public enum AggregationGranularity {
        DAY,
        MONTH
    }

    public record ResolvedAnalyticsPeriod(
            String appliedRange,
            LocalDate appliedStartDate,
            LocalDate appliedEndDate,
            LocalDate effectiveQualifyingStartDate,
            LocalDate effectiveQualifyingEndDate,
            int applicableReportingMonths,
            LocalDate previousPeriodStart,
            LocalDate previousPeriodEnd,
            LocalDate todayUtc
    ) {
        public boolean hasQualifyingWindow() {
            return effectiveQualifyingStartDate != null && effectiveQualifyingEndDate != null;
        }
    }

    private final DateValidationHelper dateValidationHelper;

    public AnalyticsPeriodHelper(DateValidationHelper dateValidationHelper) {
        this.dateValidationHelper = dateValidationHelper;
    }

    public ResolvedAnalyticsPeriod resolvePeriod(
            String rawRange,
            LocalDate startDate,
            LocalDate endDate,
            LocalDate openingBalanceAsOfDate,
            LocalDate todayUtc
    ) {
        String normalizedRange;
        if (rawRange == null || rawRange.isBlank()) {
            normalizedRange = (startDate != null || endDate != null) ? "custom" : "this_month";
        } else {
            normalizedRange = rawRange.trim().toLowerCase(Locale.ROOT);
        }

        LocalDate appliedStart;
        LocalDate appliedEnd;

        switch (normalizedRange) {
            case "this_month" -> {
                appliedStart = todayUtc.withDayOfMonth(1);
                appliedEnd = todayUtc;
            }
            case "last_7_days" -> {
                appliedStart = todayUtc.minusDays(6);
                appliedEnd = todayUtc;
            }
            case "last_30_days" -> {
                appliedStart = todayUtc.minusDays(29);
                appliedEnd = todayUtc;
            }
            case "last_90_days" -> {
                appliedStart = todayUtc.minusDays(89);
                appliedEnd = todayUtc;
            }
            case "all_time" -> {
                appliedStart = null;
                appliedEnd = null;
            }
            case "custom" -> {
                dateValidationHelper.validateCustomDateRange(startDate, endDate);
                appliedStart = startDate;
                appliedEnd = endDate;
            }
            default -> throw ExFlowException.badRequest(
                    "INVALID_DATE_RANGE",
                    "Unsupported analytics date range preset '" + rawRange + "'.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "range",
                            "Must be this_month, last_7_days, last_30_days, last_90_days, all_time, or custom."
                    ))
            );
        }

        LocalDate minQualifyingDate = openingBalanceAsOfDate.plusDays(1);
        LocalDate effectiveStart;
        LocalDate effectiveEnd;

        if ("all_time".equals(normalizedRange)) {
            effectiveStart = minQualifyingDate;
            effectiveEnd = todayUtc;
        } else {
            effectiveStart = appliedStart.isAfter(minQualifyingDate) ? appliedStart : minQualifyingDate;
            effectiveEnd = appliedEnd.isBefore(todayUtc) ? appliedEnd : todayUtc;
        }

        int applicableMonths;
        if (effectiveStart.isAfter(effectiveEnd)) {
            effectiveStart = null;
            effectiveEnd = null;
            applicableMonths = 0;
        } else {
            applicableMonths = (int) (ChronoUnit.MONTHS.between(
                    YearMonth.from(effectiveStart),
                    YearMonth.from(effectiveEnd)
            ) + 1);
        }

        LocalDate previousStart = null;
        LocalDate previousEnd = null;
        if (!"all_time".equals(normalizedRange)) {
            long inclusiveDays = ChronoUnit.DAYS.between(appliedStart, appliedEnd) + 1;
            previousEnd = appliedStart.minusDays(1);
            previousStart = appliedStart.minusDays(inclusiveDays);
        }

        return new ResolvedAnalyticsPeriod(
                normalizedRange,
                appliedStart,
                appliedEnd,
                effectiveStart,
                effectiveEnd,
                applicableMonths,
                previousStart,
                previousEnd,
                todayUtc
        );
    }

    public String normalizeGroupBy(String rawGroupBy) {
        if (rawGroupBy == null || rawGroupBy.isBlank()) {
            return "auto";
        }
        String normalized = rawGroupBy.trim().toLowerCase(Locale.ROOT);
        if (!normalized.equals("auto") && !normalized.equals("day") && !normalized.equals("month")) {
            throw ExFlowException.badRequest(
                    "INVALID_GROUP_BY",
                    "Unsupported analytics groupBy parameter '" + rawGroupBy + "'.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "groupBy",
                            "Must be auto, day, or month."
                    ))
            );
        }
        return normalized;
    }

    public AggregationGranularity resolveGranularity(
            String normalizedGroupBy,
            ResolvedAnalyticsPeriod period
    ) {
        if ("month".equals(normalizedGroupBy)) {
            return AggregationGranularity.MONTH;
        }

        LocalDate spanStart = period.hasQualifyingWindow()
                ? period.effectiveQualifyingStartDate()
                : period.appliedStartDate();
        LocalDate spanEnd = period.hasQualifyingWindow()
                ? period.effectiveQualifyingEndDate()
                : period.appliedEndDate();

        long spanDays = (spanStart != null && spanEnd != null && !spanStart.isAfter(spanEnd))
                ? ChronoUnit.DAYS.between(spanStart, spanEnd) + 1
                : 0L;

        if ("day".equals(normalizedGroupBy)) {
            if (spanDays > MAX_DAILY_BUCKET_DAYS) {
                throw ExFlowException.badRequest(
                        "INVALID_GROUP_BY",
                        "Daily aggregation supports at most " + MAX_DAILY_BUCKET_DAYS
                                + " days. Select monthly aggregation for multi-year ranges.",
                        List.of(new ApiErrorResponse.FieldErrorDetail(
                                "groupBy",
                                "Use groupBy=month when the selected span exceeds 366 days."
                        ))
                );
            }
            return AggregationGranularity.DAY;
        }

        // auto: daily for short ranges (<= 35 days, except explicit all_time multi-month histories), monthly otherwise
        if ("all_time".equals(period.appliedRange())) {
            return spanDays > 0 && spanDays <= AUTO_DAILY_MAX_DAYS
                    ? AggregationGranularity.DAY
                    : AggregationGranularity.MONTH;
        }

        if ("last_90_days".equals(period.appliedRange())) {
            return AggregationGranularity.MONTH;
        }

        if (spanDays > AUTO_DAILY_MAX_DAYS) {
            return AggregationGranularity.MONTH;
        }

        return AggregationGranularity.DAY;
    }
}
