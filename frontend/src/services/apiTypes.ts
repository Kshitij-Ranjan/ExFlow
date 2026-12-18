/**
 * Plain decimal string preserving exact Java BigDecimal precision across JSON boundaries
 * without IEEE-754 floating-point rounding.
 */
export type DecimalString = string;

export type BaseSelectableCurrency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'SGD' | 'AED';

export type IsoCurrencyCode = string;

export type TransactionType = 'INCOME' | 'EXPENSE';

export type TransactionFilterType = 'ALL' | TransactionType;

export type ExchangeRateSource = 'BASE_CURRENCY' | 'MANUAL';

export type TransactionOriginType =
  | 'DIRECT'
  | 'RECEIVABLE_PAYMENT'
  | 'PAYABLE_PAYMENT'
  | 'RECEIVABLE_REVERSAL'
  | 'PAYABLE_REVERSAL';

export type SourceObligationType = 'RECEIVABLE' | 'PAYABLE';

export type DisplayCurrencyResolutionStatus =
  | 'MATCHED'
  | 'UNAVAILABLE'
  | 'CONVERTED';

export interface DisplayCurrencyResolution {
  readonly status: DisplayCurrencyResolutionStatus;
  readonly requestedCurrency: BaseSelectableCurrency;
  readonly effectiveCurrency: BaseSelectableCurrency;
  readonly conversionApplied: boolean;
  readonly rate: DecimalString | null;
  readonly source: string | null;
  readonly timestamp: string | null;
  readonly unavailabilityReason: string | null;
}

/* ===========================
   Auth & Owner (AUTH-001/002, OWN-001)
   =========================== */

export interface RegisterRequest {
  readonly fullName: string;
  readonly email: string;
  readonly password: string;
}

export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface OwnerBusinessSummary {
  readonly id: number;
  readonly businessName: string;
  readonly businessType: string;
  readonly location: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayCurrency: BaseSelectableCurrency;
}

export interface OwnerProfileResponse {
  readonly id: number;
  readonly fullName: string;
  readonly email: string;
  readonly onboarded: boolean;
  readonly business: OwnerBusinessSummary | null;
}

export interface AuthResponse {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresInSeconds: number;
  readonly owner: OwnerProfileResponse;
}

/* ===========================
   Onboarding & Business Config (ONB-001, BIZ-001/002)
   =========================== */

export interface OpeningBalanceDetails {
  readonly amount: DecimalString;
  readonly currency: BaseSelectableCurrency;
  readonly asOfDate: string; // YYYY-MM-DD
}

export interface BusinessOnboardingRequest {
  readonly businessName: string;
  readonly businessType: string;
  readonly location: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly openingBalanceAmount: DecimalString | number;
  readonly openingBalanceDate: string; // YYYY-MM-DD
}

export interface OnboardingResponse {
  readonly businessId: number;
  readonly businessName: string;
  readonly businessType: string;
  readonly location: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayCurrency: BaseSelectableCurrency;
  readonly openingBalance: OpeningBalanceDetails;
  readonly onboardedAt: string; // ISO-8601 UTC
}

export interface BusinessConfigurationResponse {
  readonly businessId: number;
  readonly businessName: string;
  readonly businessType: string;
  readonly location: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayCurrency: BaseSelectableCurrency;
  readonly openingBalance: OpeningBalanceDetails;
  readonly onboardedAt: string; // ISO-8601 UTC
}

export interface UpdateOwnerProfileRequest {
  readonly fullName: string;
}

export interface ChangePasswordRequest {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}

export interface ChangePasswordResponse {
  readonly updatedAt: string; // ISO-8601 UTC
  readonly message: string;
  readonly sessionPolicy: string;
}

export interface UpdateBusinessProfileRequest {
  readonly businessName: string;
  readonly businessType: string;
  readonly location: string;
}

export interface UpdateDisplayCurrencyRequest {
  readonly displayCurrency: BaseSelectableCurrency;
}

