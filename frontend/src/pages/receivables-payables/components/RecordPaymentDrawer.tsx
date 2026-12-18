import { useEffect, useState, type FormEvent } from 'react';
import { CloseIcon, InfoIcon } from '../../../components/Icons';
import type { RecordObligationPaymentRequest } from '../../../services/apiTypes';
import type { CurrencyCode } from '../../../types/dashboard';
import type { CategoryRecord } from '../../../types/transactions';
import {
  formatMoney,
  getCurrencyMinorUnitDigits,
} from '../../../utils/currency';
import {
  multiplyDecimalMoney,
  parseValidDecimal,
  subtractDecimalMoney,
  toMinorUnits,
} from '../../../utils/decimal';
import { mapObligationApiError } from '../adapters/obligationsAdapter';
import type { ObligationItemView } from '../types/obligations';

interface RecordPaymentDrawerProps {
  open: boolean;
  obligation: ObligationItemView | null;
  baseCurrency: CurrencyCode;
  openingBalanceAsOfDate?: string | null;
  categories: CategoryRecord[];
  onClose: () => void;
  onSubmitPayment: (obligationId: string, payload: RecordObligationPaymentRequest) => Promise<void>;
}

function todayLocalIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function RecordPaymentDrawer({
  open,
  obligation,
  baseCurrency,
  openingBalanceAsOfDate,
  categories,
  onClose,
  onSubmitPayment,
}: RecordPaymentDrawerProps) {
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayLocalIso());
  const [exchangeRateToBase, setExchangeRateToBase] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open || !obligation) return;
    setPaymentAmount(obligation.outstandingAmount);
    setPaymentDate(todayLocalIso());
    setExchangeRateToBase('');
    setCategoryId('');
    setReference('');
    setNotes('');
    setErrorMsg(null);
    setFieldErrors({});
  }, [obligation, open]);

  if (!open || !obligation) return null;

  const isReceivable = obligation.obligationType === 'RECEIVABLE';
  const expectedTxType = isReceivable ? 'INCOME' : 'EXPENSE';
  const matchingCategories = categories.filter((c) => c.type === expectedTxType);
  const isForeign = obligation.currency !== baseCurrency;
  const oblDigits = getCurrencyMinorUnitDigits(obligation.currency);
  const baseDigits = getCurrencyMinorUnitDigits(baseCurrency);

  const validEnteredAmount = parseValidDecimal(paymentAmount, {
    maxDecimals: oblDigits,
    allowZero: false,
    allowNegative: false,
  });
  const outstandingUnits = toMinorUnits(obligation.outstandingAmount, oblDigits);
  const enteredUnits = validEnteredAmount ? toMinorUnits(validEnteredAmount, oblDigits) : null;
  const exceedsOutstanding = enteredUnits !== null && enteredUnits > outstandingUnits;

  const remainingPreview =
    validEnteredAmount && !exceedsOutstanding
      ? subtractDecimalMoney(obligation.outstandingAmount, validEnteredAmount, oblDigits)
      : null;

  const validRate = isForeign
    ? parseValidDecimal(exchangeRateToBase, { maxDecimals: 8, allowZero: false, allowNegative: false })
    : '1';
  const baseEquivalentPreview =
    validEnteredAmount && validRate
      ? multiplyDecimalMoney(validEnteredAmount, validRate, baseDigits)
      : null;

  const isHistoricalPreCutoff = Boolean(
    openingBalanceAsOfDate && paymentDate && paymentDate <= openingBalanceAsOfDate
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!validEnteredAmount) {
      errs.paymentAmount = `Enter a positive payment amount (up to ${oblDigits} decimal places).`;
    } else if (exceedsOutstanding) {
      errs.paymentAmount = `Cannot exceed outstanding balance (${formatMoney(
        obligation.outstandingAmount,
        obligation.currency
      )}).`;
    }

    if (!paymentDate) {
      errs.paymentDate = 'Payment date is required.';
    } else if (paymentDate < obligation.issueDate) {
      errs.paymentDate = `Payment date cannot precede issue date (${obligation.issueDate}).`;
    }

    if (isForeign && !validRate) {
      errs.exchangeRateToBase = `Enter a positive exchange rate (1 ${obligation.currency} = X ${baseCurrency}, max 8 decimals).`;
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg('Correct the highlighted payment fields before recording.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      await onSubmitPayment(obligation.id, {
        paymentAmount: validEnteredAmount!,
        paymentDate,
        exchangeRateToBase: isForeign ? validRate! : null,
        categoryId: categoryId ? Number(categoryId) : null,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err) {
      const mapped = mapObligationApiError(err, 'Unable to record settlement payment.');
      setErrorMsg(mapped.message);
      setFieldErrors(mapped.fieldErrors);
    } finally {
      setSubmitting(false);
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
      aria-label={`Record ${isReceivable ? 'Receipt' : 'Payment'}`}
      data-testid="record-payment-drawer"
    >
      <div className="fixed inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div className="glass-overlay relative z-10 flex h-full w-full max-w-lg flex-col sm:rounded-l-[24px]">
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              {isReceivable ? 'Record Customer Receipt' : 'Record Supplier Payment'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {obligation.counterpartyName} · {obligation.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment drawer"
            className="rounded-lg p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Prominent Outstanding Summary Card */}
          <div className="glass-secondary p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Current Outstanding Balance
              </span>
              <span
                data-testid="payment-current-outstanding"
                className="text-lg font-semibold tabular-nums"
                style={{ color: isReceivable ? 'var(--brand-primary)' : 'var(--expense-fg)' }}
              >
                {formatMoney(obligation.outstandingAmount, obligation.currency)}
              </span>
            </div>

            {remainingPreview !== null && (
              <div
                className="flex items-center justify-between pt-2 border-t text-xs"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span style={{ color: 'var(--text-muted)' }}>Resulting Outstanding After Payment</span>
                <strong
                  data-testid="payment-resulting-outstanding"
                  className="tabular-nums"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {formatMoney(remainingPreview, obligation.currency)}
                </strong>
              </div>
            )}
          </div>

          {/* Ledger Transaction Notice */}
          <div
            className="glass-secondary p-3 flex items-start gap-2 text-xs leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            <InfoIcon className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--brand-primary)' }} />
            <span>
              Recording this settlement atomically creates a read-only{' '}
              <strong>{expectedTxType}</strong> transaction in your general ledger and updates the
              obligation balance.
            </span>
          </div>

          {isHistoricalPreCutoff && (
            <div
              data-testid="payment-cutoff-warning"
              className="rounded-xl border p-3 text-xs leading-relaxed"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            >
              This payment date is on or before your Opening Balance cutoff ({openingBalanceAsOfDate}).
              It will reduce the obligation&apos;s remaining balance as a historical record without
              altering your Current Balance.
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="rounded-xl border px-3.5 py-2.5 text-xs" style={{ borderColor: 'var(--expense-fg)', color: 'var(--expense-fg)' }}>
              {errorMsg}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="pay-amount" className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Payment Amount ({obligation.currency}) *
              </label>
              <button
                type="button"
                data-testid="pay-full-btn"
                onClick={() => setPaymentAmount(obligation.outstandingAmount)}
                className="text-[11px] font-medium underline cursor-pointer"
                style={{ color: 'var(--brand-primary)' }}
              >
                Use Full Outstanding
              </button>
            </div>
            <input
              id="pay-amount"
              data-testid="record-payment-amount"
              type="text"
              inputMode="decimal"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              className="w-full rounded-[11px] border px-3 py-2 text-sm tabular-nums"
              style={inputStyle}
            />
            {exceedsOutstanding && (
              <p data-testid="payment-overpay-error" className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                Cannot exceed current outstanding balance ({formatMoney(obligation.outstandingAmount, obligation.currency)}).
              </p>
            )}
            {fieldErrors.paymentAmount && (
              <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.paymentAmount}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pay-date" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Payment Date *
              </label>
              <input
                id="pay-date"
                data-testid="record-payment-date"
                type="date"
                value={paymentDate}
                max={todayLocalIso()}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-[11px] border px-3 py-2 text-sm"
                style={inputStyle}
              />
              {fieldErrors.paymentDate && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.paymentDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="pay-category" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Ledger Category ({expectedTxType})
              </label>
              <select
                id="pay-category"
                data-testid="record-payment-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-[11px] border px-3 py-2 text-sm"
                style={inputStyle}
              >
                <option value="">Default ({isReceivable ? 'Sales Revenue' : 'Inventory & Supplies'})</option>
                {matchingCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isForeign && (
            <div className="glass-secondary p-3.5 space-y-2">
              <label htmlFor="pay-fx-rate" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Transaction-Time Exchange Rate (1 {obligation.currency} = ? {baseCurrency}) *
              </label>
              <input
                id="pay-fx-rate"
                data-testid="record-payment-fx-rate"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 84.50"
                value={exchangeRateToBase}
                onChange={(e) => setExchangeRateToBase(e.target.value)}
                className="w-full rounded-[11px] border px-3 py-2 text-sm tabular-nums"
                style={inputStyle}
              />
              {baseEquivalentPreview && (
                <p className="text-xs tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  Converted ledger amount: <strong>{formatMoney(baseEquivalentPreview, baseCurrency)}</strong>
                </p>
              )}
              {fieldErrors.exchangeRateToBase && (
                <p className="text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.exchangeRateToBase}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="pay-ref" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Payment Reference (optional)
            </label>
            <input
              id="pay-ref"
              data-testid="record-payment-reference"
              type="text"
              maxLength={80}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="w-full rounded-[11px] border px-3 py-2 text-sm"
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="pay-notes" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Notes (optional)
            </label>
            <textarea
              id="pay-notes"
              data-testid="record-payment-notes"
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-[11px] border px-3 py-2 text-sm"
              style={inputStyle}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="glass-control px-4 py-2 text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || exceedsOutstanding}
              data-testid="record-payment-submit-btn"
              className="glass-cta px-4 py-2 text-sm font-medium text-white disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              {submitting ? 'Recording...' : 'Record Settlement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
