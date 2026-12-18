import { useEffect } from 'react';
import type { CurrencyCode } from '../../../types/dashboard';
import type { LedgerTransaction, PaymentObligationLink } from '../../../types/transactions';
import {
  formatMoney,
  formatShortDate,
  formatTimestamp,
  resolveDisplayAmount,
} from '../../../utils/currency';
import {
  CloseIcon,
  EditIcon,
  InfoIcon,
  LinkIcon,
  TrashIcon,
} from '../../../components/Icons';

interface TransactionDetailDrawerProps {
  transaction: LedgerTransaction | null;
  displayCurrency: CurrencyCode;
  loadingDetail?: boolean;
  detailError?: string | null;
  onRetryDetail?: () => void;
  onClose: () => void;
  onEdit: (tx: LedgerTransaction) => void;
  onDelete: (tx: LedgerTransaction) => void;
  onNavigateToObligation?: (link: PaymentObligationLink) => void;
}

export function TransactionDetailDrawer({
  transaction,
  displayCurrency,
  loadingDetail = false,
  detailError = null,
  onRetryDetail,
  onClose,
  onEdit,
  onDelete,
  onNavigateToObligation,
}: TransactionDetailDrawerProps) {
  useEffect(() => {
    if (!transaction) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [transaction, onClose]);

  if (!transaction) {
    return null;
  }

  const isIncome = transaction.type === 'INCOME';
  const isForeign = transaction.originalCurrency !== transaction.baseCurrency;
  const isReadOnly = transaction.isPaymentLinked || transaction.originType !== 'DIRECT';

  const resolution = transaction.displayResolution;
  const displayStatus: 'matched' | 'converted' | 'unavailable' = resolution
    ? resolution.status === 'CONVERTED' && transaction.displayAmount
      ? 'converted'
      : resolution.status === 'MATCHED' && resolution.effectiveCurrency === displayCurrency
        ? 'matched'
        : displayCurrency === transaction.baseCurrency
          ? 'matched'
          : 'unavailable'
    : resolveDisplayAmount(transaction.amountBase, transaction.baseCurrency, displayCurrency).status;

  const displayAmountValue =
    displayStatus === 'converted' && transaction.displayAmount
      ? transaction.displayAmount
      : transaction.amountBase;

  const displayEffectiveCurrency =
    displayStatus === 'converted' ? displayCurrency : transaction.baseCurrency;

  const unavailableReason =
    resolution?.unavailabilityReason ??
    `Display conversion from ${transaction.baseCurrency} to ${displayCurrency} is unavailable in V1. Showing stored ${transaction.baseCurrency} value.`;

  const originLabel =
    transaction.originType === 'RECEIVABLE_PAYMENT'
      ? 'Receivable Payment'
      : transaction.originType === 'PAYABLE_PAYMENT'
        ? 'Payable Payment'
        : transaction.originType === 'RECEIVABLE_REVERSAL'
          ? 'Receivable Reversal'
          : transaction.originType === 'PAYABLE_REVERSAL'
            ? 'Payable Reversal'
            : 'Direct Ledger Entry';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction details"
      data-testid="tx-detail-drawer"
    >
      <div className="fixed inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />

      <div className="glass-overlay relative z-10 flex h-full w-full max-w-md flex-col sm:rounded-l-[24px]">
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              Transaction Details
            </h2>
            <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              Ledger entry · #{transaction.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto exflow-scroll p-5 space-y-5">
          {loadingDetail && (
            <div
              data-testid="detail-loading-indicator"
              className="rounded-[10px] border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-input)',
                color: 'var(--text-secondary)',
              }}
            >
              Refreshing full transaction record...
            </div>
          )}

          {detailError && (
            <div
              role="alert"
              data-testid="detail-error-banner"
              className="flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--expense-fg)',
                backgroundColor: 'var(--expense-bg)',
                color: 'var(--expense-fg)',
              }}
            >
              <span>{detailError}</span>
              {onRetryDetail && (
                <button
                  type="button"
                  onClick={onRetryDetail}
                  className="underline font-medium shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Top Description & Type */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: isIncome ? 'var(--income-bg)' : 'var(--expense-bg)',
                  color: isIncome ? 'var(--income-fg)' : 'var(--expense-fg)',
                }}
              >
                {isIncome ? 'Income' : 'Expense'}
              </span>
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {transaction.categoryName}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--border-strong)' }}>·</span>
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {formatShortDate(transaction.date)}
              </span>
            </div>

            <h3
              className="text-lg font-semibold leading-snug"
              style={{ color: 'var(--text-primary)' }}
            >
              {transaction.description}
            </h3>

            <div className="pt-0.5">
              {transaction.historicalBeforeOpeningBalance || !transaction.countsTowardBalance ? (
                <span
                  data-testid="detail-cutoff-badge"
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-input)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <InfoIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Historical Pre-Opening Entry · Excluded from Current Balance</span>
                </span>
              ) : (
                <span
                  data-testid="detail-cutoff-badge"
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: 'var(--income-bg)',
                    color: 'var(--income-fg)',
                  }}
                >
                  Counts Toward Current Balance
                </span>
              )}
            </div>
          </div>

          {/* 3-Layer Currency Breakdown */}
          <section
            aria-label="Monetary values and conversion details"
            className="glass-secondary p-4 space-y-3"
          >
            <h4
              className="text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Monetary & Currency Record
            </h4>

            <div className="space-y-3 text-xs">
              {/* 1. Original Amount & Currency */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                    1. Original Transaction Amount
                  </p>
                  {isForeign ? (
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Rate: 1 {transaction.originalCurrency} = {transaction.exchangeRateToBase}{' '}
                      {transaction.baseCurrency} ·{' '}
                      {transaction.exchangeRateSource === 'MANUAL' ? 'Manual FX rate' : transaction.exchangeRateSource}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Entered in business base currency ({transaction.exchangeRateSource})
                    </p>
                  )}
                </div>
                <span
                  data-testid="detail-original-amount"
                  className="text-sm font-semibold tabular-nums whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {formatMoney(transaction.originalAmount, transaction.originalCurrency)}
                </span>
              </div>

              {/* 2. Stored Base Currency Amount */}
              <div
                className="flex items-start justify-between gap-3 pt-2.5 border-t"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                    2. Stored Base Currency ({transaction.baseCurrency})
                  </p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Authoritative historical ledger value
                  </p>
                </div>
                <span
                  data-testid="detail-base-amount"
                  className="text-sm font-semibold tabular-nums whitespace-nowrap"
                  style={{ color: isIncome ? 'var(--income-fg)' : 'var(--expense-fg)' }}
                >
                  {isIncome ? '+' : '-'}
                  {formatMoney(transaction.amountBase, transaction.baseCurrency)}
                </span>
              </div>

              {/* 3. Global Display Currency Status (Option 3) */}
              <div
                className="pt-2.5 border-t space-y-1.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                    3. Display Currency ({displayCurrency})
                  </p>
                  <span
                    data-testid="detail-display-amount"
                    className="text-sm font-semibold tabular-nums whitespace-nowrap"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {formatMoney(displayAmountValue, displayEffectiveCurrency)}
                  </span>
                </div>

                {displayStatus === 'matched' && (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Display currency matches your business base currency ({transaction.baseCurrency}).
                  </p>
                )}

                {displayStatus === 'converted' && resolution?.source && (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Presentation conversion via {resolution.source}
                    {resolution.timestamp ? ` (${formatTimestamp(resolution.timestamp)})` : ''}. Stored values remain unchanged.
                  </p>
                )}

                {displayStatus === 'unavailable' && (
                  <div
                    data-testid="detail-display-unavailable-notice"
                    className="flex items-start gap-1.5 rounded-[10px] border p-2 text-[11px] leading-relaxed"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-input)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <InfoIcon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{unavailableReason}</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Payment-Linked Protection Banner */}
          {isReadOnly && (
            <section
              aria-label="Payment-linked protection notice"
              data-testid="detail-payment-linked-notice"
              className="glass-secondary p-4 space-y-2 border"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--brand-primary)' }}>
                <LinkIcon className="h-4 w-4 shrink-0" />
                <span>Payment-Linked Record · {originLabel}</span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                This transaction was settled from a linked payment obligation and is read-only in the general ledger so outstanding balances stay accurate.
              </p>

              {transaction.linkedObligation &&
                (transaction.linkedObligation.obligationId || transaction.linkedObligation.paymentId) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <p className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {transaction.linkedObligation.obligationType === 'RECEIVABLE'
                        ? 'Receivable'
                        : transaction.linkedObligation.obligationType === 'PAYABLE'
                          ? 'Payable'
                          : 'Obligation'}
                      {transaction.linkedObligation.obligationId
                        ? ` #${transaction.linkedObligation.obligationId}`
                        : ''}
                      {transaction.linkedObligation.paymentId
                        ? ` · Payment #${transaction.linkedObligation.paymentId}`
                        : ''}
                    </p>

                    {onNavigateToObligation && (
                      <button
                        type="button"
                        data-testid="detail-view-parent-obligation-btn"
                        onClick={() => {
                          if (transaction.linkedObligation) {
                            onClose();
                            onNavigateToObligation(transaction.linkedObligation);
                          }
                        }}
                        className="glass-control px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                        style={{ color: 'var(--brand-primary)' }}
                      >
                        View Obligation →
                      </button>
                    )}
                  </div>
                )}
            </section>
          )}

          {/* Audit Metadata */}
          <section aria-label="Audit trail" className="px-1 space-y-2">
            <h4
              className="text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Audit Metadata
            </h4>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt style={{ color: 'var(--text-muted)' }}>Created</dt>
                <dd className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {formatTimestamp(transaction.createdAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt style={{ color: 'var(--text-muted)' }}>Last Updated</dt>
                <dd className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {formatTimestamp(transaction.updatedAt)}
                </dd>
              </div>
              {transaction.exchangeRateCapturedAt && (
                <div className="flex justify-between gap-3">
                  <dt style={{ color: 'var(--text-muted)' }}>Rate Captured</dt>
                  <dd className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {formatTimestamp(transaction.exchangeRateCapturedAt)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt style={{ color: 'var(--text-muted)' }}>Origin</dt>
                <dd style={{ color: 'var(--text-secondary)' }}>{originLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt style={{ color: 'var(--text-muted)' }}>Balance Impact</dt>
                <dd style={{ color: 'var(--text-secondary)' }}>
                  {transaction.countsTowardBalance
                    ? 'Included in current balance'
                    : 'Excluded (on/before opening balance)'}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Footer Actions */}
        <div
          className="flex items-center justify-end gap-2.5 border-t px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => onEdit(transaction)}
            disabled={isReadOnly}
            data-testid="detail-edit-btn"
            className="glass-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ color: 'var(--text-primary)' }}
          >
            <EditIcon className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(transaction)}
            disabled={isReadOnly}
            data-testid="detail-delete-btn"
            className="glass-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ color: 'var(--expense-fg)' }}
          >
            <TrashIcon className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </div>
  );
}
