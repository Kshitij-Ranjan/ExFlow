import { useEffect, useState, type FormEvent } from 'react';
import { CloseIcon, InfoIcon } from '../../../components/Icons';
import type {
  CreateObligationRequest,
  SourceObligationType,
  UpdateObligationRequest,
} from '../../../services/apiTypes';
import type { CurrencyCode } from '../../../types/dashboard';
import {
  BASE_CURRENCY_OPTIONS,
  FOREIGN_TRANSACTION_CURRENCY_OPTIONS,
  getCurrencyMinorUnitDigits,
} from '../../../utils/currency';
import { parseValidDecimal } from '../../../utils/decimal';
import { mapObligationApiError } from '../adapters/obligationsAdapter';
import type { ObligationDetailView } from '../types/obligations';

interface ObligationFormDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  obligationType: SourceObligationType;
  baseCurrency: CurrencyCode;
  initialTarget: ObligationDetailView | null;
  onClose: () => void;
  onSubmitCreate: (payload: CreateObligationRequest) => Promise<void>;
  onSubmitUpdate: (id: string, payload: UpdateObligationRequest) => Promise<void>;
}

const ALL_CURRENCIES = [...BASE_CURRENCY_OPTIONS, ...FOREIGN_TRANSACTION_CURRENCY_OPTIONS];

function todayLocalIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ObligationFormDrawer({
  open,
  mode,
  obligationType,
  baseCurrency,
  initialTarget,
  onClose,
  onSubmitCreate,
  onSubmitUpdate,
}: ObligationFormDrawerProps) {
  const isReceivable = obligationType === 'RECEIVABLE';
  const counterpartyLabel = isReceivable ? 'Customer Name' : 'Supplier Name';

  const [counterpartyName, setCounterpartyName] = useState('');
  const [description, setDescription] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [originalAmount, setOriginalAmount] = useState('');
  const [currency, setCurrency] = useState<string>(baseCurrency);
  const [issueDate, setIssueDate] = useState(todayLocalIso());
  const [dueDate, setDueDate] = useState(todayLocalIso());
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setFieldErrors({});
    if (mode === 'edit' && initialTarget) {
      setCounterpartyName(initialTarget.counterpartyName);
      setDescription(initialTarget.description);
      setReferenceNumber(initialTarget.referenceNumber ?? '');
      setOriginalAmount(initialTarget.originalAmount);
      setCurrency(initialTarget.currency);
      setIssueDate(initialTarget.issueDate);
      setDueDate(initialTarget.dueDate);
      setNotes(initialTarget.notes ?? '');
    } else {
      const today = todayLocalIso();
      setCounterpartyName('');
      setDescription('');
      setReferenceNumber('');
      setOriginalAmount('');
      setCurrency(baseCurrency);
      setIssueDate(today);
      setDueDate(today);
      setNotes('');
    }
  }, [baseCurrency, initialTarget, mode, open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!counterpartyName.trim()) {
      errs.counterpartyName = `${counterpartyLabel} is required.`;
    }
    if (!description.trim()) {
      errs.description = 'Description is required.';
    }
    if (!dueDate) {
      errs.dueDate = 'Due date is required.';
    } else if (issueDate && dueDate < issueDate) {
      errs.dueDate = 'Due date cannot precede issue date.';
    }

    let validAmount: string | null = null;
    if (mode === 'create') {
      if (!issueDate) errs.issueDate = 'Issue date is required.';
      const minorUnits = getCurrencyMinorUnitDigits(currency);
      validAmount = parseValidDecimal(originalAmount, {
        maxDecimals: minorUnits,
        allowZero: false,
        allowNegative: false,
      });
      if (!validAmount) {
        errs.originalAmount = `Enter a positive amount with at most ${minorUnits} decimal places for ${currency}.`;
      }
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg('Review highlighted fields before saving.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      if (mode === 'create' && validAmount) {
        await onSubmitCreate({
          counterpartyName: counterpartyName.trim(),
          description: description.trim(),
          referenceNumber: referenceNumber.trim() || null,
          originalAmount: validAmount,
          currency,
          issueDate,
          dueDate,
          notes: notes.trim() || null,
        });
      } else if (mode === 'edit' && initialTarget) {
        await onSubmitUpdate(initialTarget.id, {
          counterpartyName: counterpartyName.trim(),
          description: description.trim(),
          referenceNumber: referenceNumber.trim() || null,
          dueDate,
          notes: notes.trim() || null,
        });
      }
      onClose();
    } catch (err) {
      const mapped = mapObligationApiError(err, 'Could not save obligation.');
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
      aria-label={`${mode === 'create' ? 'Create' : 'Edit'} ${isReceivable ? 'Receivable' : 'Payable'}`}
      data-testid="obligation-form-drawer"
    >
      <div className="fixed inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div className="glass-overlay relative z-10 flex h-full w-full max-w-lg flex-col sm:rounded-l-[24px]">
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            {mode === 'create'
              ? `Create ${isReceivable ? 'Receivable' : 'Payable'}`
              : `Edit ${isReceivable ? 'Receivable' : 'Payable'}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {mode === 'create' && (
            <div
              className="glass-secondary p-3 flex items-start gap-2 text-xs leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              <InfoIcon className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--brand-primary)' }} />
              <span>
                Recording an obligation tracks unpaid credit owed {isReceivable ? 'by a customer' : 'to a supplier'}. It does not change your Current Balance until a settlement payment is recorded.
              </span>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="rounded-xl border px-3.5 py-2.5 text-xs" style={{ borderColor: 'var(--expense-fg)', color: 'var(--expense-fg)' }}>
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="obl-form-counterparty" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              {counterpartyLabel} *
            </label>
            <input
              id="obl-form-counterparty"
              data-testid="obl-form-counterparty"
              type="text"
              maxLength={150}
              value={counterpartyName}
              onChange={(e) => setCounterpartyName(e.target.value)}
              className="w-full rounded-[11px] border px-3 py-2 text-sm"
              style={inputStyle}
            />
            {fieldErrors.counterpartyName && (
              <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.counterpartyName}</p>
            )}
          </div>

          <div>
            <label htmlFor="obl-form-desc" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Description *
            </label>
            <input
              id="obl-form-desc"
              data-testid="obl-form-description"
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[11px] border px-3 py-2 text-sm"
              style={inputStyle}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.description}</p>
            )}
          </div>

          <div>
            <label htmlFor="obl-form-ref" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Reference / Invoice Number (optional)
            </label>
            <input
              id="obl-form-ref"
              data-testid="obl-form-reference"
              type="text"
              maxLength={80}
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full rounded-[11px] border px-3 py-2 text-sm"
              style={inputStyle}
            />
          </div>

          {mode === 'create' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="obl-form-currency" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Currency *
                </label>
                <select
                  id="obl-form-currency"
                  data-testid="obl-form-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-[11px] border px-3 py-2 text-sm"
                  style={inputStyle}
                >
                  {ALL_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name} ({c.minorUnitDigits} dp)
                    </option>
                  ))}
                </select>
                {fieldErrors.currency && (
                  <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.currency}</p>
                )}
              </div>

              <div>
                <label htmlFor="obl-form-amount" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Amount ({currency}) *
                </label>
                <input
                  id="obl-form-amount"
                  data-testid="obl-form-amount"
                  type="text"
                  inputMode="decimal"
                  value={originalAmount}
                  onChange={(e) => setOriginalAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-[11px] border px-3 py-2 text-sm tabular-nums"
                  style={inputStyle}
                />
                {fieldErrors.originalAmount && (
                  <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.originalAmount}</p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="obl-form-issue" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Issue Date *
              </label>
              <input
                id="obl-form-issue"
                data-testid="obl-form-issue-date"
                type="date"
                value={issueDate}
                disabled={mode === 'edit'}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-[11px] border px-3 py-2 text-sm disabled:opacity-60"
                style={inputStyle}
              />
              {fieldErrors.issueDate && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.issueDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="obl-form-due" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Due Date *
              </label>
              <input
                id="obl-form-due"
                data-testid="obl-form-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-[11px] border px-3 py-2 text-sm"
                style={inputStyle}
              />
              {fieldErrors.dueDate && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>{fieldErrors.dueDate}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="obl-form-notes" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Notes (optional)
            </label>
            <textarea
              id="obl-form-notes"
              data-testid="obl-form-notes"
              rows={3}
              maxLength={500}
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
              disabled={submitting}
              data-testid="obl-form-submit-btn"
              className="glass-cta px-4 py-2 text-sm font-medium text-white disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              {submitting ? 'Saving...' : mode === 'create' ? 'Save Obligation' : 'Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
