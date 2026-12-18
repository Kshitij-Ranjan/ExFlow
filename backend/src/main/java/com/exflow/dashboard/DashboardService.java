package com.exflow.dashboard;

import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessService;
import com.exflow.business.OpeningBalance;
import com.exflow.business.OwnedWorkspaceContext;
import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.transaction.TransactionService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Service
public class DashboardService {

    private static final DateTimeFormatter MONTH_LABEL_FORMATTER =
            DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH);

    private final BusinessService businessService;
    private final TransactionService transactionService;
    private final CurrencyRegistry currencyRegistry;
    private final DisplayCurrencyResolver displayCurrencyResolver;
    private final Clock utcClock;

    public DashboardService(
            BusinessService businessService,
            TransactionService transactionService,
            CurrencyRegistry currencyRegistry,
            DisplayCurrencyResolver displayCurrencyResolver,
            Clock utcClock
    ) {
        this.businessService = businessService;
        this.transactionService = transactionService;
        this.currencyRegistry = currencyRegistry;
        this.displayCurrencyResolver = displayCurrencyResolver;
        this.utcClock = utcClock;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getWelcomeSummary(String requestedDisplayCurrency) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Business business = workspace.business();
        BusinessConfiguration config = workspace.configuration();
        OpeningBalance opening = workspace.openingBalance();

        CurrencyDefinition baseCurrency = currencyRegistry.requireBaseCurrency(
                config.getBaseCurrency(),
                "baseCurrency"
        );
        int scale = baseCurrency.minorUnitDigits();
        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(
                config,
                requestedDisplayCurrency
        );

        LocalDate todayUtc = LocalDate.now(utcClock);
        LocalDate asOfDate = opening.getAsOfDate();
        LocalDate monthStartUtc = todayUtc.withDayOfMonth(1);

        TransactionService.QualifyingSummaryTotals lifetimeQualifying =
                transactionService.summarizeQualifyingTransactions(
                        business.getId(),
                        asOfDate,
                        null,
                        todayUtc,
                        baseCurrency
                );

        TransactionService.QualifyingSummaryTotals currentMonthQualifying =
                transactionService.summarizeQualifyingTransactions(
                        business.getId(),
                        asOfDate,
                        monthStartUtc,
                        todayUtc,
                        baseCurrency
                );

        BigDecimal openingAmount = opening.getAmount().setScale(scale, RoundingMode.HALF_UP);
        BigDecimal calculatedBalance = openingAmount
                .add(lifetimeQualifying.netCashFlowBase())
                .setScale(scale, RoundingMode.HALF_UP);
        BigDecimal currentMonthExpenses = currentMonthQualifying.totalExpensesBase()
                .setScale(scale, RoundingMode.HALF_UP);

        DashboardSummaryResponse.DashboardDisplayAmounts displayAmounts = resolution.conversionApplied()
                ? new DashboardSummaryResponse.DashboardDisplayAmounts(
                displayCurrencyResolver.resolveAmountForDisplay(calculatedBalance, resolution),
                displayCurrencyResolver.resolveAmountForDisplay(currentMonthExpenses, resolution)
        )
                : null;

        return new DashboardSummaryResponse(
                business.getOwner().getFullName(),
                business.getBusinessName(),
                business.getBusinessType(),
                baseCurrency.code(),
                openingAmount,
                asOfDate,
                calculatedBalance,
                currentMonthExpenses,
                MONTH_LABEL_FORMATTER.format(todayUtc),
                resolution,
                displayAmounts
        );
    }
}
