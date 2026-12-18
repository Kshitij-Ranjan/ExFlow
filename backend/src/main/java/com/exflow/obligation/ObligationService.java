package com.exflow.obligation;

import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessService;
import com.exflow.business.OwnedWorkspaceContext;
import com.exflow.category.CategoryService;
import com.exflow.category.TransactionCategory;
import com.exflow.category.TransactionCategoryRepository;
import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.common.finance.TransactionType;
import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import com.exflow.obligation.ObligationDtos.CurrencySummaryBucket;
import com.exflow.obligation.ObligationDtos.ObligationDetailResponse;
import com.exflow.obligation.ObligationDtos.ObligationItemResponse;
import com.exflow.obligation.ObligationDtos.ObligationPageResponse;
import com.exflow.obligation.ObligationDtos.ObligationPaymentItemResponse;
import com.exflow.obligation.ObligationDtos.ObligationSummaryResponse;
import com.exflow.transaction.ExchangeRateSource;
import com.exflow.transaction.SourceObligationType;
import com.exflow.transaction.Transaction;
import com.exflow.transaction.TransactionOriginType;
import com.exflow.transaction.TransactionRepository;
import com.exflow.transaction.TransactionService;
import com.exflow.validation.DateValidationHelper;
import com.exflow.validation.MonetaryValidationHelper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class ObligationService {

    private static final Set<Integer> ALLOWED_PAGE_SIZES = Set.of(10, 20, 50);

    private final BusinessService businessService;
    private final ObligationRepository obligationRepository;
    private final ObligationPaymentRepository obligationPaymentRepository;
    private final TransactionRepository transactionRepository;
    private final TransactionService transactionService;
    private final CategoryService categoryService;
    private final TransactionCategoryRepository categoryRepository;
    private final CurrencyRegistry currencyRegistry;
    private final DisplayCurrencyResolver displayCurrencyResolver;
    private final MonetaryValidationHelper monetaryValidationHelper;
    private final DateValidationHelper dateValidationHelper;
    private final Clock utcClock;

    public ObligationService(
            BusinessService businessService,
            ObligationRepository obligationRepository,
            ObligationPaymentRepository obligationPaymentRepository,
            TransactionRepository transactionRepository,
            TransactionService transactionService,
            CategoryService categoryService,
            TransactionCategoryRepository categoryRepository,
            CurrencyRegistry currencyRegistry,
            DisplayCurrencyResolver displayCurrencyResolver,
            MonetaryValidationHelper monetaryValidationHelper,
            DateValidationHelper dateValidationHelper,
            Clock utcClock
    ) {
        this.businessService = businessService;
        this.obligationRepository = obligationRepository;
        this.obligationPaymentRepository = obligationPaymentRepository;
        this.transactionRepository = transactionRepository;
        this.transactionService = transactionService;
        this.categoryService = categoryService;
        this.categoryRepository = categoryRepository;
        this.currencyRegistry = currencyRegistry;
        this.displayCurrencyResolver = displayCurrencyResolver;
        this.monetaryValidationHelper = monetaryValidationHelper;
        this.dateValidationHelper = dateValidationHelper;
        this.utcClock = utcClock;
    }

    @Transactional(readOnly = true)
    public ObligationSummaryResponse getSummary(SourceObligationType obligationType, String requestedDisplayCurrency) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        return buildSummary(workspace, obligationType, requestedDisplayCurrency);
    }

    @Transactional(readOnly = true)
    public ObligationPageResponse listObligations(
            SourceObligationType obligationType,
            String search,
            String rawStatus,
            boolean overdueOnly,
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
        LocalDate todayUtc = LocalDate.now(utcClock);

        ObligationStatus statusFilter = parseOptionalStatus(rawStatus);
        ResolvedRange dateRange = resolveRange(rawRange, startDate, endDate, todayUtc);
        Pageable pageable = buildPageable(page, size, rawSort, rawDir);

        var spec = ObligationSpecifications.buildFilter(
                businessId,
                obligationType,
                statusFilter,
                overdueOnly,
                todayUtc,
                dateRange.startDate(),
                dateRange.endDate(),
                search
        );

        Page<Obligation> obligationPage = obligationRepository.findAll(spec, pageable);
        long totalWorkspaceCount = obligationRepository.count(
                ObligationSpecifications.buildFilter(businessId, obligationType, null, false, todayUtc, null, null, null)
        );

        List<ObligationItemResponse> items = obligationPage.getContent().stream()
                .map(o -> toItemResponse(
                        o,
                        todayUtc,
                        obligationPaymentRepository.countByObligationIdAndBusinessId(o.getId(), businessId)
                ))
                .toList();

        ObligationSummaryResponse summary = buildSummary(workspace, obligationType, requestedDisplayCurrency);

        return new ObligationPageResponse(
                items,
                obligationPage.getTotalElements(),
                totalWorkspaceCount,
                page,
                size,
                obligationPage.getTotalPages(),
                summary
        );
    }

    @Transactional(readOnly = true)
    public ObligationDetailResponse getDetail(
            SourceObligationType obligationType,
            Long obligationId,
            String requestedDisplayCurrency
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Obligation obligation = requireOwnedObligation(obligationId, workspace.business().getId(), obligationType);
        return buildDetailResponse(workspace, obligation, requestedDisplayCurrency);
    }

    @Transactional(readOnly = true)
    public List<ObligationPaymentItemResponse> listPayments(
            SourceObligationType obligationType,
            Long obligationId,
            String requestedDisplayCurrency
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Obligation obligation = requireOwnedObligation(obligationId, workspace.business().getId(), obligationType);
        return mapPaymentsForObligation(workspace, obligation, requestedDisplayCurrency);
    }

    @Transactional
    public ObligationDetailResponse createObligation(
            SourceObligationType obligationType,
            CreateObligationRequest request
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Business business = workspace.business();

        if (request.dueDate().isBefore(request.issueDate())) {
            throw ExFlowException.badRequest(
                    "INVALID_DUE_DATE",
                    "Due date cannot precede issue date.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("dueDate", "Must be on or after issueDate."))
            );
        }

        CurrencyDefinition currency = currencyRegistry.requireTransactionCurrency(request.currency(), "currency");
        BigDecimal scaledAmount = monetaryValidationHelper.validatePositiveAmount(
                request.originalAmount(),
                currency,
                "originalAmount"
        );

        Instant now = Instant.now(utcClock);
        Obligation saved = obligationRepository.saveAndFlush(Obligation.createOpen(
                business,
                obligationType,
                request.counterpartyName().trim(),
                request.description().trim(),
                normalizeOptionalText(request.referenceNumber()),
                normalizeOptionalText(request.notes()),
                scaledAmount,
                currency.code(),
                request.issueDate(),
                request.dueDate(),
                now
        ));

        return buildDetailResponse(workspace, saved, null);
    }

    @Transactional
    public ObligationDetailResponse updateObligation(
            SourceObligationType obligationType,
            Long obligationId,
            UpdateObligationRequest request
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Obligation obligation = obligationRepository
                .findLockedByIdAndBusinessIdAndObligationType(obligationId, workspace.business().getId(), obligationType)
                .orElseThrow(() -> notFoundForType(obligationType));

        if (obligation.getStatus() == ObligationStatus.PAID || obligation.getStatus() == ObligationStatus.CANCELLED) {
            throw ExFlowException.conflict(
                    "OBLIGATION_LOCKED",
                    "Paid or cancelled obligations cannot be modified."
            );
        }
        if (request.dueDate().isBefore(obligation.getIssueDate())) {
            throw ExFlowException.badRequest(
                    "INVALID_DUE_DATE",
                    "Due date cannot precede the obligation's issue date (" + obligation.getIssueDate() + ").",
                    List.of(new ApiErrorResponse.FieldErrorDetail("dueDate", "Must be on or after issueDate."))
            );
        }

        obligation.updateMetadata(
                request.counterpartyName().trim(),
                request.description().trim(),
                normalizeOptionalText(request.referenceNumber()),
                request.dueDate(),
                normalizeOptionalText(request.notes()),
                Instant.now(utcClock)
        );

        Obligation saved = obligationRepository.saveAndFlush(obligation);
        return buildDetailResponse(workspace, saved, null);
    }

    @Transactional
    public ObligationDetailResponse cancelObligation(
            SourceObligationType obligationType,
            Long obligationId,
            CancelObligationRequest request
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Long businessId = workspace.business().getId();
        Obligation obligation = obligationRepository
                .findLockedByIdAndBusinessIdAndObligationType(obligationId, businessId, obligationType)
                .orElseThrow(() -> notFoundForType(obligationType));

        if (obligation.getStatus() == ObligationStatus.CANCELLED) {
            throw ExFlowException.conflict("OBLIGATION_ALREADY_CANCELLED", "Obligation is already cancelled.");
        }
        if (obligation.getStatus() != ObligationStatus.OPEN
                || obligation.getSettledAmount().compareTo(BigDecimal.ZERO) > 0
                || obligationPaymentRepository.countByObligationIdAndBusinessId(obligation.getId(), businessId) > 0) {
            throw ExFlowException.conflict(
                    "OBLIGATION_HAS_PAYMENTS",
                    "Obligations with existing payment or reversal history cannot be cancelled; reverse active settlements instead."
            );
        }

        String reason = request != null ? normalizeOptionalText(request.cancellationReason()) : null;
        obligation.cancel(reason, Instant.now(utcClock));
        Obligation saved = obligationRepository.saveAndFlush(obligation);
        return buildDetailResponse(workspace, saved, null);
    }

    @Transactional
    public ObligationDetailResponse recordPayment(
            SourceObligationType obligationType,
            Long obligationId,
            RecordObligationPaymentRequest request
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Business business = workspace.business();
        BusinessConfiguration config = workspace.configuration();
        LocalDate todayUtc = LocalDate.now(utcClock);
        Instant now = Instant.now(utcClock);

        Obligation obligation = obligationRepository
                .findLockedByIdAndBusinessIdAndObligationType(obligationId, business.getId(), obligationType)
                .orElseThrow(() -> notFoundForType(obligationType));

        if (obligation.getStatus() == ObligationStatus.CANCELLED) {
            throw ExFlowException.conflict("OBLIGATION_CANCELLED", "Cannot record a payment against a cancelled obligation.");
        }
        if (obligation.getStatus() == ObligationStatus.PAID || obligation.getOutstandingAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw ExFlowException.conflict("OBLIGATION_ALREADY_SETTLED", "This obligation has already been fully settled.");
        }

        dateValidationHelper.validatePastOrPresentUtc(
                request.paymentDate(),
                utcClock,
                "FUTURE_TRANSACTION_DATE_NOT_ALLOWED",
                "paymentDate",
                "Future-dated settlement payments are not allowed in V1."
        );
        if (request.paymentDate().isBefore(obligation.getIssueDate())) {
            throw ExFlowException.badRequest(
                    "INVALID_PAYMENT_DATE",
                    "Payment date cannot precede obligation issue date (" + obligation.getIssueDate() + ").",
                    List.of(new ApiErrorResponse.FieldErrorDetail("paymentDate", "Must be on or after issueDate."))
            );
        }

        CurrencyDefinition oblCurrency = currencyRegistry.requireTransactionCurrency(obligation.getCurrency(), "currency");
        CurrencyDefinition baseCurrency = currencyRegistry.requireBaseCurrency(config.getBaseCurrency(), "baseCurrency");

        BigDecimal scaledPaymentAmount = monetaryValidationHelper.validatePositiveAmount(
                request.paymentAmount(),
                oblCurrency,
                "paymentAmount"
        );
        BigDecimal currentOutstanding = obligation.getOutstandingAmount().setScale(oblCurrency.minorUnitDigits(), RoundingMode.HALF_UP);
        if (scaledPaymentAmount.compareTo(currentOutstanding) > 0) {
            throw ExFlowException.badRequest(
                    "PAYMENT_EXCEEDS_OUTSTANDING",
                    "Payment amount (" + scaledPaymentAmount + " " + oblCurrency.code()
                            + ") exceeds remaining outstanding balance (" + currentOutstanding + " " + oblCurrency.code() + ").",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "paymentAmount",
                            "Cannot exceed outstanding balance of " + currentOutstanding + " " + oblCurrency.code() + "."
                    ))
            );
        }

        FxResult fx = computeFx(scaledPaymentAmount, oblCurrency, baseCurrency, request.exchangeRateToBase());

        TransactionType txType = obligationType == SourceObligationType.RECEIVABLE
                ? TransactionType.INCOME
                : TransactionType.EXPENSE;
        TransactionOriginType originType = obligationType == SourceObligationType.RECEIVABLE
                ? TransactionOriginType.RECEIVABLE_PAYMENT
                : TransactionOriginType.PAYABLE_PAYMENT;

        TransactionCategory category = resolveSettlementCategory(business.getId(), obligationType, txType, request.categoryId());

        ObligationPayment savedPayment = obligationPaymentRepository.saveAndFlush(ObligationPayment.createSettlement(
                business,
                obligation,
                txType,
                scaledPaymentAmount,
                oblCurrency.code(),
                request.paymentDate(),
                fx.rateToBase(),
                fx.rateSource(),
                now,
                fx.convertedBase(),
                baseCurrency.code(),
                category,
                normalizeOptionalText(request.reference()),
                normalizeOptionalText(request.notes()),
                now
        ));

        String txDescription = buildLedgerDescription(
                obligationType == SourceObligationType.RECEIVABLE ? "Receipt: " : "Payment: ",
                obligation.getCounterpartyName(),
                obligation.getDescription()
        );

        transactionService.recordObligationLinkedTransaction(
                workspace,
                category,
                txType,
                txDescription,
                request.paymentDate(),
                scaledPaymentAmount,
                oblCurrency.code(),
                fx.rateToBase(),
                fx.rateSource(),
                now,
                fx.convertedBase(),
                baseCurrency.code(),
                originType,
                obligationType,
                obligation.getId(),
                savedPayment.getId(),
                now
        );

        reconcileAndSaveObligation(obligation, business.getId(), oblCurrency.minorUnitDigits(), now);
        return buildDetailResponse(workspace, obligation, null);
    }

    @Transactional
    public ObligationDetailResponse reversePayment(
            SourceObligationType obligationType,
            Long obligationId,
            Long paymentId,
            ReverseObligationPaymentRequest request
    ) {
        OwnedWorkspaceContext workspace = businessService.requireOwnedWorkspace();
        Business business = workspace.business();
        Instant now = Instant.now(utcClock);

        String normalizedReason = normalizeMandatoryReversalReason(request.reversalReason());

        Obligation obligation = obligationRepository
                .findLockedByIdAndBusinessIdAndObligationType(obligationId, business.getId(), obligationType)
                .orElseThrow(() -> notFoundForType(obligationType));

        if (obligation.getStatus() == ObligationStatus.CANCELLED) {
            throw ExFlowException.conflict("OBLIGATION_CANCELLED", "Cannot reverse payments on a cancelled obligation.");
        }

        ObligationPayment target = obligationPaymentRepository
                .findWithCategoryByIdAndObligationIdAndBusinessId(paymentId, obligation.getId(), business.getId())
                .orElseThrow(() -> ExFlowException.notFound(
                        "PAYMENT_NOT_FOUND",
                        "Payment record could not be found on this obligation."
                ));

        if (target.getEntryType() != ObligationPaymentEntryType.SETTLEMENT) {
            throw ExFlowException.conflict(
                    "CANNOT_REVERSE_REVERSAL",
                    "A reversal entry cannot itself be reversed."
            );
        }
        if (target.isReversed()) {
            throw ExFlowException.conflict(
                    "PAYMENT_ALREADY_REVERSED",
                    "This settlement payment has already been reversed."
            );
        }

        dateValidationHelper.validatePastOrPresentUtc(
                request.reversalDate(),
                utcClock,
                "FUTURE_TRANSACTION_DATE_NOT_ALLOWED",
                "reversalDate",
                "Future-dated reversals are not allowed in V1."
        );
        if (request.reversalDate().isBefore(target.getPaymentDate())) {
            throw ExFlowException.badRequest(
                    "INVALID_REVERSAL_DATE",
                    "Reversal date cannot precede original payment date (" + target.getPaymentDate() + ").",
                    List.of(new ApiErrorResponse.FieldErrorDetail("reversalDate", "Must be on or after original paymentDate."))
            );
        }

        TransactionType oppositeType = obligationType == SourceObligationType.RECEIVABLE
                ? TransactionType.EXPENSE
                : TransactionType.INCOME;
        TransactionOriginType originType = obligationType == SourceObligationType.RECEIVABLE
                ? TransactionOriginType.RECEIVABLE_REVERSAL
                : TransactionOriginType.PAYABLE_REVERSAL;

        TransactionCategory reversalCategory = resolveReversalCategory(
                business.getId(),
                originType,
                oppositeType,
                request.categoryId()
        );

        target.markReversed(normalizedReason, now);
        obligationPaymentRepository.saveAndFlush(target);

        ObligationPayment savedReversal = obligationPaymentRepository.saveAndFlush(ObligationPayment.createReversal(
                business,
                obligation,
                target,
                oppositeType,
                request.reversalDate(),
                now,
                reversalCategory,
                normalizeOptionalText(request.reference()),
                normalizeOptionalText(request.notes()),
                now
        ));

        String txDescription = buildLedgerDescription(
                obligationType == SourceObligationType.RECEIVABLE ? "Reversal (Receipt): " : "Reversal (Payment): ",
                obligation.getCounterpartyName(),
                obligation.getDescription()
        );

        transactionService.recordObligationLinkedTransaction(
                workspace,
                reversalCategory,
                oppositeType,
                txDescription,
                request.reversalDate(),
                target.getPaymentAmount(),
                target.getPaymentCurrency(),
                target.getExchangeRateToBase(),
                target.getExchangeRateSource(),
                target.getExchangeRateCapturedAt(),
                target.getAmountBase(),
                target.getBaseCurrency(),
                originType,
                obligationType,
                obligation.getId(),
                savedReversal.getId(),
                now
        );

        CurrencyDefinition oblCurrency = currencyRegistry.requireTransactionCurrency(obligation.getCurrency(), "currency");
        reconcileAndSaveObligation(obligation, business.getId(), oblCurrency.minorUnitDigits(), now);
        return buildDetailResponse(workspace, obligation, null);
    }

    private void reconcileAndSaveObligation(
            Obligation obligation,
            Long businessId,
            int currencyScale,
            Instant now
    ) {
        BigDecimal rawNetSettled = obligationPaymentRepository.computeNetSettledAmount(obligation.getId(), businessId);
        BigDecimal netSettled = (rawNetSettled != null ? rawNetSettled : BigDecimal.ZERO)
                .setScale(currencyScale, RoundingMode.HALF_UP);
        obligation.applyReconciledBalances(netSettled, now);
        obligationRepository.saveAndFlush(obligation);
    }

    private TransactionCategory resolveSettlementCategory(
            Long businessId,
            SourceObligationType obligationType,
            TransactionType expectedType,
            Long requestedCategoryId
    ) {
        if (requestedCategoryId != null) {
            return requireMatchingOwnedCategory(requestedCategoryId, businessId, expectedType);
        }
        List<String> priorityNames = obligationType == SourceObligationType.RECEIVABLE
                ? List.of("sales revenue")
                : List.of("inventory & supplies", "operating expenses");
        return resolveDeterministicCategoryFallback(businessId, expectedType, priorityNames);
    }

    private TransactionCategory resolveReversalCategory(
            Long businessId,
            TransactionOriginType originType,
            TransactionType expectedType,
            Long requestedCategoryId
    ) {
        if (requestedCategoryId != null) {
            return requireMatchingOwnedCategory(requestedCategoryId, businessId, expectedType);
        }
        List<String> priorityNames = originType == TransactionOriginType.RECEIVABLE_REVERSAL
                ? List.of("operating expenses")
                : List.of("other income", "sales revenue");
        return resolveDeterministicCategoryFallback(businessId, expectedType, priorityNames);
    }

    private TransactionCategory requireMatchingOwnedCategory(
            Long categoryId,
            Long businessId,
            TransactionType expectedType
    ) {
        TransactionCategory cat = categoryService.requireOwnedCategory(categoryId, businessId);
        if (cat.getType() != expectedType) {
            throw ExFlowException.badRequest(
                    "CATEGORY_TYPE_MISMATCH",
                    "Category '" + cat.getName() + "' belongs to " + cat.getType().name()
                            + " and cannot be used for a " + expectedType.name() + " entry.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "categoryId",
                            "Must select a " + expectedType.name() + " category."
                    ))
            );
        }
        return cat;
    }

    private TransactionCategory resolveDeterministicCategoryFallback(
            Long businessId,
            TransactionType expectedType,
            List<String> priorityNormalizedNames
    ) {
        for (String normalizedName : priorityNormalizedNames) {
            Optional<TransactionCategory> match = categoryRepository
                    .findFirstByBusinessIdAndTypeAndNormalizedNameOrderBySystemDefaultDescIdAsc(
                            businessId,
                            expectedType,
                            normalizedName
                    );
            if (match.isPresent()) {
                return match.get();
            }
        }

        List<TransactionCategory> allMatching = categoryRepository
                .findByBusinessIdAndTypeOrderBySystemDefaultDescNameAscIdAsc(businessId, expectedType);
        if (!allMatching.isEmpty()) {
            return allMatching.get(0);
        }

        throw ExFlowException.badRequest(
                "NO_COMPATIBLE_CATEGORY",
                "No " + expectedType.name() + " category is available for this business workspace; create one before recording this entry.",
                List.of(new ApiErrorResponse.FieldErrorDetail(
                        "categoryId",
                        "No compatible " + expectedType.name() + " category exists."
                ))
        );
    }

    private FxResult computeFx(
            BigDecimal scaledPaymentAmount,
            CurrencyDefinition oblCurrency,
            CurrencyDefinition baseCurrency,
            BigDecimal requestedRate
    ) {
        if (oblCurrency.code().equals(baseCurrency.code())) {
            if (requestedRate != null && requestedRate.compareTo(BigDecimal.ONE) != 0) {
                throw ExFlowException.badRequest(
                        "INVALID_EXCHANGE_RATE",
                        "Base-currency settlements must use exchange rate 1.00000000.",
                        List.of(new ApiErrorResponse.FieldErrorDetail(
                                "exchangeRateToBase",
                                "Omit exchangeRateToBase or set 1 when obligation currency equals business base currency."
                        ))
                );
            }
            BigDecimal rate = BigDecimal.ONE.setScale(MonetaryValidationHelper.MAX_RATE_FRACTION_DIGITS, RoundingMode.UNNECESSARY);
            BigDecimal convertedBase = scaledPaymentAmount.setScale(baseCurrency.minorUnitDigits(), RoundingMode.HALF_UP);
            return new FxResult(rate, ExchangeRateSource.BASE_CURRENCY, convertedBase);
        }

        BigDecimal rate = monetaryValidationHelper.validateExchangeRate(requestedRate, "exchangeRateToBase");
        BigDecimal convertedBase = monetaryValidationHelper.convertToBaseCurrency(
                scaledPaymentAmount,
                rate,
                baseCurrency
        );
        return new FxResult(rate, ExchangeRateSource.MANUAL, convertedBase);
    }

    private ObligationSummaryResponse buildSummary(
            OwnedWorkspaceContext workspace,
            SourceObligationType obligationType,
            String requestedDisplayCurrency
    ) {
        Long businessId = workspace.business().getId();
        LocalDate todayUtc = LocalDate.now(utcClock);
        CurrencyDefinition baseCurrency = currencyRegistry.requireBaseCurrency(
                workspace.configuration().getBaseCurrency(),
                "baseCurrency"
        );
        int baseScale = baseCurrency.minorUnitDigits();
        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(
                workspace.configuration(),
                requestedDisplayCurrency
        );

        List<ObligationRepository.CurrencySummaryProjection> rows = obligationRepository.summarizeByCurrency(
                businessId,
                obligationType,
                todayUtc
        );

        BigDecimal baseOrig = BigDecimal.ZERO.setScale(baseScale, RoundingMode.HALF_UP);
        BigDecimal baseSettled = BigDecimal.ZERO.setScale(baseScale, RoundingMode.HALF_UP);
        BigDecimal baseOutstanding = BigDecimal.ZERO.setScale(baseScale, RoundingMode.HALF_UP);
        BigDecimal baseOverdue = BigDecimal.ZERO.setScale(baseScale, RoundingMode.HALF_UP);
        long totalCount = 0L;
        long openCount = 0L;
        long overdueCount = 0L;

        List<CurrencySummaryBucket> buckets = new java.util.ArrayList<>(rows.size());
        for (ObligationRepository.CurrencySummaryProjection row : rows) {
            int rowScale = currencyRegistry.find(row.getCurrency())
                    .map(CurrencyDefinition::minorUnitDigits)
                    .orElse(2);
            BigDecimal orig = safeScaled(row.getTotalOriginal(), rowScale);
            BigDecimal settled = safeScaled(row.getTotalSettled(), rowScale);
            BigDecimal out = safeScaled(row.getTotalOutstanding(), rowScale);
            BigDecimal overdue = safeScaled(row.getOverdueOutstanding(), rowScale);
            long rowTotalCount = row.getTotalCount() != null ? row.getTotalCount() : 0L;
            long rowOpenCount = row.getOpenCount() != null ? row.getOpenCount() : 0L;
            long rowOverdueCount = row.getOverdueCount() != null ? row.getOverdueCount() : 0L;

            totalCount += rowTotalCount;
            openCount += rowOpenCount;
            overdueCount += rowOverdueCount;

            if (baseCurrency.code().equals(row.getCurrency())) {
                baseOrig = orig.setScale(baseScale, RoundingMode.HALF_UP);
                baseSettled = settled.setScale(baseScale, RoundingMode.HALF_UP);
                baseOutstanding = out.setScale(baseScale, RoundingMode.HALF_UP);
                baseOverdue = overdue.setScale(baseScale, RoundingMode.HALF_UP);
            }

            buckets.add(new CurrencySummaryBucket(
                    row.getCurrency(),
                    orig,
                    settled,
                    out,
                    overdue,
                    rowTotalCount,
                    rowOpenCount,
                    rowOverdueCount
            ));
        }

        return new ObligationSummaryResponse(
                obligationType,
                baseCurrency.code(),
                resolution,
                baseOrig,
                baseSettled,
                baseOutstanding,
                baseOverdue,
                totalCount,
                openCount,
                overdueCount,
                List.copyOf(buckets)
        );
    }

    private ObligationDetailResponse buildDetailResponse(
            OwnedWorkspaceContext workspace,
            Obligation o,
            String requestedDisplayCurrency
    ) {
        LocalDate todayUtc = LocalDate.now(utcClock);
        int scale = currencyRegistry.find(o.getCurrency()).map(CurrencyDefinition::minorUnitDigits).orElse(2);
        List<ObligationPaymentItemResponse> payments = mapPaymentsForObligation(workspace, o, requestedDisplayCurrency);

        boolean canEdit = o.getStatus() == ObligationStatus.OPEN || o.getStatus() == ObligationStatus.PARTIALLY_PAID;
        boolean canRecordPayment = canEdit && o.getOutstandingAmount().compareTo(BigDecimal.ZERO) > 0;
        boolean canCancel = o.getStatus() == ObligationStatus.OPEN
                && o.getSettledAmount().compareTo(BigDecimal.ZERO) == 0
                && payments.isEmpty();

        return new ObligationDetailResponse(
                o.getId(),
                o.getObligationType(),
                o.getCounterpartyName(),
                o.getDescription(),
                o.getReferenceNumber(),
                o.getNotes(),
                o.getOriginalAmount().setScale(scale, RoundingMode.HALF_UP),
                o.getSettledAmount().setScale(scale, RoundingMode.HALF_UP),
                o.getOutstandingAmount().setScale(scale, RoundingMode.HALF_UP),
                o.getCurrency(),
                o.getIssueDate(),
                o.getDueDate(),
                o.getStatus(),
                o.isOverdueAt(todayUtc),
                canEdit,
                canRecordPayment,
                canCancel,
                o.getCancelledAt(),
                o.getCancellationReason(),
                o.getCreatedAt(),
                o.getUpdatedAt(),
                payments
        );
    }

    private List<ObligationPaymentItemResponse> mapPaymentsForObligation(
            OwnedWorkspaceContext workspace,
            Obligation obligation,
            String requestedDisplayCurrency
    ) {
        Long businessId = workspace.business().getId();
        LocalDate asOfDate = workspace.openingBalance().getAsOfDate();
        DisplayCurrencyResolution resolution = businessService.resolveDisplayCurrency(
                workspace.configuration(),
                requestedDisplayCurrency
        );
        List<ObligationPayment> payments = obligationPaymentRepository
                .findByObligationIdAndBusinessIdOrderByPaymentDateDescIdDesc(obligation.getId(), businessId);
        if (payments.isEmpty()) {
            return List.of();
        }

        List<Long> paymentIds = payments.stream().map(ObligationPayment::getId).toList();
        Map<Long, Long> txIdByPaymentId = new HashMap<>();
        for (Transaction tx : transactionRepository.findBySourcePaymentIdInAndBusinessId(paymentIds, businessId)) {
            if (tx.getSourcePaymentId() != null) {
                txIdByPaymentId.put(tx.getSourcePaymentId(), tx.getId());
            }
        }

        int payScale = currencyRegistry.find(obligation.getCurrency()).map(CurrencyDefinition::minorUnitDigits).orElse(2);
        int baseScale = currencyRegistry.find(workspace.configuration().getBaseCurrency())
                .map(CurrencyDefinition::minorUnitDigits)
                .orElse(2);

        return payments.stream()
                .map(p -> {
                    boolean counts = p.getPaymentDate().isAfter(asOfDate);
                    BigDecimal amountBase = p.getAmountBase().setScale(baseScale, RoundingMode.HALF_UP);
                    BigDecimal displayAmount = resolution.conversionApplied()
                            ? displayCurrencyResolver.resolveAmountForDisplay(amountBase, resolution)
                            : null;
                    return new ObligationPaymentItemResponse(
                            p.getId(),
                            obligation.getId(),
                            p.getObligationType(),
                            p.getEntryType(),
                            p.getTransactionType(),
                            p.getReversedPaymentId(),
                            p.getPaymentAmount().setScale(payScale, RoundingMode.HALF_UP),
                            p.getPaymentCurrency(),
                            p.getPaymentDate(),
                            p.getExchangeRateToBase().setScale(MonetaryValidationHelper.MAX_RATE_FRACTION_DIGITS, RoundingMode.UNNECESSARY),
                            p.getExchangeRateSource(),
                            p.getExchangeRateCapturedAt(),
                            amountBase,
                            p.getBaseCurrency(),
                            p.getCategory().getId(),
                            p.getCategory().getName(),
                            p.getReference(),
                            p.getNotes(),
                            p.isReversed(),
                            p.getReversedAt(),
                            p.getReversalReason(),
                            !counts,
                            counts,
                            txIdByPaymentId.get(p.getId()),
                            resolution,
                            displayAmount,
                            p.getCreatedAt()
                    );
                })
                .toList();
    }

    private ObligationItemResponse toItemResponse(Obligation o, LocalDate todayUtc, long paymentCount) {
        int scale = currencyRegistry.find(o.getCurrency()).map(CurrencyDefinition::minorUnitDigits).orElse(2);
        return new ObligationItemResponse(
                o.getId(),
                o.getObligationType(),
                o.getCounterpartyName(),
                o.getDescription(),
                o.getReferenceNumber(),
                o.getOriginalAmount().setScale(scale, RoundingMode.HALF_UP),
                o.getSettledAmount().setScale(scale, RoundingMode.HALF_UP),
                o.getOutstandingAmount().setScale(scale, RoundingMode.HALF_UP),
                o.getCurrency(),
                o.getIssueDate(),
                o.getDueDate(),
                o.getStatus(),
                o.isOverdueAt(todayUtc),
                paymentCount,
                o.getCreatedAt(),
                o.getUpdatedAt()
        );
    }

    private Obligation requireOwnedObligation(Long obligationId, Long businessId, SourceObligationType type) {
        return obligationRepository.findByIdAndBusinessIdAndObligationType(obligationId, businessId, type)
                .orElseThrow(() -> notFoundForType(type));
    }

    private static ExFlowException notFoundForType(SourceObligationType type) {
        String code = type == SourceObligationType.RECEIVABLE ? "RECEIVABLE_NOT_FOUND" : "PAYABLE_NOT_FOUND";
        String label = type == SourceObligationType.RECEIVABLE ? "Receivable" : "Payable";
        return ExFlowException.notFound(code, label + " could not be found in this business workspace.");
    }

    private ObligationStatus parseOptionalStatus(String rawStatus) {
        if (rawStatus == null || rawStatus.isBlank() || "ALL".equalsIgnoreCase(rawStatus.trim())) {
            return null;
        }
        try {
            return ObligationStatus.valueOf(rawStatus.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Invalid status filter. Must be ALL, OPEN, PARTIALLY_PAID, PAID, or CANCELLED.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("status", "Must be ALL, OPEN, PARTIALLY_PAID, PAID, or CANCELLED."))
            );
        }
    }

    private ResolvedRange resolveRange(String rawRange, LocalDate startDate, LocalDate endDate, LocalDate todayUtc) {
        String normalized = (rawRange == null || rawRange.isBlank())
                ? ((startDate != null || endDate != null) ? "custom" : "all_time")
                : rawRange.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "all_time" -> new ResolvedRange(null, null);
            case "this_month" -> new ResolvedRange(todayUtc.withDayOfMonth(1), todayUtc);
            case "last_7_days" -> new ResolvedRange(todayUtc.minusDays(6), todayUtc);
            case "last_30_days" -> new ResolvedRange(todayUtc.minusDays(29), todayUtc);
            case "last_90_days" -> new ResolvedRange(todayUtc.minusDays(89), todayUtc);
            case "custom" -> {
                dateValidationHelper.validateCustomDateRange(startDate, endDate);
                yield new ResolvedRange(startDate, endDate);
            }
            default -> throw ExFlowException.badRequest(
                    "INVALID_DATE_RANGE",
                    "Unsupported date range preset '" + rawRange + "'.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "range",
                            "Must be all_time, this_month, last_7_days, last_30_days, last_90_days, or custom."
                    ))
            );
        };
    }

    private Pageable buildPageable(int page, int size, String rawSort, String rawDir) {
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
                ? "duedate"
                : rawSort.trim().toLowerCase(Locale.ROOT);
        String sortField = switch (normalizedSort) {
            case "duedate", "due_date" -> "dueDate";
            case "outstandingamount", "outstanding_amount", "outstanding" -> "outstandingAmount";
            case "issuedate", "issue_date" -> "issueDate";
            case "originalamount", "amount" -> "originalAmount";
            default -> throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Invalid sort field '" + rawSort + "'.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "sort",
                            "Allowed values: dueDate, outstandingAmount, issueDate, originalAmount."
                    ))
            );
        };

        String normalizedDir = (rawDir == null || rawDir.isBlank())
                ? "asc"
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

        Sort sort = Sort.by(
                new Sort.Order(direction, sortField),
                new Sort.Order(Sort.Direction.DESC, "id")
        );
        return PageRequest.of(page - 1, size, sort);
    }

    private String normalizeMandatoryReversalReason(String rawReason) {
        String trimmed = rawReason != null ? rawReason.trim() : "";
        if (trimmed.isEmpty()) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "A non-empty reversal reason is required.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("reversalReason", "Reversal reason must not be blank."))
            );
        }
        if (trimmed.length() > 200) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Reversal reason must be at most 200 characters.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("reversalReason", "Maximum 200 characters allowed."))
            );
        }
        return trimmed;
    }

    private static String normalizeOptionalText(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static BigDecimal safeScaled(BigDecimal raw, int scale) {
        return (raw != null ? raw : BigDecimal.ZERO).setScale(scale, RoundingMode.HALF_UP);
    }

    private static String buildLedgerDescription(String prefix, String counterparty, String description) {
        String combined = prefix + counterparty + " — " + description;
        return combined.length() > 160 ? combined.substring(0, 160) : combined;
    }

    private record ResolvedRange(LocalDate startDate, LocalDate endDate) {
    }

    private record FxResult(BigDecimal rateToBase, ExchangeRateSource rateSource, BigDecimal convertedBase) {
    }
}
