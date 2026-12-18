import type {
  DisplayCurrencyResolution,
  ExchangeRateSource,
  IsoCurrencyCode,
  TransactionOriginType,
} from '../services/apiTypes';
import type { CurrencyCode, TransactionType } from './dashboard';

export type DateRangePreset =
  | 'this_month'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'all_time'
  | 'custom';

export type TransactionSortField = 'date' | 'amount' | 'description' | 'type';

export type SortDirection = 'asc' | 'desc';

export type PageSizeOption = 10 | 20 | 50;

export interface CategoryRecord {
  id: string;
  name: string;
  type: TransactionType;
  isSystemDefault: boolean;
  createdAt: string; // ISO-8601 UTC
}

export interface PaymentObligationLink {
  obligationType: 'RECEIVABLE' | 'PAYABLE' | null;
  obligationId: string | null;
  paymentId: string | null;
}

export interface LedgerTransaction {
  id: string;
  description: string;
  categoryId: string;
  categoryName: string;
  type: TransactionType;
  date: string; // ISO YYYY-MM-DD
  /** Original entered amount stored as BigDecimal-compatible decimal string */
  originalAmount: string;
  originalCurrency: IsoCurrencyCode;
  /** Exchange rate from 1 originalCurrency to baseCurrency */
  exchangeRateToBase: string;
  exchangeRateSource: ExchangeRateSource;
  exchangeRateCapturedAt: string;
  /** Authoritative stored amount in business base currency (decimal string) */
  amountBase: string;
  baseCurrency: CurrencyCode;
  historicalBeforeOpeningBalance: boolean;
  countsTowardBalance: boolean;
  originType: TransactionOriginType;
  isPaymentLinked: boolean;
  displayAmount: string | null;
  displayResolution?: DisplayCurrencyResolution;
  linkedObligation?: PaymentObligationLink | null;
  createdAt: string; // ISO-8601 UTC
  updatedAt: string; // ISO-8601 UTC
}

export interface TransactionUrlQueryState {
  type: 'ALL' | TransactionType;
  categoryId: string;
  range: DateRangePreset;
  startDate: string;
  endDate: string;
  sort: TransactionSortField;
  dir: SortDirection;
  page: number;
  size: PageSizeOption;
}

export interface TransactionFilterQuery extends TransactionUrlQueryState {
  /** Search query remains transient client state and is never persisted in URL params */
  search: string;
}

export interface TransactionSummary {
  totalIncomeBase: string;
  totalExpensesBase: string;
  netCashFlowBase: string;
  qualifyingTransactionCount: number;
  openingBalanceAsOfDate: string | null;
  baseCurrency: CurrencyCode;
  appliedStartDate: string | null;
  appliedEndDate: string | null;
  appliedRangeLabel: string;
  displayResolution: DisplayCurrencyResolution;
  displaySummary: {
    totalIncome: string;
    totalExpenses: string;
    netCashFlow: string;
  } | null;
}

export interface TransactionPageResult {
  items: LedgerTransaction[];
  totalFilteredCount: number;
  totalWorkspaceCount: number;
  page: number;
  size: PageSizeOption;
  totalPages: number;
  summary: TransactionSummary;
}

export interface CreateTransactionInput {
  type: TransactionType;
  description: string;
  categoryId: string;
  date: string;
  originalAmount: string;
  originalCurrency: IsoCurrencyCode;
  exchangeRateToBase?: string;
}

export interface UpdateTransactionInput {
  type: TransactionType;
  description: string;
  categoryId: string;
  date: string;
  originalAmount: string;
  originalCurrency: IsoCurrencyCode;
  exchangeRateToBase?: string;
}

export interface CreateCategoryInput {
  name: string;
  type: TransactionType;
}
