import type { CurrencyCode } from '../types/dashboard';
import type {
  CategoryRecord,
  CreateCategoryInput,
  CreateTransactionInput,
  DateRangePreset,
  LedgerTransaction,
  PageSizeOption,
  TransactionFilterQuery,
  TransactionPageResult,
  UpdateTransactionInput,
} from '../types/transactions';
import { isApiError } from './apiErrors';
import type {
  CategoryResponse,
  CreateCategoryRequest,
  TransactionDetailResponse,
  TransactionPageResponse,
  TransactionQueryParams,
  TransactionSummaryItemResponse,
  TransactionUpsertRequest,
} from './apiTypes';
import { formatShortDate } from '../utils/currency';

const VALID_PAGE_SIZES = new Set<number>([10, 20, 50]);

export function mapCategoryResponseToRecord(dto: CategoryResponse): CategoryRecord {
  return {
    id: String(dto.id),
    name: dto.name,
    type: dto.type,
    isSystemDefault: Boolean(dto.isSystemDefault),
    createdAt: dto.createdAt,
  };
}

export function mapCreateCategoryInputToRequest(input: CreateCategoryInput): CreateCategoryRequest {
  return {
    name: input.name.trim(),
    type: input.type,
  };
}

export function mapFilterQueryToApiParams(
  query: TransactionFilterQuery,
  displayCurrency: CurrencyCode
): TransactionQueryParams {
  const parsedCategoryId = /^\d+$/.test(query.categoryId.trim())
    ? Number(query.categoryId.trim())
    : undefined;

  return {
    search: query.search.trim() ? query.search.trim() : undefined,
    type: query.type,
    categoryId: parsedCategoryId,
    range: query.range,
    startDate: query.range === 'custom' && query.startDate ? query.startDate : undefined,
    endDate: query.range === 'custom' && query.endDate ? query.endDate : undefined,
    sort: query.sort,
    dir: query.dir,
    page: query.page,
    size: query.size,
    displayCurrency,
  };
}

export function buildAppliedRangeLabel(
  range: DateRangePreset,
  appliedStartDate: string | null,
  appliedEndDate: string | null
): string {
  switch (range) {
    case 'this_month':
      return 'This Month';
    case 'last_7_days':
      return 'Last 7 Days';
    case 'last_30_days':
      return 'Last 30 Days';
    case 'last_90_days':
      return 'Last 90 Days';
    case 'all_time':
      return 'All Time';
    case 'custom': {
      if (appliedStartDate && appliedEndDate) {
        return `${formatShortDate(appliedStartDate)} – ${formatShortDate(appliedEndDate)}`;
      }
      if (appliedStartDate) {
        return `From ${formatShortDate(appliedStartDate)}`;
      }
      if (appliedEndDate) {
        return `Up to ${formatShortDate(appliedEndDate)}`;
      }
      return 'Custom Range';
    }
  }
}

