import type { CurrencyCode, DashboardSummaryView } from '../types/dashboard';
import { isApiError } from './apiErrors';
import type { DashboardSummaryResponse } from './apiTypes';

export function mapDashboardSummaryDtoToView(
  dto: DashboardSummaryResponse
): DashboardSummaryView {
  return {
    ownerName: dto.ownerName,
    businessName: dto.businessName,
    businessType: dto.businessType,
    baseCurrency: dto.baseCurrency as CurrencyCode,
    openingBalanceBase: dto.openingBalanceBase,
    openingBalanceAsOfDate: dto.openingBalanceAsOfDate,
    calculatedBalanceBase: dto.calculatedBalanceBase,
    currentMonthExpensesBase: dto.currentMonthExpensesBase,
    currentMonthLabel: dto.currentMonthLabel,
    displayResolution: dto.displayResolution,
    displayAmounts: dto.displayAmounts
      ? {
          calculatedBalance: dto.displayAmounts.calculatedBalance,
          currentMonthExpenses: dto.displayAmounts.currentMonthExpenses,
        }
      : null,
  };
}

export interface MappedDashboardApiError {
  code: string | null;
  message: string;
  isRetryable: boolean;
}

export function mapDashboardApiError(
  error: unknown,
  fallbackMessage = 'Unable to load your dashboard summary right now.'
): MappedDashboardApiError {
  if (!isApiError(error)) {
    return {
      code: null,
      message: error instanceof Error && error.message ? error.message : fallbackMessage,
      isRetryable: true,
    };
  }

  let message = error.message || fallbackMessage;
  if (error.errorCode === 'UNSUPPORTED_DISPLAY_CURRENCY') {
    message = 'The selected display currency is not supported.';
  } else if (error.errorCode === 'BUSINESS_NOT_ONBOARDED') {
    message = 'Complete business onboarding before loading dashboard metrics.';
  } else if (error.kind === 'NETWORK_ERROR' || error.kind === 'TIMEOUT_ERROR') {
    message = 'Could not reach the ExFlow server. Check your connection and try again.';
  }

  return {
    code: error.errorCode || null,
    message,
    isRetryable: error.isRetryable || error.status === null || error.status >= 500,
  };
}
