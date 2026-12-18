import { isApiError } from '../../../services/apiErrors';
import type {
  ObligationDetailResponse,
  ObligationItemResponse,
  ObligationPageResponse,
  ObligationPaymentItemResponse,
  ObligationQueryParams,
  ObligationSummaryResponse,
} from '../../../services/apiTypes';
import type { CurrencyCode } from '../../../types/dashboard';
import type { PageSizeOption } from '../../../types/transactions';
import type {
  ObligationDetailView,
  ObligationFilterState,
  ObligationItemView,
  ObligationPageView,
  ObligationPaymentView,
  ObligationSummaryView,
} from '../types/obligations';

const VALID_SIZES = new Set<number>([10, 20, 50]);

export function mapObligationFilterToParams(
  filter: ObligationFilterState,
  displayCurrency: CurrencyCode
): ObligationQueryParams {
  return {
    search: filter.search.trim() ? filter.search.trim() : undefined,
    status: filter.status,
    overdueOnly: filter.overdueOnly ? true : undefined,
    range: filter.range,
    startDate: filter.range === 'custom' && filter.startDate ? filter.startDate : undefined,
    endDate: filter.range === 'custom' && filter.endDate ? filter.endDate : undefined,
    sort: filter.sort,
    dir: filter.dir,
    page: filter.page,
    size: filter.size,
    displayCurrency,
  };
}

export function mapSummaryDtoToView(dto: ObligationSummaryResponse): ObligationSummaryView {
  return {
    obligationType: dto.obligationType,
    baseCurrency: dto.baseCurrency as CurrencyCode,
    displayResolution: dto.displayResolution,
    totalOriginalBase: dto.totalOriginalBaseCurrencyOnly,
    totalSettledBase: dto.totalSettledBaseCurrencyOnly,
    totalOutstandingBase: dto.totalOutstandingBaseCurrencyOnly,
    overdueOutstandingBase: dto.overdueOutstandingBaseCurrencyOnly,
    totalCount: dto.totalCount,
    openCount: dto.openCount,
    overdueCount: dto.overdueCount,
    currencyBreakdowns: dto.currencyBreakdowns.map((b) => ({
      currency: b.currency.toUpperCase(),
      totalOriginal: b.totalOriginal,
      totalSettled: b.totalSettled,
      totalOutstanding: b.totalOutstanding,
      overdueOutstanding: b.overdueOutstanding,
      totalCount: b.totalCount,
      openCount: b.openCount,
      overdueCount: b.overdueCount,
    })),
  };
}

export function mapItemDtoToView(dto: ObligationItemResponse): ObligationItemView {
  return {
    id: String(dto.id),
    obligationType: dto.obligationType,
    counterpartyName: dto.counterpartyName,
    description: dto.description,
    referenceNumber: dto.referenceNumber,
    originalAmount: dto.originalAmount,
    settledAmount: dto.settledAmount,
    outstandingAmount: dto.outstandingAmount,
    currency: dto.currency.toUpperCase(),
    issueDate: dto.issueDate,
    dueDate: dto.dueDate,
    status: dto.status,
    overdue: Boolean(dto.overdue),
    paymentCount: dto.paymentCount,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

export function mapPageDtoToView(dto: ObligationPageResponse): ObligationPageView {
  const size: PageSizeOption = VALID_SIZES.has(dto.size) ? (dto.size as PageSizeOption) : 20;
  return {
    items: dto.items.map(mapItemDtoToView),
    totalFilteredCount: dto.totalFilteredCount,
    totalWorkspaceCount: dto.totalWorkspaceCount,
    page: dto.page,
    size,
    totalPages: dto.totalPages,
    summary: mapSummaryDtoToView(dto.summary),
  };
}

export function mapPaymentDtoToView(dto: ObligationPaymentItemResponse): ObligationPaymentView {
  return {
    id: String(dto.id),
    obligationId: String(dto.obligationId),
    obligationType: dto.obligationType,
    entryType: dto.entryType,
    transactionType: dto.transactionType,
    reversedPaymentId: dto.reversedPaymentId != null ? String(dto.reversedPaymentId) : null,
    paymentAmount: dto.paymentAmount,
    paymentCurrency: dto.paymentCurrency.toUpperCase(),
    paymentDate: dto.paymentDate,
    exchangeRateToBase: dto.exchangeRateToBase,
    exchangeRateSource: dto.exchangeRateSource,
    exchangeRateCapturedAt: dto.exchangeRateCapturedAt,
    amountBase: dto.amountBase,
    baseCurrency: dto.baseCurrency as CurrencyCode,
    categoryId: String(dto.categoryId),
    categoryName: dto.categoryName,
    reference: dto.reference,
    notes: dto.notes,
    reversed: Boolean(dto.reversed),
    reversedAt: dto.reversedAt,
    reversalReason: dto.reversalReason,
    historicalBeforeOpeningBalance: Boolean(dto.historicalBeforeOpeningBalance),
    countsTowardBalance: Boolean(dto.countsTowardBalance),
    linkedTransactionId: dto.linkedTransactionId != null ? String(dto.linkedTransactionId) : null,
    displayResolution: dto.displayResolution,
    displayAmount: dto.displayAmount ?? null,
    createdAt: dto.createdAt,
  };
}

export function mapDetailDtoToView(dto: ObligationDetailResponse): ObligationDetailView {
  return {
    id: String(dto.id),
    obligationType: dto.obligationType,
    counterpartyName: dto.counterpartyName,
    description: dto.description,
    referenceNumber: dto.referenceNumber,
    notes: dto.notes,
    originalAmount: dto.originalAmount,
    settledAmount: dto.settledAmount,
    outstandingAmount: dto.outstandingAmount,
    currency: dto.currency.toUpperCase(),
    issueDate: dto.issueDate,
    dueDate: dto.dueDate,
    status: dto.status,
    overdue: Boolean(dto.overdue),
    canEdit: Boolean(dto.canEdit),
    canRecordPayment: Boolean(dto.canRecordPayment),
    canCancel: Boolean(dto.canCancel),
    cancelledAt: dto.cancelledAt,
    cancellationReason: dto.cancellationReason,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    payments: dto.payments.map(mapPaymentDtoToView),
  };
}

export interface MappedObligationApiError {
  readonly code: string | null;
  readonly message: string;
  readonly fieldErrors: Record<string, string>;
  readonly isRetryable: boolean;
}

export function mapObligationApiError(
  error: unknown,
  fallbackMessage = 'Unable to process this obligation request right now.'
): MappedObligationApiError {
  if (!isApiError(error)) {
    return {
      code: null,
      message: error instanceof Error && error.message ? error.message : fallbackMessage,
      fieldErrors: {},
      isRetryable: true,
    };
  }

  const fieldErrors: Record<string, string> = {};
  for (const fe of error.fieldErrors) {
    if (fe.field && !fieldErrors[fe.field]) {
      fieldErrors[fe.field] = fe.message;
    }
  }

  let message = error.message || fallbackMessage;
  if (error.kind === 'NETWORK_ERROR' || error.kind === 'TIMEOUT_ERROR') {
    message = 'Could not reach the ExFlow server. Check your connection and try again.';
  }

  return {
    code: error.errorCode || null,
    message,
    fieldErrors,
    isRetryable: error.isRetryable || error.status === null || error.status >= 500,
  };
}
