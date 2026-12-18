import type { TransactionType } from '../../../types/dashboard';
import type {
  CategoryRecord,
  DateRangePreset,
  SortDirection,
  TransactionFilterQuery,
  TransactionSortField,
} from '../../../types/transactions';
import { SearchIcon } from '../../../components/Icons';

interface TransactionControlsToolbarProps {
  query: TransactionFilterQuery;
  categories: CategoryRecord[];
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onTypeChange: (type: 'ALL' | TransactionType) => void;
  onCategoryChange: (categoryId: string) => void;
  onRangeChange: (range: DateRangePreset) => void;
  onCustomDatesChange: (startDate: string, endDate: string) => void;
  onSortChange: (sort: TransactionSortField) => void;
  onSortDirToggle: () => void;
  onClearFilters: () => void;
}

const DATE_RANGE_OPTIONS: Array<{ value: DateRangePreset; label: string }> = [
  { value: 'this_month', label: 'This Month' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'last_90_days', label: 'Last 90 Days' },
  { value: 'all_time', label: 'All Time' },
  { value: 'custom', label: 'Custom Range' },
];

export function TransactionControlsToolbar({
  query,
  categories,
  hasActiveFilters,
  onSearchChange,
  onTypeChange,
  onCategoryChange,
  onRangeChange,
  onCustomDatesChange,
  onSortChange,
  onSortDirToggle,
  onClearFilters,
}: TransactionControlsToolbarProps) {
  const incomeCategories = categories.filter((c) => c.type === 'INCOME');
  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  return (
    <section
      aria-label="Filter and search transactions"
      className="glass-secondary p-4 sm:p-5 space-y-3.5"
    >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
        {/* Free-text search (transient state, not stored in URL) */}
        <div className="lg:col-span-4">
          <label
            htmlFor="tx-filter-search"
            className="block text-[11px] font-medium uppercase tracking-[0.06em] mb-1"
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
              id="tx-filter-search"
              type="search"
              value={query.search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search description or category..."
              className="w-full rounded-[11px] border pl-9 pr-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={inputStyle}
            />
          </div>
        </div>

        {/* Type filter */}
        <div className="lg:col-span-2">
          <label
            htmlFor="tx-filter-type"
            className="block text-[11px] font-medium uppercase tracking-[0.06em] mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Type
          </label>
          <select
            id="tx-filter-type"
            value={query.type}
            onChange={(e) => onTypeChange(e.target.value as 'ALL' | TransactionType)}
            className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
            style={inputStyle}
          >
            <option value="ALL">All Types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
          </select>
        </div>

        {/* Type-aware Category filter */}
        <div className="lg:col-span-3">
          <label
            htmlFor="tx-filter-category"
            className="block text-[11px] font-medium uppercase tracking-[0.06em] mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Category
          </label>
          <select
            id="tx-filter-category"
            value={query.categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
            style={inputStyle}
          >
            <option value="">All Categories</option>
            {query.type === 'ALL' ? (
              <>
                <optgroup label="Income Categories">
                  {incomeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Expense Categories">
                  {expenseCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
              </>
            ) : (
              (query.type === 'INCOME' ? incomeCategories : expenseCategories).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Date Range preset */}
        <div className="lg:col-span-3">
          <label
            htmlFor="tx-filter-range"
            className="block text-[11px] font-medium uppercase tracking-[0.06em] mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Date Range
          </label>
          <select
            id="tx-filter-range"
            value={query.range}
            onChange={(e) => onRangeChange(e.target.value as DateRangePreset)}
            className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
            style={inputStyle}
          >
            {DATE_RANGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Second row: Custom dates (when custom) + Sort + Clear */}
      <div className="flex flex-wrap items-end justify-between gap-3 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex flex-wrap items-end gap-3">
          {query.range === 'custom' && (
            <>
              <div>
                <label
                  htmlFor="tx-filter-start-date"
                  className="block text-[11px] font-medium uppercase tracking-[0.06em] mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  From
                </label>
                <input
                  id="tx-filter-start-date"
                  type="date"
                  value={query.startDate}
                  onChange={(e) => onCustomDatesChange(e.target.value, query.endDate)}
                  className="rounded-[11px] border px-3 py-1.5 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  htmlFor="tx-filter-end-date"
                  className="block text-[11px] font-medium uppercase tracking-[0.06em] mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  To
                </label>
                <input
                  id="tx-filter-end-date"
                  type="date"
                  value={query.endDate}
                  onChange={(e) => onCustomDatesChange(query.startDate, e.target.value)}
                  className="rounded-[11px] border px-3 py-1.5 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                  style={inputStyle}
                />
              </div>

              {(!query.startDate || !query.endDate) && (
                <p
                  data-testid="tx-custom-range-hint"
                  className="text-xs pb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Select both start and end dates to apply custom range.
                </p>
              )}
              {query.startDate && query.endDate && query.startDate > query.endDate && (
                <p
                  role="alert"
                  data-testid="tx-custom-range-error"
                  className="text-xs font-medium pb-1.5"
                  style={{ color: 'var(--expense-fg)' }}
                >
                  Start date cannot be after end date.
                </p>
              )}
            </>
          )}

          <div className="flex items-end gap-2">
            <div>
              <label
                htmlFor="tx-filter-sort"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                Sort by
              </label>
              <select
                id="tx-filter-sort"
                value={query.sort}
                onChange={(e) => onSortChange(e.target.value as TransactionSortField)}
                className="rounded-[11px] border px-3 py-1.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
                style={inputStyle}
              >
                <option value="date">Date</option>
                <option value="amount">Base Amount</option>
                <option value="description">Description</option>
                <option value="type">Type</option>
              </select>
            </div>

            <button
              type="button"
              onClick={onSortDirToggle}
              data-testid="tx-sort-dir-btn"
              aria-label={`Sort direction: ${query.dir === 'desc' ? 'Descending' : 'Ascending'}`}
              className="glass-control px-3 py-1.5 text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={{ color: 'var(--text-primary)' }}
            >
              {getDirectionLabel(query.sort, query.dir)}
            </button>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            data-testid="tx-clear-filters-btn"
            className="glass-control px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={{ color: 'var(--brand-primary)' }}
          >
            Clear Filters
          </button>
        )}
      </div>
    </section>
  );
}

function getDirectionLabel(field: TransactionSortField, dir: SortDirection): string {
  if (field === 'date') return dir === 'desc' ? 'Newest first' : 'Oldest first';
  if (field === 'amount') return dir === 'desc' ? 'Highest first' : 'Lowest first';
  return dir === 'asc' ? 'A → Z' : 'Z → A';
}
