import { InfoIcon } from '../../../components/Icons';
import type { CurrencyCode } from '../../../types/dashboard';
import { formatMoney } from '../../../utils/currency';
import type { ObligationSummaryView } from '../types/obligations';

interface ObligationsSummaryStripProps {
  summary: ObligationSummaryView | null;
  displayCurrency: CurrencyCode;
  loading: boolean;
}

export function ObligationsSummaryStrip({
  summary,
  displayCurrency,
  loading,
}: ObligationsSummaryStripProps) {
  if (loading && !summary) {
    return (
      <section aria-label="Obligations summary" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <div key={idx} className="glass-secondary h-[106px] animate-pulse p-4" />
        ))}
      </section>
    );
  }

  if (!summary) return null;

  const isReceivable = summary.obligationType === 'RECEIVABLE';
  const foreignBuckets = summary.currencyBreakdowns.filter((b) => b.currency !== summary.baseCurrency);
  const conversionUnavailable =
    summary.displayResolution.status === 'UNAVAILABLE' ||
    (displayCurrency !== summary.baseCurrency &&
      summary.displayResolution.effectiveCurrency !== displayCurrency);

  const cards = [
    {
      key: 'total',
      label: isReceivable ? 'Total Receivables' : 'Total Payables',
      value: formatMoney(summary.totalOriginalBase, summary.baseCurrency),
      color: 'var(--text-primary)',
    },
    {
      key: 'settled',
      label: isReceivable ? 'Total Received' : 'Total Paid',
      value: formatMoney(summary.totalSettledBase, summary.baseCurrency),
      color: isReceivable ? 'var(--income-fg)' : 'var(--text-primary)',
    },
    {
      key: 'outstanding',
      label: 'Total Outstanding',
      value: formatMoney(summary.totalOutstandingBase, summary.baseCurrency),
      color: isReceivable ? 'var(--brand-primary)' : 'var(--expense-fg)',
    },
    {
      key: 'overdue',
      label: isReceivable ? 'Overdue Receivables' : 'Overdue Payables',
      value: formatMoney(summary.overdueOutstandingBase, summary.baseCurrency),
      color: summary.overdueCount > 0 ? 'var(--expense-fg)' : 'var(--text-secondary)',
      note: `${summary.overdueCount} overdue`,
    },
    {
      key: 'open-count',
      label: isReceivable ? 'Open Receivables' : 'Open Payables',
      value: String(summary.openCount),
      color: 'var(--text-primary)',
      note: `${summary.totalCount} total tracked`,
    },
  ];

  return (
    <section aria-label="Obligations financial summary" className="space-y-3">
      {(conversionUnavailable || foreignBuckets.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          {foreignBuckets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <span className="font-medium">Foreign-currency outstanding:</span>
              {foreignBuckets.map((b) => (
                <span
                  key={b.currency}
                  data-testid={`foreign-summary-${b.currency}`}
                  className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums"
                  style={{
                    backgroundColor: 'var(--glass-secondary-bg)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {b.currency}: {formatMoney(b.totalOutstanding, b.currency)} open ({b.openCount})
                </span>
              ))}
            </div>
          )}

          {conversionUnavailable && (
            <span
              data-testid="obligations-currency-unavailable"
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--glass-secondary-bg)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-secondary)',
              }}
            >
              <InfoIcon className="h-3.5 w-3.5 shrink-0" />
              <span>
                {displayCurrency} display conversion unavailable · showing {summary.baseCurrency}
              </span>
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <article
            key={card.key}
            data-testid={`obligations-summary-${card.key}`}
            className="glass-secondary px-4 py-4 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold uppercase tracking-[0.07em]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {card.label}
              </span>
              {card.key !== 'open-count' && (
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {summary.baseCurrency}
                </span>
              )}
            </div>

            <p
              data-testid={`obligations-summary-value-${card.key}`}
              className="text-xl font-semibold tracking-tight tabular-nums leading-tight"
              style={{ color: card.color }}
            >
              {card.value}
            </p>

            {card.note && (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {card.note}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
