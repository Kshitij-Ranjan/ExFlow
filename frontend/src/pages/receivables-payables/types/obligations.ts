import type {
  DisplayCurrencyResolution,
  ExchangeRateSource,
  IsoCurrencyCode,
  ObligationFilterStatus,
  ObligationPaymentEntryType,
  ObligationSortField,
  ObligationStatus,
  SourceObligationType,
} from '../../../services/apiTypes';
import type { CurrencyCode, TransactionType } from '../../../types/dashboard';
import type { DateRangePreset, PageSizeOption, SortDirection } from '../../../types/transactions';

export interface ObligationFilterState {
  readonly search: string;
  readonly status: ObligationFilterStatus;
  readonly overdueOnly: boolean;
  readonly range: DateRangePreset;
  readonly startDate: string;
  readonly endDate: string;
  readonly sort: ObligationSortField;
  readonly dir: SortDirection;
  readonly page: number;
  readonly size: PageSizeOption;
}

export interface CurrencyBreakdownView {
  readonly currency: IsoCurrencyCode;
  readonly totalOriginal: string;
  readonly totalSettled: string;
  readonly totalOutstanding: string;
  readonly overdueOutstanding: string;
  readonly totalCount: number;
  readonly openCount: number;
  readonly overdueCount: number;
}

export interface ObligationSummaryView {
  readonly obligationType: SourceObligationType;
  readonly baseCurrency: CurrencyCode;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly totalOriginalBase: string;
  readonly totalSettledBase: string;
  readonly totalOutstandingBase: string;
  readonly overdueOutstandingBase: string;
  readonly totalCount: number;
  readonly openCount: number;
  readonly overdueCount: number;
  readonly currencyBreakdowns: ReadonlyArray<CurrencyBreakdownView>;
}

export interface ObligationItemView {
  readonly id: string;
  readonly obligationType: SourceObligationType;
  readonly counterpartyName: string;
  readonly description: string;
  readonly referenceNumber: string | null;
  readonly originalAmount: string;
  readonly settledAmount: string;
  readonly outstandingAmount: string;
  readonly currency: IsoCurrencyCode;
  readonly issueDate: string;
  readonly dueDate: string;
  readonly status: ObligationStatus;
  readonly overdue: boolean;
  readonly paymentCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ObligationPageView {
  readonly items: ReadonlyArray<ObligationItemView>;
  readonly totalFilteredCount: number;
  readonly totalWorkspaceCount: number;
  readonly page: number;
  readonly size: PageSizeOption;
  readonly totalPages: number;
  readonly summary: ObligationSummaryView;
}

export interface ObligationPaymentView {
  readonly id: string;
  readonly obligationId: string;
  readonly obligationType: SourceObligationType;
  readonly entryType: ObligationPaymentEntryType;
  readonly transactionType: TransactionType;
  readonly reversedPaymentId: string | null;
  readonly paymentAmount: string;
  readonly paymentCurrency: IsoCurrencyCode;
  readonly paymentDate: string;
  readonly exchangeRateToBase: string;
  readonly exchangeRateSource: ExchangeRateSource;
  readonly exchangeRateCapturedAt: string;
  readonly amountBase: string;
  readonly baseCurrency: CurrencyCode;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly reference: string | null;
  readonly notes: string | null;
  readonly reversed: boolean;
  readonly reversedAt: string | null;
  readonly reversalReason: string | null;
  readonly historicalBeforeOpeningBalance: boolean;
  readonly countsTowardBalance: boolean;
  readonly linkedTransactionId: string | null;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly displayAmount: string | null;
  readonly createdAt: string;
}

export interface ObligationDetailView {
  readonly id: string;
  readonly obligationType: SourceObligationType;
  readonly counterpartyName: string;
  readonly description: string;
  readonly referenceNumber: string | null;
  readonly notes: string | null;
  readonly originalAmount: string;
  readonly settledAmount: string;
  readonly outstandingAmount: string;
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
  readonly payments: ReadonlyArray<ObligationPaymentView>;
}
