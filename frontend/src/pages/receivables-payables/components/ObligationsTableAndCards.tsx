import type { SourceObligationType } from '../../../services/apiTypes';
import type { PageSizeOption } from '../../../types/transactions';
import { formatMoney, formatShortDate } from '../../../utils/currency';
import { ObligationStatusBadge } from './ObligationStatusBadge';
import type { ObligationItemView, ObligationPageView } from '../types/obligations';

interface ObligationsTableAndCardsProps {
  obligationType: SourceObligationType;
  pageData: ObligationPageView | null;
  loading: boolean;
  error: string | null;
  hasActiveFilters: boolean;
  onInspect: (item: ObligationItemView) => void;
  onRecordPayment: (item: ObligationItemView) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
  onRetry: () => void;
  onClearFilters: () => void;
  onCreate: () => void;
}

export function ObligationsTableAndCards({
  obligationType,
  pageData,
  loading,
  error,
  hasActiveFilters,
  onInspect,
  onRecordPayment,
  onPageChange,
  onPageSizeChange,
  onRetry,
  onClearFilters,
  onCreate,
}: ObligationsTableAndCardsProps) {
  const isReceivable = obligationType === 'RECEIVABLE';
  const counterpartyLabel = isReceivable ? 'Customer' : 'Supplier';
  const settledLabel = isReceivable ? 'Received' : 'Paid';
  const items = pageData?.items ?? [];

  if (loading && !pageData) {
    return (
      <section className="glass-primary p-5 space-y-3" role="status" data-testid="obligations-loading">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="glass-secondary h-14 animate-pulse" />
        ))}
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        data-testid="obligations-error-state"
        className="glass-primary p-6 text-center space-y-3"
      >
        <p className="text-sm font-medium" style={{ color: 'var(--expense-fg)' }}>
          {error}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="glass-cta px-4 py-2 text-sm font-medium text-white cursor-pointer"
          style={{ backgroundColor: 'var(--brand-cta)' }}
        >
          Retry
        </button>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section
        data-testid="obligations-empty-state"
        className="glass-primary p-8 text-center space-y-3"
      >
        <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
          {hasActiveFilters
            ? `No matching ${isReceivable ? 'receivables' : 'payables'} found`
            : `No ${isReceivable ? 'receivables' : 'payables'} recorded yet`}
        </h3>
        <p className="text-xs sm:text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
          {hasActiveFilters
            ? 'Adjust or reset your search and filter criteria to view all obligations.'
            : isReceivable
              ? 'Record customer credit sales or invoices here to track amounts owed, due dates, and incoming settlements.'
              : 'Record supplier bills and trade credit here to track amounts owed, due dates, and outgoing settlements.'}
        </p>
        <div className="pt-1 flex justify-center gap-2">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="glass-control px-4 py-2 text-sm font-medium cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Clear Filters
            </button>
          ) : (
            <button
              type="button"
              data-testid="obligations-empty-create-btn"
              onClick={onCreate}
              className="glass-cta px-4 py-2 text-sm font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              {isReceivable ? 'Create Receivable' : 'Create Payable'}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {/* Desktop Table */}
      <div className="hidden md:block glass-primary overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className="border-b text-[11px] font-semibold uppercase tracking-[0.07em]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <th className="py-3.5 pl-5 pr-3">{counterpartyLabel}</th>
                <th className="py-3.5 px-3">Description</th>
                <th className="py-3.5 px-3">Dates</th>
                <th className="py-3.5 px-3 text-right">Amount</th>
                <th className="py-3.5 px-3 text-right">{settledLabel}</th>
                <th className="py-3.5 px-3 text-right">Outstanding</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const canPay =
                  (item.status === 'OPEN' || item.status === 'PARTIALLY_PAID') &&
                  item.outstandingAmount !== '0';
                return (
                  <tr
                    key={item.id}
                    data-testid={`obligation-row-${item.id}`}
                    className="border-b transition-colors hover:bg-[var(--bg-hover)]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="py-3.5 pl-5 pr-3 align-top">
                      <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {item.counterpartyName}
                      </p>
                      {item.referenceNumber && (
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          Ref: {item.referenceNumber}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-[240px]">
                      <p className="truncate" style={{ color: 'var(--text-primary)' }}>
                        {item.description}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {item.currency} · {item.paymentCount}{' '}
                        {item.paymentCount === 1 ? 'entry' : 'entries'}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 align-top whitespace-nowrap text-xs tabular-nums">
                      <p style={{ color: 'var(--text-secondary)' }}>
                        Issued {formatShortDate(item.issueDate)}
                      </p>
                      <p
                        className="mt-0.5 font-medium"
                        style={{
                          color: item.overdue ? 'var(--expense-fg)' : 'var(--text-primary)',
                        }}
                      >
                        Due {formatShortDate(item.dueDate)}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 align-top text-right tabular-nums whitespace-nowrap">
                      {formatMoney(item.originalAmount, item.currency)}
                    </td>
                    <td
                      className="py-3.5 px-3 align-top text-right tabular-nums whitespace-nowrap"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {formatMoney(item.settledAmount, item.currency)}
                    </td>
                    <td
                      className="py-3.5 px-3 align-top text-right tabular-nums whitespace-nowrap font-semibold"
                      style={{
                        color:
                          item.status === 'PAID'
                            ? 'var(--income-fg)'
                            : item.overdue
                              ? 'var(--expense-fg)'
                              : 'var(--text-primary)',
                      }}
                    >
                      {formatMoney(item.outstandingAmount, item.currency)}
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <ObligationStatusBadge status={item.status} overdue={item.overdue} />
                    </td>
                    <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        data-testid={`obligation-view-btn-${item.id}`}
                        onClick={() => onInspect(item)}
                        className="glass-control px-2.5 py-1 text-xs font-medium cursor-pointer"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        Details
                      </button>
                      {canPay && (
                        <button
                          type="button"
                          data-testid={`obligation-settle-btn-${item.id}`}
                          onClick={() => onRecordPayment(item)}
                          className="glass-cta px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--brand-cta)' }}
                        >
                          {isReceivable ? 'Receive' : 'Pay'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {items.map((item) => {
          const canPay = item.status === 'OPEN' || item.status === 'PARTIALLY_PAID';
          return (
            <article
              key={item.id}
              data-testid={`obligation-card-${item.id}`}
              className="glass-primary p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                    {item.counterpartyName}
                  </p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                    {item.description}
                  </p>
                </div>
                <ObligationStatusBadge status={item.status} overdue={item.overdue} />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Original
                  </span>
                  <span className="font-medium">{formatMoney(item.originalAmount, item.currency)}</span>
                </div>
                <div>
                  <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {settledLabel}
                  </span>
                  <span className="font-medium">{formatMoney(item.settledAmount, item.currency)}</span>
                </div>
                <div>
                  <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Outstanding
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--brand-primary)' }}>
                    {formatMoney(item.outstandingAmount, item.currency)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                <span style={{ color: item.overdue ? 'var(--expense-fg)' : 'var(--text-muted)' }}>
                  Due {formatShortDate(item.dueDate)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onInspect(item)}
                    className="glass-control px-2.5 py-1 text-xs font-medium cursor-pointer"
                  >
                    Details
                  </button>
                  {canPay && (
                    <button
                      type="button"
                      onClick={() => onRecordPayment(item)}
                      className="glass-cta px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--brand-cta)' }}
                    >
                      {isReceivable ? 'Receive' : 'Pay'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Pagination Footer */}
      {pageData && (
        <div className="glass-secondary px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
            <span>
              Showing page {pageData.page} of {Math.max(1, pageData.totalPages)} (
              {pageData.totalFilteredCount} matching)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <span>Rows</span>
              <select
                value={pageData.size}
                onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSizeOption)}
                className="rounded-lg border px-2 py-1 text-xs"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </label>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pageData.page <= 1}
                onClick={() => onPageChange(pageData.page - 1)}
                className="glass-control px-2.5 py-1 text-xs font-medium disabled:opacity-45 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pageData.page >= pageData.totalPages}
                onClick={() => onPageChange(pageData.page + 1)}
                className="glass-control px-2.5 py-1 text-xs font-medium disabled:opacity-45 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