export interface DisplayCurrencyPreferenceResponse {
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayCurrency: BaseSelectableCurrency;
  readonly displayResolution: DisplayCurrencyResolution;
}

/* ===========================
   Categories (CAT-001/002)
   =========================== */

export interface CategoryResponse {
  readonly id: number;
  readonly name: string;
  readonly type: TransactionType;
  readonly isSystemDefault: boolean;
  readonly createdAt: string; // ISO-8601 UTC
}

export interface CreateCategoryRequest {
  readonly name: string;
  readonly type: TransactionType;
}

/* ===========================
   Transactions (TXN-001..005)
   =========================== */

export type BackendDateRangePreset =
  | 'all_time'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_month'
  | 'custom';

export type BackendTransactionSortField =
  | 'date'
  | 'amount'
  | 'description'
  | 'type';

export type BackendSortDirection = 'asc' | 'desc';

export type BackendPageSize = 10 | 20 | 50;

export interface TransactionQueryParams {
  readonly search?: string;
  readonly type?: TransactionFilterType;
  readonly categoryId?: number;
  readonly range?: BackendDateRangePreset;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly sort?: BackendTransactionSortField;
  readonly dir?: BackendSortDirection;
  readonly page?: number;
  readonly size?: BackendPageSize;
  readonly displayCurrency?: BaseSelectableCurrency;
}

export interface LinkedObligationSummary {
  readonly obligationType: SourceObligationType | null;
  readonly obligationId: number | null;
  readonly paymentId: number | null;
}

export interface TransactionUpsertRequest {
  readonly type: TransactionType;
  readonly description: string;
  readonly categoryId: number;
  readonly date: string; // YYYY-MM-DD
  readonly originalAmount: DecimalString | number;
  readonly originalCurrency: IsoCurrencyCode;
  readonly exchangeRateToBase?: DecimalString | number | null;
}

export type CreateTransactionRequest = TransactionUpsertRequest;
export type UpdateTransactionRequest = TransactionUpsertRequest;

export interface TransactionSummaryItemResponse {
  readonly id: number;
  readonly description: string;
  readonly type: TransactionType;
  readonly categoryId: number;
  readonly categoryName: string;
  readonly date: string; // YYYY-MM-DD
  readonly originalAmount: DecimalString;
  readonly originalCurrency: IsoCurrencyCode;
  readonly exchangeRateToBase: DecimalString;
  readonly exchangeRateSource: ExchangeRateSource;
  readonly exchangeRateCapturedAt: string; // ISO-8601 UTC
  readonly amountBase: DecimalString;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly historicalBeforeOpeningBalance: boolean;
  readonly countsTowardBalance: boolean;
  readonly originType: TransactionOriginType;
  readonly isPaymentLinked: boolean;
  readonly displayAmount: DecimalString | null;
  readonly createdAt: string; // ISO-8601 UTC
  readonly updatedAt: string; // ISO-8601 UTC
}

export interface TransactionDetailResponse extends TransactionSummaryItemResponse {
  readonly linkedObligation: LinkedObligationSummary | null;
  readonly displayResolution: DisplayCurrencyResolution;
}

export interface DisplaySummaryAmounts {
  readonly totalIncome: DecimalString;
  readonly totalExpenses: DecimalString;
  readonly netCashFlow: DecimalString;
}

export interface TransactionSummaryResponse {
  readonly totalIncomeBase: DecimalString;
  readonly totalExpensesBase: DecimalString;
  readonly netCashFlowBase: DecimalString;
  readonly qualifyingTransactionCount: number;
  readonly openingBalanceAsOfDate: string; // YYYY-MM-DD
  readonly appliedStartDate: string | null;
  readonly appliedEndDate: string | null;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly displaySummary: DisplaySummaryAmounts | null;
}

export interface TransactionPageResponse {
  readonly items: readonly TransactionSummaryItemResponse[];
  readonly totalFilteredCount: number;
  readonly totalWorkspaceCount: number;
  readonly page: number;
  readonly size: number;
  readonly totalPages: number;
  readonly summary: TransactionSummaryResponse;
}

