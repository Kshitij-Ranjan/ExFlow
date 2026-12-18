import type { DecimalString, DisplayCurrencyResolution } from '../../../services/apiTypes';
import type { CurrencyCode } from '../../../types/dashboard';
import { EyeIcon, EyeOffIcon } from '../../../components/Icons';
import { formatMoney, formatTimestamp } from '../../../utils/currency';

interface WelcomeFinancialSummaryProps {
  calculatedBalanceBase: DecimalString;
  currentMonthExpensesBase: DecimalString;
  currentMonthLabel: string;
  baseCurrency: CurrencyCode;
  displayCurrency: CurrencyCode;
  displayResolution: DisplayCurrencyResolution;
  displayAmounts: {
    calculatedBalance: DecimalString;
    currentMonthExpenses: DecimalString;
  } | null;
  balanceVisible: boolean;
  onToggleBalanceVisibility: () => void;
}

export function WelcomeFinancialSummary({
  calculatedBalanceBase,
  currentMonthExpensesBase,
  currentMonthLabel,
  baseCurrency,
  displayCurrency,
  displayResolution,
  displayAmounts,
  balanceVisible,
  onToggleBalanceVisibility,
}: WelcomeFinancialSummaryProps) {
  const convertedWithProvider =
    displayResolution.status === 'CONVERTED' &&
    displayResolution.conversionApplied &&
    displayAmounts !== null;

  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? displayResolution.effectiveCurrency
    : baseCurrency;

  const conversionUnavailable =
    displayResolution.status === 'UNAVAILABLE' ||
    (!convertedWithProvider && displayCurrency !== baseCurrency);

  const displayedBalanceAmount = convertedWithProvider && displayAmounts
    ? displayAmounts.calculatedBalance
    : calculatedBalanceBase;

  const displayedExpensesAmount = convertedWithProvider && displayAmounts
    ? displayAmounts.currentMonthExpenses
    : currentMonthExpensesBase;

  return (
    <section
      aria-label="Primary financial summary"
      className="flex flex-col space-y-8 sm:space-y-9"
    >
      {/* 1. Primary Financial Element: Current Balance (~60% opaque liquid glass, 24px radius) */}
      <article className="glass-primary glass-interactive relative p-7 sm:p-10">
        <div
          aria-hidden="true"
          className="absolute left-0 top-8 bottom-8 w-[3px] rounded-r"
          style={{ backgroundColor: 'var(--accent-positive)' }}
        />

        <div className="flex items-center justify-between gap-4">
          <h2
            className="text-xs font-semibold uppercase tracking-[0.09em]"
            style={{ color: 'var(--text-secondary)' }}
          >
            Current Balance
          </h2>

          <button
            type="button"
            onClick={onToggleBalanceVisibility}
            data-testid="dashboard-balance-toggle-btn"
            aria-label={balanceVisible ? 'Hide current balance' : 'Show current balance'}
            aria-pressed={!balanceVisible}
            title={balanceVisible ? 'Hide balance' : 'Show balance'}
            className="glass-control p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            {balanceVisible ? <EyeIcon className="h-4 w-4" /> : <EyeOffIcon className="h-4 w-4" />}
          </button>
        </div>

        <p
          data-testid="dashboard-balance-value"
          className="mt-7 text-4xl sm:text-[46px] font-semibold tracking-tight tabular-nums leading-none"
          style={{ color: 'var(--text-primary)' }}
        >
          {balanceVisible
            ? formatMoney(displayedBalanceAmount, effectiveCurrency)
            : '••••••••'}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>Opening Balance + Income − Expenses</span>
          <span aria-hidden="true" style={{ color: 'var(--accent-positive)' }}>•</span>
          <span style={{ color: 'var(--income-fg)' }}>Calculated position</span>
          {convertedWithProvider && balanceVisible && displayResolution.source && (
            <>
              <span aria-hidden="true" style={{ color: 'var(--border-strong)' }}>•</span>
              <span style={{ color: 'var(--text-secondary)' }}>
                Converted via {displayResolution.source}
                {displayResolution.timestamp
                  ? ` (${formatTimestamp(displayResolution.timestamp)})`
                  : ''}
              </span>
            </>
          )}
          {conversionUnavailable && (
            <>
              <span aria-hidden="true" style={{ color: 'var(--border-strong)' }}>•</span>
              <span data-testid="dashboard-currency-unavailable" style={{ color: 'var(--text-secondary)' }}>
                {displayCurrency} display conversion unavailable · showing {baseCurrency}
              </span>
            </>
          )}
        </div>
      </article>

      {/* 2. Secondary Financial Element: Total Expenses (~45-50% opaque liquid glass, 20px radius) */}
      <article className="glass-secondary glass-interactive px-6 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            className="text-xs font-semibold uppercase tracking-[0.09em]"
            style={{ color: 'var(--text-secondary)' }}
          >
            Total Expenses
          </h2>

          <span
            className="rounded-[10px] px-2.5 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--accent-positive-soft)',
              color: 'var(--income-fg)',
            }}
          >
            {currentMonthLabel}
          </span>
        </div>

        <p
          data-testid="dashboard-expenses-value"
          className="mt-4 text-2xl sm:text-[30px] font-semibold tracking-tight tabular-nums leading-none"
          style={{ color: 'var(--text-primary)' }}
        >
          {formatMoney(displayedExpensesAmount, effectiveCurrency)}
        </p>

        <p className="mt-3.5 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Recorded business expenses for the current month
          {conversionUnavailable
            ? ` · ${displayCurrency} display conversion unavailable (showing ${baseCurrency})`
            : ''}
        </p>
      </article>
    </section>
  );
}
