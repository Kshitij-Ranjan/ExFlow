import { useEffect, useRef, useState } from 'react';
import type { LedgerTransaction } from '../../../types/transactions';
import { formatMoney, formatShortDate } from '../../../utils/currency';
import { AlertCircleIcon, CloseIcon } from '../../../components/Icons';
import { mapTransactionApiError } from '../../../services/transactionsAdapter';

interface DeleteTransactionModalProps {
  transaction: LedgerTransaction | null;
  onCancel: () => void;
  onConfirmDelete: (id: string) => Promise<void>;
}

export function DeleteTransactionModal({
  transaction,
  onCancel,
  onConfirmDelete,
}: DeleteTransactionModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setIsDeleting(false);
    isDeletingRef.current = false;
  }, [transaction?.id]);

  useEffect(() => {
    if (!transaction) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [transaction, isDeleting, onCancel]);

  if (!transaction) {
    return null;
  }

  const handleConfirm = async () => {
    if (isDeletingRef.current || isDeleting) return;
    setError(null);
    isDeletingRef.current = true;
    setIsDeleting(true);
    try {
      await onConfirmDelete(transaction.id);
      onCancel();
    } catch (err) {
      setError(mapTransactionApiError(err, 'Unable to delete transaction.').message);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm transaction deletion"
      data-testid="tx-delete-modal"
    >
      <div
        className="fixed inset-0 bg-black/50"
        onClick={() => {
          if (!isDeleting) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="glass-overlay relative z-10 w-full max-w-md rounded-[22px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--expense-bg)', color: 'var(--expense-fg)' }}
            >
              <AlertCircleIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Delete Transaction?
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                This will permanently remove the entry from your business ledger.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isDeleting) onCancel();
            }}
            aria-label="Close delete confirmation"
            className="rounded-lg p-1 transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="glass-secondary p-3.5 text-xs space-y-1">
          <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
            {transaction.description}
          </p>
          <p style={{ color: 'var(--text-secondary)' }}>
            {transaction.categoryName} · {formatShortDate(transaction.date)}
          </p>
          <p className="font-semibold tabular-nums pt-1" style={{ color: 'var(--expense-fg)' }}>
            Stored base amount: {formatMoney(transaction.amountBase, transaction.baseCurrency)}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            data-testid="tx-delete-error"
            className="text-xs font-medium"
            style={{ color: 'var(--expense-fg)' }}
          >
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="glass-control px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{ color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            data-testid="tx-confirm-delete-btn"
            className="rounded-[12px] px-4 py-2 text-xs font-semibold text-white transition-opacity cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--expense-fg)' }}
          >
            {isDeleting ? 'Deleting...' : 'Delete Transaction'}
          </button>
        </div>
      </div>
    </div>
  );
}
