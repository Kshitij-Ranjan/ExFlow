import type { DecimalString, DisplayCurrencyResolution } from '../services/apiTypes';

export type ThemeMode = 'light' | 'dark';

export type NavigationRoute =
  | 'dashboard'
  | 'transactions'
  | 'analytics'
  | 'receivables-payables'
  | 'settings';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'SGD' | 'AED';

export type TransactionType = 'INCOME' | 'EXPENSE';

export interface BusinessOwnerProfile {
  ownerName: string;
  email: string;
  businessName: string;
  businessType: string;
  location: string;
  baseCurrency: CurrencyCode;
}

export interface DashboardSummaryView {
  ownerName: string;
  businessName: string;
  businessType: string;
  baseCurrency: CurrencyCode;
  openingBalanceBase: DecimalString;
  openingBalanceAsOfDate: string; // YYYY-MM-DD
  calculatedBalanceBase: DecimalString;
  currentMonthExpensesBase: DecimalString;
  currentMonthLabel: string;
  displayResolution: DisplayCurrencyResolution;
  displayAmounts: {
    calculatedBalance: DecimalString;
    currentMonthExpenses: DecimalString;
  } | null;
}
