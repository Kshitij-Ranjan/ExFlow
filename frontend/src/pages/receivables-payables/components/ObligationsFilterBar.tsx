import { SearchIcon } from '../../../components/Icons';
import type {
  ObligationFilterStatus,
  ObligationSortField,
  SourceObligationType,
} from '../../../services/apiTypes';
import type { DateRangePreset, SortDirection } from '../../../types/transactions';
import type { ObligationFilterState } from '../types/obligations';

interface ObligationsFilterBarProps {
  obligationType: SourceObligationType;
  filter: ObligationFilterState;
  onUpdate: (
    patch: Partial<{
      search: string;
      status: ObligationFilterStatus;
      overdueOnly: boolean;
      range: DateRangePreset;
      startDate: string;
      endDate: string;
      sort: ObligationSortField;
      dir: SortDirection;
    }>
  ) => void;
  onClear: () => void;
}

const DATE_PRESETS: ReadonlyArray<{ value: DateRangePreset; label: string }> = [
  { value: 'all_time', label: 'All Time' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'last_90_days', label: 'Last 90 Days' },
  { value: 'custom', label: 'Custom Range' },
];

export function ObligationsFilterBar({
  obligationType,
  filter,
  onUpdate,
  onClear,
}: ObligationsFilterBarProps) {
  const isReceivable = obligationType === 'RECEIVABLE';
  const hasActiveFilters =
    filter.search.trim().length > 0 ||
    filter.status !== 'ALL' ||
    filter.overdueOnly ||
    filter.range !== 'all_time';

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  return (
    <section
      aria-label="Filter obligations"
      className="glass-secondary p-4 sm:p-5 space-y-3.5"
    >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-4">
          <label
            htmlFor="obl-search"
            className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Search
          </label>
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              id="obl-search"
              data-testid="obligations-search-input"
              type="search"
              value={filter.search}
              onChange={(e) => onUpdate({ search: e.target.value })}
              placeholder={
                isReceivable
                  ? 'Customer, description, or invoice...'
                  : 'Supplier, description, or bill...'
              }
              className="w-full rounded-[11px] border pl-9 pr-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={inputStyle}
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="obl-status"
            className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Status
          </label>
          <select
            id="obl-status"
            data-testid="obligations-status-select"
            value={filter.status}
            onChange={(e) => onUpdate({ status: e.target.value as ObligationFilterStatus })}
            className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={inputStyle}
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="obl-range"
            className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Issue Date
          </label>
          <select
            id="obl-range"
            data-testid="obligations-range-select"
            value={filter.range}
            onChange={(e) => onUpdate({ range: e.target.value as DateRangePreset })}
            className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={inputStyle}
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="obl-sort"
            className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Sort By
          </label>
          <div className="flex gap-1.5">
            <select
              id="obl-sort"
              data-testid="obligations-sort-select"
              value={filter.sort}
              onChange={(e) => onUpdate({ sort: e.target.value as ObligationSortField })}
              className="w-full rounded-[11px] border px-2.5 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={inputStyle}
            >
              <option value="dueDate">Due Date</option>
              <option value="outstandingAmount">Outstanding</option>
              <option value="issueDate">Issue Date</option>
              <option value="originalAmount">Amount</option>
            </select>
            <button
              type="button"
              data-testid="obligations-dir-btn"
              onClick={() => onUpdate({ dir: filter.dir === 'asc' ? 'desc' : 'asc' })}
              aria-label={`Sort direction: ${filter.dir}`}
              className="glass-control px-2.5 py-2 text-xs font-semibold uppercase cursor-pointer shrink-0"
              style={{ color: 'var(--text-primary)' }}
            >
              {filter.dir}
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none py-2">
            <input
              type="checkbox"
              data-testid="obligations-overdue-checkbox"
              checked={filter.overdueOnly}
              onChange={(e) => onUpdate({ overdueOnly: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--expense-fg)] cursor-pointer"
            />
            <span style={{ color: 'var(--text-primary)' }}>Overdue only</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              data-testid="obligations-clear-filters-btn"
              onClick={onClear}
              className="text-xs font-medium underline cursor-pointer"
              style={{ color: 'var(--brand-primary)' }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {filter.range === 'custom' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
          <div>
            <label
              htmlFor="obl-custom-start"
              className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              Issue Start Date
            </label>
            <input
              id="obl-custom-start"
              type="date"
              value={filter.startDate}
              onChange={(e) => onUpdate({ startDate: e.target.value })}
              className="w-full rounded-[11px] border px-3 py-2 text-sm"
              style={inputStyle}
            />
          </div>
          <div>
            <label
              htmlFor="obl-custom-end"
              className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              Issue End Date
            </label>
            <input
              id="obl-custom-end"
              type="date"
              value={filter.endDate}
              onChange={(e) => onUpdate({ endDate: e.target.value })}
              className="w-full rounded-[11px] border px-3 py-2 text-sm"
              style={inputStyle}
            />
          </div>
        </div>
      )}
    </section>
  );
}