/* ===========================
   Dashboard (DASH-001)
   =========================== */

export interface DashboardDisplayAmounts {
  readonly calculatedBalance: DecimalString;
  readonly currentMonthExpenses: DecimalString;
}

export interface DashboardSummaryResponse {
  readonly ownerName: string;
  readonly businessName: string;
  readonly businessType: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly openingBalanceBase: DecimalString;
  readonly openingBalanceAsOfDate: string; // YYYY-MM-DD
  readonly calculatedBalanceBase: DecimalString;
  readonly currentMonthExpensesBase: DecimalString;
  readonly currentMonthLabel: string;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly displayAmounts: DashboardDisplayAmounts | null;
}

/* ===========================
   Expense Analytics (ANA-001/002/003)
   =========================== */

export type AnalyticsGroupByParam = 'auto' | 'day' | 'month';

export interface AnalyticsQueryParams {
  readonly range?: BackendDateRangePreset;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly displayCurrency?: BaseSelectableCurrency;
}

export interface AnalyticsTrendsQueryParams extends AnalyticsQueryParams {
  readonly groupBy?: AnalyticsGroupByParam;
}

export interface AnalyticsOverviewDisplayAmounts {
  readonly totalIncome: DecimalString;
  readonly totalExpenses: DecimalString;
  readonly netCashMovement: DecimalString;
  readonly averageMonthlyExpenses: DecimalString;
}

export interface AnalyticsComparisonDisplayAmounts {
  readonly currentPeriodExpenses: DecimalString;
  readonly previousPeriodExpenses: DecimalString;
  readonly absoluteChange: DecimalString;
}

export interface AnalyticsSpendingComparisonResponse {
  readonly applicable: boolean;
  readonly currentPeriodStart: string | null;
  readonly currentPeriodEnd: string | null;
  readonly currentPeriodExpensesBase: DecimalString;
  readonly previousPeriodStart: string | null;
  readonly previousPeriodEnd: string | null;
  readonly previousPeriodExpensesBase: DecimalString;
  readonly absoluteChangeBase: DecimalString | null;
  readonly percentageChange: DecimalString | null;
  readonly baselineStatus: 'COMPARABLE' | 'NO_PREVIOUS_BASELINE' | 'UNBOUNDED_RANGE';
  readonly comparisonLabel: string;
  readonly displayAmounts: AnalyticsComparisonDisplayAmounts | null;
}

export interface AnalyticsOverviewResponse {
  readonly appliedRange: string;
  readonly appliedStartDate: string | null;
  readonly appliedEndDate: string | null;
  readonly effectiveQualifyingStartDate: string | null;
  readonly effectiveQualifyingEndDate: string | null;
  readonly openingBalanceAsOfDate: string;
  readonly todayUtc: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly qualifyingTransactionCount: number;
  readonly excludedHistoricalCount: number;
  readonly totalIncomeBase: DecimalString;
  readonly totalExpensesBase: DecimalString;
  readonly netCashMovementBase: DecimalString;
  readonly averageMonthlyExpensesBase: DecimalString;
  readonly applicableReportingMonths: number;
  readonly averageMonthlyExpensesNote: string;
  readonly displayAmounts: AnalyticsOverviewDisplayAmounts | null;
  readonly spendingComparison: AnalyticsSpendingComparisonResponse;
}

export interface AnalyticsTrendDisplayAmounts {
  readonly income: DecimalString;
  readonly expense: DecimalString;
  readonly netMovement: DecimalString;
}

export interface AnalyticsTrendBucketItem {
  readonly periodKey: string;
  readonly label: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly incomeBase: DecimalString;
  readonly expenseBase: DecimalString;
  readonly netMovementBase: DecimalString;
  readonly transactionCount: number;
  readonly displayAmounts: AnalyticsTrendDisplayAmounts | null;
}

export interface AnalyticsMonthlyTrendItem {
  readonly monthKey: string;
  readonly label: string;
  readonly year: number;
  readonly month: number;
  readonly incomeBase: DecimalString;
  readonly expenseBase: DecimalString;
  readonly netMovementBase: DecimalString;
  readonly transactionCount: number;
  readonly displayAmounts: AnalyticsTrendDisplayAmounts | null;
}

