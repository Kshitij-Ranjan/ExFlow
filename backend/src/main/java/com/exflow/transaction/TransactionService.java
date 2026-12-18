package com.exflow.transaction;

import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessService;
import com.exflow.business.OwnedWorkspaceContext;
import com.exflow.category.CategoryService;
import com.exflow.category.TransactionCategory;
import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.common.finance.TransactionType;
import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import com.exflow.validation.DateValidationHelper;
import com.exflow.validation.MonetaryValidationHelper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class TransactionService {

    private static final Set<Integer> ALLOWED_PAGE_SIZES = Set.of(10, 20, 50);

    private final BusinessService businessService;
    private final CategoryService categoryService;
    private final TransactionRepository transactionRepository;
    private final TransactionMapper transactionMapper;
    private final CurrencyRegistry currencyRegistry;
    private final DisplayCurrencyResolver displayCurrencyResolver;
    private final MonetaryValidationHelper monetaryValidationHelper;
    private final DateValidationHelper dateValidationHelper;
    private final Clock utcClock;

    public TransactionService(
            BusinessService businessService,
            CategoryService categoryService,
            TransactionRepository transactionRepository,
            TransactionMapper transactionMapper,
            CurrencyRegistry currencyRegistry,
            DisplayCurrencyResolver displayCurrencyResolver,
            MonetaryValidationHelper monetaryValidationHelper,
            DateValidationHelper dateValidationHelper,
            Clock utcClock
    ) {
        this.businessService = businessService;
        this.categoryService = categoryService;
        this.transactionRepository = transactionRepository;
        this.transactionMapper = transactionMapper;
        this.currencyRegistry = currencyRegistry;
        this.displayCurrencyResolver = displayCurrencyResolver;
        this.monetaryValidationHelper = monetaryValidationHelper;
        this.dateValidationHelper = dateValidationHelper;
        this.utcClock = utcClock;
    }

    public record QualifyingSummaryTotals(
            BigDecimal totalIncomeBase,
            BigDecimal totalExpensesBase,
            BigDecimal netCashFlowBase,
            long qualifyingTransactionCount
    ) {
    }

    private record ValidatedComputation(
            TransactionCategory category,
            BigDecimal scaledOriginalAmount,
            CurrencyDefinition originalCurrency,
            BigDecimal exchangeRateToBase,
            ExchangeRateSource exchangeRateSource,
            BigDecimal convertedAmountBase,
            CurrencyDefinition baseCurrency
    ) {
    }

    private record ResolvedDateRange(LocalDate startDate, LocalDate endDate) {
    }

    @Transactional(readOnly = true)
    public TransactionPageResponse listTransactions(
            String search,
            String rawType,
            Long categoryId,
            String rawRange,
            LocalDate startDate,
            LocalDate endDate,
            String rawSort,
            String rawDir,
            int page,
            int size,
            String requestedDisplayCurrency
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Long businessId = workspace.business().getId();
        BusinessConfiguration config = workspace.configuration();
        LocalDate asOfDate = workspace.openingBalance().getAsOfDate();

        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(config, requestedDisplayCurrency);
        CurrencyDefinition baseCurrency = currencyRegistry.requireBaseCurrency(config.getBaseCurrency(), "baseCurrency");

        TransactionType typeFilter = parseOptionalTypeFilter(rawType);
        ResolvedDateRange dateRange = resolveDateRange(rawRange, startDate, endDate);
        Pageable pageable = buildValidatedPageable(page, size, rawSort, rawDir);

        var spec = TransactionFilterSpecifications.buildFilter(
                businessId,
                dateRange.startDate(),
                dateRange.endDate(),
                typeFilter,
                categoryId,
                search
        );

        Page<Transaction> txPage = transactionRepository.findAll(spec, pageable);
        long totalWorkspaceCount = transactionRepository.countByBusinessId(businessId);

        QualifyingSummaryTotals totals = summarizeQualifyingTransactions(
                businessId,
                asOfDate,
                dateRange.startDate(),
                dateRange.endDate(),
                baseCurrency
        );

        TransactionPageResponse.DisplaySummaryAmounts displaySummary = resolution.conversionApplied()
                ? new TransactionPageResponse.DisplaySummaryAmounts(
                displayCurrencyResolver.resolveAmountForDisplay(totals.totalIncomeBase(), resolution),
                displayCurrencyResolver.resolveAmountForDisplay(totals.totalExpensesBase(), resolution),
                displayCurrencyResolver.resolveAmountForDisplay(totals.netCashFlowBase(), resolution)
        )
                : null;

        List<TransactionSummaryItemResponse> items = txPage.getContent().stream()
                .map(tx -> transactionMapper.toSummaryItemResponse(tx, asOfDate, resolution))
                .toList();

        return new TransactionPageResponse(
                items,
                txPage.getTotalElements(),
                totalWorkspaceCount,
                page,
                size,
                txPage.getTotalPages(),
                new TransactionPageResponse.TransactionSummaryResponse(
                        totals.totalIncomeBase(),
                        totals.totalExpensesBase(),
                        totals.netCashFlowBase(),
                        totals.qualifyingTransactionCount(),
                        asOfDate,
                        dateRange.startDate(),
                        dateRange.endDate(),
                        baseCurrency.code(),
                        resolution,
                        displaySummary
                )
        );
    }

    @Transactional(readOnly = true)
    public TransactionDetailResponse getTransaction(Long transactionId, String requestedDisplayCurrency) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(
                workspace.configuration(),
                requestedDisplayCurrency
        );
        Transaction tx = requireOwnedTransaction(transactionId, workspace.business().getId());
        return transactionMapper.toDetailResponse(tx, workspace.openingBalance().getAsOfDate(), resolution);
    }

    @Transactional
    public TransactionDetailResponse createTransaction(CreateTransactionRequest request) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        ValidatedComputation computed = validateAndCompute(workspace, request);

        Instant now = Instant.now(utcClock);
        Transaction entity = Transaction.createDirect(
                workspace.business(),
                computed.category(),
                request.type(),
                request.description(),
                request.date(),
                computed.scaledOriginalAmount(),
                computed.originalCurrency().code(),
                computed.exchangeRateToBase(),
                computed.exchangeRateSource(),
                now,
                computed.convertedAmountBase(),
                computed.baseCurrency().code(),
                now
        );

        Transaction saved = transactionRepository.saveAndFlush(entity);
        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(workspace.configuration(), null);
        return transactionMapper.toDetailResponse(saved, workspace.openingBalance().getAsOfDate(), resolution);
    }

    @Transactional
    public TransactionDetailResponse updateTransaction(Long transactionId, UpdateTransactionRequest request) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Transaction existing = requireOwnedTransaction(transactionId, workspace.business().getId());
        ensureDirectOriginEditable(existing);

        ValidatedComputation computed = validateAndCompute(workspace, request);
        Instant now = Instant.now(utcClock);

        existing.updateDirectDetails(
                computed.category(),
                request.type(),
                request.description(),
                request.date(),
                computed.scaledOriginalAmount(),
                computed.originalCurrency().code(),
                computed.exchangeRateToBase(),
                computed.exchangeRateSource(),
                now,
                computed.convertedAmountBase(),
                computed.baseCurrency().code(),
                now
        );

        Transaction saved = transactionRepository.saveAndFlush(existing);
        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(workspace.configuration(), null);
        return transactionMapper.toDetailResponse(saved, workspace.openingBalance().getAsOfDate(), resolution);
    }

    @Transactional
    public void deleteTransaction(Long transactionId) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Transaction existing = requireOwnedTransaction(transactionId, workspace.business().getId());
        ensureDirectOriginEditable(existing);
        transactionRepository.delete(existing);
        transactionRepository.flush();
    }

    /**
     * Participates in an active obligation settlement or reversal transaction to record
     * the linked immutable ledger entry without introducing a duplicate transaction engine.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public Transaction recordObligationLinkedTransaction(
            OwnedWorkspaceContext workspace,
            TransactionCategory category,
            TransactionType type,
            String description,
            LocalDate transactionDate,
            BigDecimal scaledOriginalAmount,
            String originalCurrencyCode,
            BigDecimal exchangeRateToBase,
            ExchangeRateSource exchangeRateSource,
            Instant rateCapturedAt,
            BigDecimal amountBase,
            String baseCurrencyCode,
            TransactionOriginType originType,
            SourceObligationType sourceObligationType,
            Long sourceObligationId,
            Long sourcePaymentId,
            Instant now
    ) {
        dateValidationHelper.validatePastOrPresentUtc(
                transactionDate,
                utcClock,
                "FUTURE_TRANSACTION_DATE_NOT_ALLOWED",
                "paymentDate",
                "Future-dated settlement transactions are not allowed in V1."
        );
        if (!category.getBusiness().getId().equals(workspace.business().getId())) {
            throw ExFlowException.notFound("CATEGORY_NOT_FOUND", "Transaction category could not be found in this business workspace.");
        }
        if (category.getType() != type) {
            throw ExFlowException.badRequest(
                    "CATEGORY_TYPE_MISMATCH",
                    "Category '" + category.getName() + "' belongs to " + category.getType().name()
                            + " and cannot be used for a " + type.name() + " transaction.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "categoryId",
                            "Selected category type does not match generated transaction type."
                    ))
            );
        }

        Transaction linked = Transaction.createObligationLinked(
                workspace.business(),
                category,
                type,
                description,
                transactionDate,
                scaledOriginalAmount,
                originalCurrencyCode,
                exchangeRateToBase,
                exchangeRateSource,
                rateCapturedAt,
                amountBase,
                baseCurrencyCode,
                originType,
                sourceObligationType,
                sourceObligationId,
                sourcePaymentId,
                now
        );
        return transactionRepository.saveAndFlush(linked);
    }

    /**
     * Authoritative SQL aggregation summing qualifying transactions strictly after {@code openingBalanceAsOfDate}.
     */
    @Transactional(readOnly = true)
    public QualifyingSummaryTotals summarizeQualifyingTransactions(
            Long businessId,
            LocalDate openingBalanceAsOfDate,
            LocalDate startDate,
            LocalDate endDate,
            CurrencyDefinition baseCurrency
    ) {
        List<TransactionRepository.TransactionTypeAggregate> rows = transactionRepository.aggregateQualifyingByType(
                businessId,
                openingBalanceAsOfDate,
                startDate,
                endDate
        );

        BigDecimal income = BigDecimal.ZERO;
        BigDecimal expenses = BigDecimal.ZERO;
        long qualifyingCount = 0L;

        for (TransactionRepository.TransactionTypeAggregate row : rows) {
            BigDecimal amount = row.getTotalAmount() != null ? row.getTotalAmount() : BigDecimal.ZERO;
            long count = row.getRowCount() != null ? row.getRowCount() : 0L;
            qualifyingCount += count;
            if (row.getType() == TransactionType.INCOME) {
                income = income.add(amount);
            } else if (row.getType() == TransactionType.EXPENSE) {
                expenses = expenses.add(amount);
            }
        }

        int scale = baseCurrency.minorUnitDigits();
        BigDecimal scaledIncome = income.setScale(scale, RoundingMode.HALF_UP);
        BigDecimal scaledExpenses = expenses.setScale(scale, RoundingMode.HALF_UP);
        BigDecimal netCashFlow = scaledIncome.subtract(scaledExpenses).setScale(scale, RoundingMode.HALF_UP);

        return new QualifyingSummaryTotals(scaledIncome, scaledExpenses, netCashFlow, qualifyingCount);
    }

    private ValidatedComputation validateAndCompute(
            OwnedWorkspaceContext workspace,
            TransactionMutationInput input
    ) {
        rejectNonDirectOriginInputs(input);

        dateValidationHelper.validatePastOrPresentUtc(
                input.date(),
                utcClock,
                "FUTURE_TRANSACTION_DATE_NOT_ALLOWED",
                "date",
                "Future-dated transactions are not allowed in V1."
        );

        Long businessId = workspace.business().getId();
        TransactionCategory category = categoryService.requireOwnedCategory(input.categoryId(), businessId);
        if (category.getType() != input.type()) {
            throw ExFlowException.badRequest(
                    "CATEGORY_TYPE_MISMATCH",
                    "Category '" + category.getName() + "' belongs to " + category.getType().name()
                            + " and cannot be used for a " + input.type().name() + " transaction.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "categoryId",
                            "Selected category type does not match transaction type."
                    ))
            );
        }

        CurrencyDefinition originalCurrency = currencyRegistry.requireTransactionCurrency(
                input.originalCurrency(),
                "originalCurrency"
        );
        CurrencyDefinition baseCurrency = currencyRegistry.requireBaseCurrency(
                workspace.configuration().getBaseCurrency(),
                "baseCurrency"
        );

        BigDecimal scaledOriginalAmount = monetaryValidationHelper.validatePositiveAmount(
                input.originalAmount(),
                originalCurrency,
                "originalAmount"
        );

        BigDecimal rateToBase;
        ExchangeRateSource rateSource;
        BigDecimal convertedBase;

        if (originalCurrency.code().equals(baseCurrency.code())) {
            if (input.exchangeRateToBase() != null
                    && input.exchangeRateToBase().compareTo(BigDecimal.ONE) != 0) {
                throw ExFlowException.badRequest(
                        "INVALID_EXCHANGE_RATE",
                        "Base-currency transactions must use exchange rate 1.00000000 and cannot accept custom FX rates.",
                        List.of(new ApiErrorResponse.FieldErrorDetail(
                                "exchangeRateToBase",
                                "Omit exchangeRateToBase or set 1 when originalCurrency matches baseCurrency."
                        ))
                );
            }
            rateToBase = BigDecimal.ONE.setScale(MonetaryValidationHelper.MAX_RATE_FRACTION_DIGITS, RoundingMode.UNNECESSARY);
            rateSource = ExchangeRateSource.BASE_CURRENCY;
            convertedBase = scaledOriginalAmount.setScale(baseCurrency.minorUnitDigits(), RoundingMode.HALF_UP);
        } else {
            rateToBase = monetaryValidationHelper.validateExchangeRate(
                    input.exchangeRateToBase(),
                    "exchangeRateToBase"
            );
            rateSource = ExchangeRateSource.MANUAL;
            convertedBase = monetaryValidationHelper.convertToBaseCurrency(
                    scaledOriginalAmount,
                    rateToBase,
                    baseCurrency
            );
        }

        return new ValidatedComputation(
                category,
                scaledOriginalAmount,
                originalCurrency,
                rateToBase,
                rateSource,
                convertedBase,
                baseCurrency
        );
    }

    private void rejectNonDirectOriginInputs(TransactionMutationInput input) {
        boolean hasNonDirectOrigin = input.originType() != null
                && !input.originType().isBlank()
                && !"DIRECT".equals(input.originType().trim());
        if (hasNonDirectOrigin || input.sourceObligationId() != null || input.sourcePaymentId() != null) {
            throw ExFlowException.badRequest(
                    "INVALID_ORIGIN_TYPE",
                    "Client requests may only record ordinary DIRECT transactions; payment-linked records cannot be created manually.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "originType",
                            "Must be DIRECT or omitted."
                    ))
            );
        }
    }

    private Transaction requireOwnedTransaction(Long transactionId, Long businessId) {
        return transactionRepository.findWithCategoryByIdAndBusinessId(transactionId, businessId)
                .orElseThrow(() -> ExFlowException.notFound(
                        "TRANSACTION_NOT_FOUND",
                        "Transaction could not be found in this business workspace."
                ));
    }

    private void ensureDirectOriginEditable(Transaction transaction) {
        if (!transaction.isDirectOrigin()) {
            throw ExFlowException.conflict(
                    "PAYMENT_LINKED_READONLY",
                    "Payment-linked transactions are read-only and cannot be edited or deleted directly."
            );
        }
    }

    private TransactionType parseOptionalTypeFilter(String rawType) {
        if (rawType == null || rawType.isBlank() || "ALL".equalsIgnoreCase(rawType.trim())) {
            return null;
        }
        try {
            return TransactionType.valueOf(rawType.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Invalid transaction type filter. Must be ALL, INCOME, or EXPENSE.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("type", "Must be ALL, INCOME, or EXPENSE."))
            );
        }
    }

    private ResolvedDateRange resolveDateRange(String rawRange, LocalDate startDate, LocalDate endDate) {
        String normalized = (rawRange == null || rawRange.isBlank())
                ? "this_month"
                : rawRange.trim().toLowerCase(Locale.ROOT);
        LocalDate todayUtc = LocalDate.now(utcClock);

        return switch (normalized) {
            case "all_time" -> new ResolvedDateRange(null, null);
            case "last_7_days" -> new ResolvedDateRange(todayUtc.minusDays(6), todayUtc);
            case "last_30_days" -> new ResolvedDateRange(todayUtc.minusDays(29), todayUtc);
            case "last_90_days" -> new ResolvedDateRange(todayUtc.minusDays(89), todayUtc);
            case "this_month" -> new ResolvedDateRange(todayUtc.withDayOfMonth(1), todayUtc);
            case "custom" -> {
                dateValidationHelper.validateCustomDateRange(startDate, endDate);
                yield new ResolvedDateRange(startDate, endDate);
            }
            default -> throw ExFlowException.badRequest(
                    "INVALID_DATE_RANGE",
                    "Unsupported date range preset '" + rawRange + "'.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "range",
                            "Must be all_time, last_7_days, last_30_days, last_90_days, this_month, or custom."
                    ))
            );
        };
    }

    private Pageable buildValidatedPageable(int page, int size, String rawSort, String rawDir) {
        if (page < 1) {
            throw ExFlowException.badRequest(
                    "INVALID_PAGINATION",
                    "Page index must be 1 or greater.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("page", "Must be >= 1."))
            );
        }
        if (!ALLOWED_PAGE_SIZES.contains(size)) {
            throw ExFlowException.badRequest(
                    "INVALID_PAGINATION",
                    "Page size must be one of 10, 20, or 50.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("size", "Allowed sizes: 10, 20, 50."))
            );
        }

        String normalizedSort = (rawSort == null || rawSort.isBlank())
                ? "date"
                : rawSort.trim().toLowerCase(Locale.ROOT);
        String sortField = switch (normalizedSort) {
            case "date" -> "transactionDate";
            case "amount" -> "amountBase";
            case "description" -> "description";
            case "type" -> "type";
            default -> throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Invalid sort field '" + rawSort + "'.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("sort", "Allowed values: date, amount, description, type."))
            );
        };

        String normalizedDir = (rawDir == null || rawDir.isBlank())
                ? "desc"
                : rawDir.trim().toLowerCase(Locale.ROOT);
        Sort.Direction direction = switch (normalizedDir) {
            case "asc" -> Sort.Direction.ASC;
            case "desc" -> Sort.Direction.DESC;
            default -> throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Invalid sort direction '" + rawDir + "'.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("dir", "Must be asc or desc."))
            );
        };

        Sort deterministicSort = Sort.by(
                new Sort.Order(direction, sortField),
                new Sort.Order(direction, "id")
        );
        return PageRequest.of(page - 1, size, deterministicSort);
    }
}
