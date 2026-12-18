import { useEffect, useState } from 'react';
import { CloseIcon, EditIcon, InfoIcon, LinkIcon } from '../../../components/Icons';
import type { ReverseObligationPaymentRequest } from '../../../services/apiTypes';
import type { CategoryRecord } from '../../../types/transactions';
import { formatMoney, formatShortDate, formatTimestamp, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import { computeDecimalVisualRatio } from '../../analytics/adapters/analyticsAdapter';
import { mapObligationApiError } from '../adapters/obligationsAdapter';
import type { ObligationDetailView, ObligationPaymentView } from '../types/obligations';
import { ObligationStatusBadge } from './ObligationStatusBadge';

interface ObligationDetailDrawerProps {
  detail: ObligationDetailView | null;
  loading: boolean;
  error: string | null;
  categories: CategoryRecord[];
  onClose: () => void;
  onEdit: (detail: ObligationDetailView) => void;
  onOpenRecordPayment: (detail: ObligationDetailView) => void;
  onReversePayment: (
    obligationId: string,
    paymentId: string,
    payload: ReverseObligationPaymentRequest
  ) => Promise<void>;
  onCancelObligation: (obligationId: string, reason?: string) => Promise<void>;
  onNavigateToTransactions?: () => void;
}

function todayLocalIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ObligationDetailDrawer({
  detail,
  loading,
  error,
  categories,
  onClose,
  onEdit,
  onOpenRecordPayment,
  onReversePayment,
  onCancelObligation,
  onNavigateToTransactions,
}: ObligationDetailDrawerProps) {
  const [reverseTarget, setReverseTarget] = useState<ObligationPaymentView | null>(null);
  const [reversalDate, setReversalDate] = useState(todayLocalIso());
  const [reversalReason, setReversalReason] = useState('');
  const [reversalCategoryId, setReversalCategoryId] = useState('');
  const [reversalSubmitting, setReversalSubmitting] = useState(false);
  const [reversalError, setReversalError] = useState<string | null>(null);

  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    setReverseTarget(null);
    setReversalError(null);
    setCancelConfirmOpen(false);
    setCancelReason('');
    setCancelError(null);
  }, [detail?.id]);

  if (!detail && !loading && !error) return null;

  const isReceivable = detail?.obligationType === 'RECEIVABLE';
  const expectedReversalTxType = isReceivable ? 'EXPENSE' : 'INCOME';
  const reversalCategories = categories.filter((c) => c.type === expectedReversalTxType);

  const progressPct = detail
    ? Math.round(
        computeDecimalVisualRatio(
          detail.settledAmount,
          detail.originalAmount,
          getCurrencyMinorUnitDigits(detail.currency)
        ) * 100
      )
    : 0;

  const handleOpenReverse = (payment: ObligationPaymentView) => {
    setReverseTarget(payment);
    setReversalDate(todayLocalIso());
    setReversalReason('');
    setReversalCategoryId('');
    setReversalError(null);
  };

  const handleConfirmReverse = async () => {
    if (!detail || !reverseTarget) return;
    const trimmed = reversalReason.trim();
    if (!trimmed) {
      setReversalError('A non-empty reversal reason is required.');
      return;
    }
    if (!reversalDate || reversalDate < reverseTarget.paymentDate) {
      setReversalError(`Reversal date must be on or after ${reverseTarget.paymentDate}.`);
      return;
    }
    setReversalSubmitting(true);
    setReversalError(null);
    try {
      await onReversePayment(detail.id, reverseTarget.id, {
        reversalDate,
        reversalReason: trimmed,
        categoryId: reversalCategoryId ? Number(reversalCategoryId) : null,
      });
      setReverseTarget(null);
    } catch (err) {
      setReversalError(mapObligationApiError(err, 'Unable to reverse settlement.').message);
    } finally {
      setReversalSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!detail) return;
    setCancelSubmitting(true);
    setCancelError(null);
    try {
      await onCancelObligation(detail.id, cancelReason.trim() || undefined);
      setCancelConfirmOpen(false);
    } catch (err) {
      setCancelError(mapObligationApiError(err, 'Unable to cancel obligation.').message);
    } finally {
      setCancelSubmitting(false);
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Obligation details"
      data-testid="obligation-detail-drawer"
    >
      <div className="fixed inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div className="glass-overlay relative z-10 flex h-full w-full max-w-xl flex-col sm:rounded-l-[24px]">
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              {detail ? (isReceivable ? 'Receivable Details' : 'Payable Details') : 'Obligation Details'}
            </h2>
            {detail && (
              <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                #{detail.id}
                {detail.referenceNumber ? ` · Ref ${detail.referenceNumber}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail drawer"
            className="rounded-lg p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {loading && !detail && <div className="glass-secondary h-36 animate-pulse" />}
          {error && (
            <div role="alert" className="glass-secondary p-4 text-xs" style={{ color: 'var(--expense-fg)' }}>
              {error}
            </div>
          )}

          {detail && (
            <>
              {/* Header Identity + Progress */}
              <section className="glass-secondary p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.06em]" style={{ color: 'var(--text-muted)' }}>
                      {isReceivable ? 'Customer' : 'Supplier'}
                    </p>
                    <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {detail.counterpartyName}
                    </h3>
                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                      {detail.description}
                    </p>
                  </div>
                  <ObligationStatusBadge status={detail.status} overdue={detail.overdue} />
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t text-xs tabular-nums" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Original</span>
                    <strong className="text-sm">{formatMoney(detail.originalAmount, detail.currency)}</strong>
                  </div>
                  <div>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>
                      {isReceivable ? 'Received' : 'Paid'}
                    </span>
                    <strong className="text-sm" style={{ color: 'var(--income-fg)' }}>
                      {formatMoney(detail.settledAmount, detail.currency)}
                    </strong>
                  </div>
                  <div>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Outstanding</span>
                    <strong
                      data-testid="detail-outstanding-amount"
                      className="text-sm"
                      style={{ color: detail.overdue ? 'var(--expense-fg)' : 'var(--brand-primary)' }}
                    >
                      {formatMoney(detail.outstandingAmount, detail.currency)}
                    </strong>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: detail.status === 'PAID' ? 'var(--income-fg)' : 'var(--brand-primary)',
                    }}
                  />
                </div>

                <div className="flex flex-wrap gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span>Issued: {formatShortDate(detail.issueDate)}</span>
                  <span style={{ color: detail.overdue ? 'var(--expense-fg)' : undefined }}>
                    Due: {formatShortDate(detail.dueDate)}
                  </span>
                </div>

                {detail.notes && (
                  <p className="text-xs italic pt-1" style={{ color: 'var(--text-secondary)' }}>
                    Notes: {detail.notes}
                  </p>
                )}

                {detail.status === 'CANCELLED' && detail.cancelledAt && (
                  <div className="rounded-lg border p-2.5 text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    Cancelled on {formatTimestamp(detail.cancelledAt)}
                    {detail.cancellationReason ? ` — "${detail.cancellationReason}"` : ''}
                  </div>
                )}

                {/* Action Controls */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {detail.canRecordPayment && (
                    <button
                      type="button"
                      data-testid="detail-record-payment-btn"
                      onClick={() => onOpenRecordPayment(detail)}
                      className="glass-cta px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--brand-cta)' }}
                    >
                      {isReceivable ? 'Record Receipt' : 'Record Payment'}
                    </button>
                  )}
                  {detail.canEdit && (
                    <button
                      type="button"
                      data-testid="detail-edit-obligation-btn"
                      onClick={() => onEdit(detail)}
                      className="glass-control inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium cursor-pointer"
                    >
                      <EditIcon className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  )}
                  {detail.canCancel && (
                    <button
                      type="button"
                      data-testid="detail-cancel-obligation-btn"
                      onClick={() => setCancelConfirmOpen((prev) => !prev)}
                      className="glass-control px-3 py-2 text-xs font-medium cursor-pointer"
                      style={{ color: 'var(--expense-fg)' }}
                    >
                      Cancel Obligation
                    </button>
                  )}
                </div>

                {cancelConfirmOpen && (
                  <div className="rounded-xl border p-3 space-y-2" style={{ borderColor: 'var(--expense-fg)' }}>
                    <p className="text-xs font-medium" style={{ color: 'var(--expense-fg)' }}>
                      Confirm permanent cancellation? Cancelled obligations remain in historical records and cannot be edited or settled.
                    </p>
                    <input
                      type="text"
                      data-testid="cancel-reason-input"
                      placeholder="Cancellation reason (optional)"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={inputStyle}
                    />
                    {cancelError && <p className="text-xs" style={{ color: 'var(--expense-fg)' }}>{cancelError}</p>}
                    <div className="flex gap-2 justify-end">
                      <button type="button" onClick={() => setCancelConfirmOpen(false)} className="glass-control px-2.5 py-1 text-xs cursor-pointer">
                        Keep Open
                      </button>
                      <button
                        type="button"
                        disabled={cancelSubmitting}
                        data-testid="confirm-cancel-obligation-btn"
                        onClick={() => void handleConfirmCancel()}
                        className="rounded-lg px-3 py-1 text-xs font-medium text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--expense-fg)' }}
                      >
                        {cancelSubmitting ? 'Cancelling...' : 'Confirm Cancel'}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Inline Reversal Drawer Panel */}
              {reverseTarget && (
                <section
                  data-testid="reverse-payment-panel"
                  className="glass-secondary p-4 border space-y-3"
                  style={{ borderColor: 'var(--expense-fg)' }}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-sm font-semibold" style={{ color: 'var(--expense-fg)' }}>
                        Reverse Settlement #{reverseTarget.id}
                      </h4>
                      <p className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        Amount: {formatMoney(reverseTarget.paymentAmount, reverseTarget.paymentCurrency)} (
                        Base: {formatMoney(reverseTarget.amountBase, reverseTarget.baseCurrency)})
                      </p>
                    </div>
                    <button type="button" onClick={() => setReverseTarget(null)} className="text-xs underline cursor-pointer">
                      Close
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    Reversing creates a permanent immutable REVERSAL entry plus an opposite{' '}
                    <strong>{expectedReversalTxType}</strong> ledger transaction using the exact
                    historical FX rate, restoring the obligation&apos;s outstanding balance.
                  </p>

                  {reversalError && (
                    <p role="alert" className="text-xs font-medium" style={{ color: 'var(--expense-fg)' }}>
                      {reversalError}
                    </p>
                  )}

                  <div className="space-y-2.5">
                    <div>
                      <label htmlFor="rev-reason" className="block text-xs font-medium mb-1">
                        Reversal Reason *
                      </label>
                      <input
                        id="rev-reason"
                        data-testid="reverse-reason-input"
                        type="text"
                        maxLength={200}
                        placeholder="e.g. Returned bank transfer or entry error"
                        value={reversalReason}
                        onChange={(e) => setReversalReason(e.target.value)}
                        className="w-full rounded-[10px] border px-3 py-1.5 text-xs"
                        style={inputStyle}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="rev-date" className="block text-xs font-medium mb-1">
                          Reversal Date *
                        </label>
                        <input
                          id="rev-date"
                          data-testid="reverse-date-input"
                          type="date"
                          value={reversalDate}
                          min={reverseTarget.paymentDate}
                          max={todayLocalIso()}
                          onChange={(e) => setReversalDate(e.target.value)}
                          className="w-full rounded-[10px] border px-3 py-1.5 text-xs"
                          style={inputStyle}
                        />
                      </div>

                      <div>
                        <label htmlFor="rev-cat" className="block text-xs font-medium mb-1">
                          Ledger Category ({expectedReversalTxType})
                        </label>
                        <select
                          id="rev-cat"
                          value={reversalCategoryId}
                          onChange={(e) => setReversalCategoryId(e.target.value)}
                          className="w-full rounded-[10px] border px-2.5 py-1.5 text-xs"
                          style={inputStyle}
                        >
                          <option value="">
                            Default ({isReceivable ? 'Operating Expenses' : 'Other Income'})
                          </option>
                          {reversalCategories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={reversalSubmitting}
                        data-testid="confirm-reverse-payment-btn"
                        onClick={() => void handleConfirmReverse()}
                        className="rounded-xl px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--expense-fg)' }}
                      >
                        {reversalSubmitting ? 'Reversing...' : 'Confirm Reversal'}
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* Immutable Payment & Reversal History */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                    Payment & Reversal History ({detail.payments.length})
                  </h4>
                  {onNavigateToTransactions && detail.payments.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateToTransactions();
                      }}
                      className="text-xs font-medium underline cursor-pointer"
                      style={{ color: 'var(--brand-primary)' }}
                    >
                      Open General Ledger →
                    </button>
                  )}
                </div>

                {detail.payments.length === 0 ? (
                  <div className="glass-secondary p-4 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                    No settlement payments recorded yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {detail.payments.map((p) => {
                      const isRevEntry = p.entryType === 'REVERSAL';
                      return (
                        <article
                          key={p.id}
                          data-testid={`payment-history-item-${p.id}`}
                          className="glass-secondary p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                  style={{
                                    backgroundColor: isRevEntry ? 'var(--expense-bg)' : 'var(--income-bg)',
                                    color: isRevEntry ? 'var(--expense-fg)' : 'var(--income-fg)',
                                  }}
                                >
                                  {isRevEntry ? 'REVERSAL' : 'SETTLEMENT'}
                                </span>
                                <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                                  {formatShortDate(p.paymentDate)}
                                </span>
                                {p.reversed && (
                                  <span
                                    data-testid={`payment-reversed-badge-${p.id}`}
                                    className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-muted)' }}
                                  >
                                    Reversed
                                  </span>
                                )}
                              </div>
                              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Category: {p.categoryName} ({p.transactionType})
                                {p.reference ? ` · Ref: ${p.reference}` : ''}
                              </p>
                            </div>

                            <div className="text-right tabular-nums">
                              <p
                                className="text-sm font-semibold"
                                style={{
                                  color: p.reversed
                                    ? 'var(--text-muted)'
                                    : isRevEntry
                                      ? 'var(--expense-fg)'
                                      : 'var(--text-primary)',
                                  textDecoration: p.reversed ? 'line-through' : undefined,
                                }}
                              >
                                {isRevEntry ? '-' : ''}
                                {formatMoney(p.paymentAmount, p.paymentCurrency)}
                              </p>
                              {p.paymentCurrency !== p.baseCurrency && (
                                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                  Base: {formatMoney(p.amountBase, p.baseCurrency)} @ {p.exchangeRateToBase}
                                </p>
                              )}
                            </div>
                          </div>

                          {p.historicalBeforeOpeningBalance && (
                            <p className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                              <InfoIcon className="h-3.5 w-3.5 shrink-0" />
                              Historical pre-opening settlement · excluded from Current Balance
                            </p>
                          )}

                          {p.reversed && p.reversalReason && (
                            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              Reversal reason: &ldquo;{p.reversalReason}&rdquo;
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                            <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                              <LinkIcon className="h-3 w-3" />
                              {p.linkedTransactionId
                                ? `Ledger Transaction #${p.linkedTransactionId}`
                                : 'Linked Transaction'}
                              {p.reversedPaymentId ? ` · Offsets #${p.reversedPaymentId}` : ''}
                            </span>

                            {p.entryType === 'SETTLEMENT' && !p.reversed && detail.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                data-testid={`reverse-payment-btn-${p.id}`}
                                onClick={() => handleOpenReverse(p)}
                                className="font-medium underline cursor-pointer"
                                style={{ color: 'var(--expense-fg)' }}
                              >
                                Reverse Payment
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