export interface AnalyticsTrendsResponse {
  readonly appliedRange: string;
  readonly appliedStartDate: string | null;
  readonly appliedEndDate: string | null;
  readonly effectiveQualifyingStartDate: string | null;
  readonly effectiveQualifyingEndDate: string | null;
  readonly openingBalanceAsOfDate: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly requestedGroupBy: AnalyticsGroupByParam;
  readonly comparisonGranularity: 'DAY' | 'MONTH';
  readonly comparisonSeries: readonly AnalyticsTrendBucketItem[];
  readonly monthlyTrends: readonly AnalyticsMonthlyTrendItem[];
}

export interface AnalyticsCategorySpendItem {
  readonly rank: number;
  readonly categoryId: number;
  readonly categoryName: string;
  readonly systemDefault: boolean;
  readonly totalAmountBase: DecimalString;
  readonly displayAmount: DecimalString | null;
  readonly transactionCount: number;
  readonly percentageShare: DecimalString | null;
}

export interface AnalyticsCategoryBreakdownResponse {
  readonly appliedRange: string;
  readonly appliedStartDate: string | null;
  readonly appliedEndDate: string | null;
  readonly effectiveQualifyingStartDate: string | null;
  readonly effectiveQualifyingEndDate: string | null;
  readonly openingBalanceAsOfDate: string;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly totalQualifyingExpensesBase: DecimalString;
  readonly displayTotalQualifyingExpenses: DecimalString | null;
  readonly totalExpenseTransactionCount: number;
  readonly categoriesWithSpendingCount: number;
  readonly breakdown: readonly AnalyticsCategorySpendItem[];
  readonly highestSpendingCategories: readonly AnalyticsCategorySpendItem[];
}

/* ===========================
   Receivables & Payables (REC-001..009, PAY-001..009)
   =========================== */

export type ObligationStatus = 'OPEN' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';

export type ObligationFilterStatus = 'ALL' | ObligationStatus;

export type ObligationPaymentEntryType = 'SETTLEMENT' | 'REVERSAL';

export type ObligationSortField =
  | 'dueDate'
  | 'outstandingAmount'
  | 'issueDate'
  | 'originalAmount';

export interface ObligationQueryParams {
  readonly search?: string;
  readonly status?: ObligationFilterStatus;
  readonly overdueOnly?: boolean;
  readonly range?: BackendDateRangePreset;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly sort?: ObligationSortField;
  readonly dir?: BackendSortDirection;
  readonly page?: number;
  readonly size?: BackendPageSize;
  readonly displayCurrency?: BaseSelectableCurrency;
}

export interface CreateObligationRequest {
  readonly counterpartyName: string;
  readonly description: string;
  readonly referenceNumber?: string | null;
  readonly originalAmount: DecimalString | number;
  readonly currency: IsoCurrencyCode;
  readonly issueDate: string; // YYYY-MM-DD
  readonly dueDate: string; // YYYY-MM-DD
  readonly notes?: string | null;
}

export interface UpdateObligationRequest {
  readonly counterpartyName: string;
  readonly description: string;
  readonly referenceNumber?: string | null;
  readonly dueDate: string; // YYYY-MM-DD
  readonly notes?: string | null;
}

export interface RecordObligationPaymentRequest {
  readonly paymentAmount: DecimalString | number;
  readonly paymentDate: string; // YYYY-MM-DD
  readonly exchangeRateToBase?: DecimalString | number | null;
  readonly categoryId?: number | null;
  readonly reference?: string | null;
  readonly notes?: string | null;
}

export interface ReverseObligationPaymentRequest {
  readonly reversalDate: string; // YYYY-MM-DD
  readonly reversalReason: string;
  readonly categoryId?: number | null;
  readonly reference?: string | null;
  readonly notes?: string | null;
}

