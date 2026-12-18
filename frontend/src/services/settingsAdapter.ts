import type { CurrencyCode } from '../types/dashboard';
import { isApiError } from './apiErrors';
import type { BusinessConfigurationResponse, DecimalString } from './apiTypes';

export interface BusinessConfigurationView {
  readonly businessId: number;
  readonly businessName: string;
  readonly businessType: string;
  readonly location: string;
  readonly baseCurrency: CurrencyCode;
  readonly displayCurrency: CurrencyCode;
  readonly openingBalanceAmount: DecimalString;
  readonly openingBalanceCurrency: CurrencyCode;
  readonly openingBalanceAsOfDate: string;
  readonly onboardedAt: string;
}

export function mapBusinessConfigDtoToView(
  dto: BusinessConfigurationResponse
): BusinessConfigurationView {
  return {
    businessId: dto.businessId,
    businessName: dto.businessName,
    businessType: dto.businessType,
    location: dto.location,
    baseCurrency: dto.baseCurrency as CurrencyCode,
    displayCurrency: dto.displayCurrency as CurrencyCode,
    openingBalanceAmount: dto.openingBalance.amount,
    openingBalanceCurrency: dto.openingBalance.currency as CurrencyCode,
    openingBalanceAsOfDate: dto.openingBalance.asOfDate,
    onboardedAt: dto.onboardedAt,
  };
}

export interface MappedSettingsApiError {
  readonly code: string | null;
  readonly message: string;
  readonly fieldErrors: Record<string, string>;
  readonly isRetryable: boolean;
}

export function mapSettingsApiError(
  error: unknown,
  fallbackMessage = 'Unable to save settings right now.'
): MappedSettingsApiError {
  if (!isApiError(error)) {
    return {
      code: null,
      message: error instanceof Error && error.message ? error.message : fallbackMessage,
      fieldErrors: {},
      isRetryable: true,
    };
  }

  const fieldErrors: Record<string, string> = {};
  for (const detail of error.fieldErrors) {
    if (detail.field && detail.message && !(detail.field in fieldErrors)) {
      fieldErrors[detail.field] = detail.message;
    }
  }

  let message = error.message || fallbackMessage;
  if (error.errorCode === 'INVALID_CURRENT_PASSWORD') {
    message = 'Current password is incorrect.';
    if (!fieldErrors.currentPassword) {
      fieldErrors.currentPassword = 'Current password is incorrect.';
    }
  } else if (error.errorCode === 'PASSWORD_CONFIRMATION_MISMATCH') {
    message = 'New password and confirmation do not match.';
    if (!fieldErrors.confirmPassword) {
      fieldErrors.confirmPassword = 'Passwords do not match.';
    }
  } else if (error.errorCode === 'UNSUPPORTED_DISPLAY_CURRENCY') {
    message = 'Please select one of the supported display currencies.';
  } else if (error.kind === 'NETWORK_ERROR' || error.kind === 'TIMEOUT_ERROR') {
    message = 'Unable to reach the ExFlow server. Check your connection and try again.';
  }

  return {
    code: error.errorCode || null,
    message,
    fieldErrors,
    isRetryable: error.isRetryable || error.status === null || error.status >= 500,
  };
}