export function mapTransactionItemDtoToLedger(dto: TransactionSummaryItemResponse): LedgerTransaction {
  return {
    id: String(dto.id),
    description: dto.description,
    categoryId: String(dto.categoryId),
    categoryName: dto.categoryName,
    type: dto.type,
    date: dto.date,
    originalAmount: dto.originalAmount,
    originalCurrency: dto.originalCurrency.toUpperCase(),
    exchangeRateToBase: dto.exchangeRateToBase,
    exchangeRateSource: dto.exchangeRateSource,
    exchangeRateCapturedAt: dto.exchangeRateCapturedAt,
    amountBase: dto.amountBase,
    baseCurrency: dto.baseCurrency,
    historicalBeforeOpeningBalance: Boolean(dto.historicalBeforeOpeningBalance),
    countsTowardBalance: Boolean(dto.countsTowardBalance),
    originType: dto.originType,
    isPaymentLinked: Boolean(dto.isPaymentLinked),
    displayAmount: dto.displayAmount ?? null,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

export function mapTransactionDetailDtoToLedger(dto: TransactionDetailResponse): LedgerTransaction {
  const base = mapTransactionItemDtoToLedger(dto);
  return {
    ...base,
    displayResolution: dto.displayResolution,
    linkedObligation: dto.linkedObligation
      ? {
          obligationType: dto.linkedObligation.obligationType,
          obligationId:
            dto.linkedObligation.obligationId != null
              ? String(dto.linkedObligation.obligationId)
              : null,
          paymentId:
            dto.linkedObligation.paymentId != null
              ? String(dto.linkedObligation.paymentId)
              : null,
        }
      : null,
  };
}

export function mapTransactionPageDtoToResult(
  dto: TransactionPageResponse,
  requestedRange: DateRangePreset
): TransactionPageResult {
  const normalizedSize: PageSizeOption = VALID_PAGE_SIZES.has(dto.size)
    ? (dto.size as PageSizeOption)
    : 20;

  return {
    items: dto.items.map(mapTransactionItemDtoToLedger),
    totalFilteredCount: dto.totalFilteredCount,
    totalWorkspaceCount: dto.totalWorkspaceCount,
    page: dto.page,
    size: normalizedSize,
    totalPages: dto.totalPages,
    summary: {
      totalIncomeBase: dto.summary.totalIncomeBase,
      totalExpensesBase: dto.summary.totalExpensesBase,
      netCashFlowBase: dto.summary.netCashFlowBase,
      qualifyingTransactionCount: dto.summary.qualifyingTransactionCount,
      openingBalanceAsOfDate: dto.summary.openingBalanceAsOfDate ?? null,
      baseCurrency: dto.summary.baseCurrency,
      appliedStartDate: dto.summary.appliedStartDate,
      appliedEndDate: dto.summary.appliedEndDate,
      appliedRangeLabel: buildAppliedRangeLabel(
        requestedRange,
        dto.summary.appliedStartDate,
        dto.summary.appliedEndDate
      ),
      displayResolution: dto.summary.displayResolution,
      displaySummary: dto.summary.displaySummary
        ? {
            totalIncome: dto.summary.displaySummary.totalIncome,
            totalExpenses: dto.summary.displaySummary.totalExpenses,
            netCashFlow: dto.summary.displaySummary.netCashFlow,
          }
        : null,
    },
  };
}

export function mapUpsertInputToApiRequest(
  input: CreateTransactionInput | UpdateTransactionInput,
  baseCurrency: CurrencyCode
): TransactionUpsertRequest {
  const normalizedCurrency = input.originalCurrency.trim().toUpperCase();
  const isBaseCurrency = normalizedCurrency === baseCurrency;

  return {
    type: input.type,
    description: input.description.trim(),
    categoryId: Number(input.categoryId),
    date: input.date,
    originalAmount: input.originalAmount.trim(),
    originalCurrency: normalizedCurrency,
    exchangeRateToBase: isBaseCurrency
      ? undefined
      : input.exchangeRateToBase?.trim() || undefined,
  };
}

export interface MappedTransactionApiError {
  code: string | null;
  message: string;
  fieldErrors: Record<string, string>;
}

export function mapTransactionApiError(
  error: unknown,
  fallbackMessage: string
): MappedTransactionApiError {
  if (!isApiError(error)) {
    return {
      code: null,
      message: error instanceof Error && error.message ? error.message : fallbackMessage,
      fieldErrors: {},
    };
  }

  const fieldErrors: Record<string, string> = {};
  if (Array.isArray(error.fieldErrors)) {
    for (const fe of error.fieldErrors) {
      if (fe.field && fe.message && !(fe.field in fieldErrors)) {
        fieldErrors[fe.field] = fe.message;
      }
    }
  }

  let message = error.message || fallbackMessage;
  if (
    error.errorCode === 'PAYMENT_LINKED_READ_ONLY' ||
    error.errorCode === 'PAYMENT_LINKED_TRANSACTION'
  ) {
    message =
      'This entry is linked to a Receivable or Payable payment and cannot be edited or deleted directly.';
  } else if (error.errorCode === 'DUPLICATE_CATEGORY') {
    message = error.message || 'A category with this name already exists for the selected type.';
  } else if (error.errorCode === 'CATEGORY_TYPE_MISMATCH') {
    message = error.message || 'The selected category does not match the transaction type.';
  } else if (error.errorCode === 'UNSUPPORTED_TRANSACTION_CURRENCY') {
    message = error.message || 'Please select a supported ISO 4217 currency code.';
  } else if (error.errorCode === 'INVALID_DATE_RANGE') {
    message =
      error.message ||
      'Invalid custom date range. Start date and end date are both required and start date cannot be after end date.';
  }

  return {
    code: error.errorCode || null,
    message: message || fallbackMessage,
    fieldErrors,
  };
}