export interface CancelObligationRequest {
  readonly cancellationReason?: string | null;
}

export interface CurrencySummaryBucket {
  readonly currency: IsoCurrencyCode;
  readonly totalOriginal: DecimalString;
  readonly totalSettled: DecimalString;
  readonly totalOutstanding: DecimalString;
  readonly overdueOutstanding: DecimalString;
  readonly totalCount: number;
  readonly openCount: number;
  readonly overdueCount: number;
}

export interface ObligationSummaryResponse {
  readonly obligationType: SourceObligationType;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly totalOriginalBaseCurrencyOnly: DecimalString;
  readonly totalSettledBaseCurrencyOnly: DecimalString;
  readonly totalOutstandingBaseCurrencyOnly: DecimalString;
  readonly overdueOutstandingBaseCurrencyOnly: DecimalString;
  readonly totalCount: number;
  readonly openCount: number;
  readonly overdueCount: number;
  readonly currencyBreakdowns: readonly CurrencySummaryBucket[];
}

export interface ObligationItemResponse {
  readonly id: number;
  readonly obligationType: SourceObligationType;
  readonly counterpartyName: string;
  readonly description: string;
  readonly referenceNumber: string | null;
  readonly originalAmount: DecimalString;
  readonly settledAmount: DecimalString;
  readonly outstandingAmount: DecimalString;
  readonly currency: IsoCurrencyCode;
  readonly issueDate: string; // YYYY-MM-DD
  readonly dueDate: string; // YYYY-MM-DD
  readonly status: ObligationStatus;
  readonly overdue: boolean;
  readonly paymentCount: number;
  readonly createdAt: string; // ISO-8601 UTC
  readonly updatedAt: string; // ISO-8601 UTC
}

export interface ObligationPageResponse {
  readonly items: readonly ObligationItemResponse[];
  readonly totalFilteredCount: number;
  readonly totalWorkspaceCount: number;
  readonly page: number;
  readonly size: number;
  readonly totalPages: number;
  readonly summary: ObligationSummaryResponse;
}

export interface ObligationPaymentItemResponse {
  readonly id: number;
  readonly obligationId: number;
  readonly obligationType: SourceObligationType;
  readonly entryType: ObligationPaymentEntryType;
  readonly transactionType: TransactionType;
  readonly reversedPaymentId: number | null;
  readonly paymentAmount: DecimalString;
  readonly paymentCurrency: IsoCurrencyCode;
  readonly paymentDate: string; // YYYY-MM-DD
  readonly exchangeRateToBase: DecimalString;
  readonly exchangeRateSource: ExchangeRateSource;
  readonly exchangeRateCapturedAt: string; // ISO-8601 UTC
  readonly amountBase: DecimalString;
  readonly baseCurrency: BaseSelectableCurrency;
  readonly categoryId: number;
  readonly categoryName: string;
  readonly reference: string | null;
  readonly notes: string | null;
  readonly reversed: boolean;
  readonly reversedAt: string | null;
  readonly reversalReason: string | null;
  readonly historicalBeforeOpeningBalance: boolean;
  readonly countsTowardBalance: boolean;
  readonly linkedTransactionId: number | null;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly displayAmount: DecimalString | null;
  readonly createdAt: string; // ISO-8601 UTC
}

export interface ObligationDetailResponse {
  readonly id: number;
  readonly obligationType: SourceObligationType;
  readonly counterpartyName: string;
  readonly description: string;
  readonly referenceNumber: string | null;
  readonly notes: string | null;
  readonly originalAmount: DecimalString;
  readonly settledAmount: DecimalString;
  readonly outstandingAmount: DecimalString;
  readonly currency: IsoCurrencyCode;
  readonly issueDate: string;
  readonly dueDate: string;
  readonly status: ObligationStatus;
  readonly overdue: boolean;
  readonly canEdit: boolean;
  readonly canRecordPayment: boolean;
  readonly canCancel: boolean;
  readonly cancelledAt: string | null;
  readonly cancellationReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly payments: readonly ObligationPaymentItemResponse[];
}
