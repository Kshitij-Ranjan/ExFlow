import type { PageSizeOption } from '../../../types/transactions';
import { ChevronLeftIcon, ChevronRightIcon } from '../../../components/Icons';

interface TransactionPaginationProps {
  page: number;
  size: PageSizeOption;
  totalPages: number;
  totalFilteredCount: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: PageSizeOption) => void;
}

export function TransactionPagination({
  page,
  size,
  totalPages,
  totalFilteredCount,
  onPageChange,
  onPageSizeChange,
}: TransactionPaginationProps) {
  if (totalFilteredCount === 0) {
    return null;
  }

  const startItem = (page - 1) * size + 1;
  const endItem = Math.min(page * size, totalFilteredCount);

  return (
    <nav
      aria-label="Transactions pagination"
      className="glass-secondary flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
        <span className="tabular-nums">
          Showing <strong style={{ color: 'var(--text-primary)' }}>{startItem}–{endItem}</strong> of{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{totalFilteredCount}</strong>
        </span>

        <label className="inline-flex items-center gap-1.5">
          <span>Rows:</span>
          <select
            aria-label="Rows per page"
            value={size}
            onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSizeOption)}
            className="rounded-[9px] border px-2 py-1 text-xs tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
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
      </div>

      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          data-testid="tx-page-prev"
          className="glass-control inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          style={{ color: 'var(--text-primary)' }}
        >
          <ChevronLeftIcon className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>

        <span
          data-testid="tx-page-indicator"
          className="px-2.5 text-xs font-medium tabular-nums"
          style={{ color: 'var(--text-secondary)' }}
        >
          Page {page} of {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          data-testid="tx-page-next"
          className="glass-control inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          style={{ color: 'var(--text-primary)' }}
        >
          <span>Next</span>
          <ChevronRightIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </nav>
  );
}
