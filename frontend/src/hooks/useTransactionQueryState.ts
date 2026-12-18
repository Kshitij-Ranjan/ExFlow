import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TransactionType } from '../types/dashboard';
import type {
  DateRangePreset,
  PageSizeOption,
  SortDirection,
  TransactionFilterQuery,
  TransactionSortField,
  TransactionUrlQueryState,
} from '../types/transactions';

export const DEFAULT_URL_QUERY_STATE: TransactionUrlQueryState = {
  type: 'ALL',
  categoryId: '',
  range: 'this_month',
  startDate: '',
  endDate: '',
  sort: 'date',
  dir: 'desc',
  page: 1,
  size: 20,
};

const VALID_TYPES = new Set(['ALL', 'INCOME', 'EXPENSE']);
const VALID_RANGES = new Set<DateRangePreset>([
  'this_month',
  'last_7_days',
  'last_30_days',
  'last_90_days',
  'all_time',
  'custom',
]);
const VALID_SORTS = new Set<TransactionSortField>(['date', 'amount', 'description', 'type']);
const VALID_DIRS = new Set<SortDirection>(['asc', 'desc']);
const VALID_SIZES = new Set<PageSizeOption>([10, 20, 50]);

export function parseTransactionUrlQuery(searchString: string): TransactionUrlQueryState {
  const params = new URLSearchParams(searchString);

  const rawType = params.get('type')?.toUpperCase() ?? '';
  const type = (VALID_TYPES.has(rawType) ? rawType : DEFAULT_URL_QUERY_STATE.type) as
    | 'ALL'
    | TransactionType;

  const categoryId = params.get('category')?.trim() ?? '';

  const rawRange = params.get('range') as DateRangePreset | null;
  const range =
    rawRange && VALID_RANGES.has(rawRange) ? rawRange : DEFAULT_URL_QUERY_STATE.range;

  const rawStart = params.get('startDate')?.trim() ?? '';
  const rawEnd = params.get('endDate')?.trim() ?? '';
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  const startDate = range === 'custom' && isoPattern.test(rawStart) ? rawStart : '';
  const endDate = range === 'custom' && isoPattern.test(rawEnd) ? rawEnd : '';

  const rawSort = params.get('sort') as TransactionSortField | null;
  const sort =
    rawSort && VALID_SORTS.has(rawSort) ? rawSort : DEFAULT_URL_QUERY_STATE.sort;

  const rawDir = params.get('dir') as SortDirection | null;
  const dir =
    rawDir && VALID_DIRS.has(rawDir) ? rawDir : DEFAULT_URL_QUERY_STATE.dir;

  const parsedPage = Number.parseInt(params.get('page') ?? '', 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const parsedSize = Number.parseInt(params.get('size') ?? '', 10) as PageSizeOption;
  const size = VALID_SIZES.has(parsedSize)
    ? parsedSize
    : DEFAULT_URL_QUERY_STATE.size;

  return {
    type,
    categoryId,
    range,
    startDate,
    endDate,
    sort,
    dir,
    page,
    size,
  };
}

export function serializeTransactionUrlQuery(state: TransactionUrlQueryState): string {
  const params = new URLSearchParams();

  if (state.type !== DEFAULT_URL_QUERY_STATE.type) {
    params.set('type', state.type);
  }
  if (state.categoryId) {
    params.set('category', state.categoryId);
  }
  if (state.range !== DEFAULT_URL_QUERY_STATE.range) {
    params.set('range', state.range);
  }
  if (state.range === 'custom') {
    if (state.startDate) params.set('startDate', state.startDate);
    if (state.endDate) params.set('endDate', state.endDate);
  }
  if (state.sort !== DEFAULT_URL_QUERY_STATE.sort) {
    params.set('sort', state.sort);
  }
  if (state.dir !== DEFAULT_URL_QUERY_STATE.dir) {
    params.set('dir', state.dir);
  }
  if (state.page !== DEFAULT_URL_QUERY_STATE.page) {
    params.set('page', String(state.page));
  }
  if (state.size !== DEFAULT_URL_QUERY_STATE.size) {
    params.set('size', String(state.size));
  }

  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

function areUrlStatesEqual(
  a: TransactionUrlQueryState,
  b: TransactionUrlQueryState
): boolean {
  return (
    a.type === b.type &&
    a.categoryId === b.categoryId &&
    a.range === b.range &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate &&
    a.sort === b.sort &&
    a.dir === b.dir &&
    a.page === b.page &&
    a.size === b.size
  );
}

function pushQueryToBrowserHistory(next: TransactionUrlQueryState): void {
  const nextSearch = serializeTransactionUrlQuery(next);
  if (window.location.search !== nextSearch) {
    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    window.history.pushState(null, '', nextUrl);
  }
}

export function useTransactionQueryState() {
  const [urlState, setUrlState] = useState<TransactionUrlQueryState>(() =>
    parseTransactionUrlQuery(window.location.search)
  );
  const urlStateRef = useRef<TransactionUrlQueryState>(urlState);
  urlStateRef.current = urlState;

  // Search text intentionally remains client-only and is never pushed to URL parameters
  const [search, setSearchState] = useState('');

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseTransactionUrlQuery(window.location.search);
      if (!areUrlStatesEqual(urlStateRef.current, parsed)) {
        urlStateRef.current = parsed;
        setUrlState(parsed);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const commitUrlState = useCallback((next: TransactionUrlQueryState) => {
    if (areUrlStatesEqual(urlStateRef.current, next)) {
      return;
    }
    urlStateRef.current = next;
    pushQueryToBrowserHistory(next);
    setUrlState(next);
  }, []);

  const updateUrlQuery = useCallback(
    (patch: Partial<TransactionUrlQueryState>, options?: { resetPage?: boolean }) => {
      const prev = urlStateRef.current;
      const merged: TransactionUrlQueryState = {
        ...prev,
        ...patch,
        page: options?.resetPage ? 1 : (patch.page ?? prev.page),
      };
      if (merged.range !== 'custom') {
        merged.startDate = '';
        merged.endDate = '';
      }
      commitUrlState(merged);
    },
    [commitUrlState]
  );

  const setSearch = useCallback(
    (nextSearch: string) => {
      setSearchState(nextSearch);
      const prev = urlStateRef.current;
      if (prev.page !== 1) {
        commitUrlState({ ...prev, page: 1 });
      }
    },
    [commitUrlState]
  );

  const clearAllFilters = useCallback(() => {
    setSearchState('');
    const prev = urlStateRef.current;
    commitUrlState({
      ...DEFAULT_URL_QUERY_STATE,
      size: prev.size,
    });
  }, [commitUrlState]);

  const query: TransactionFilterQuery = useMemo(
    () => ({
      type: urlState.type,
      categoryId: urlState.categoryId,
      range: urlState.range,
      startDate: urlState.startDate,
      endDate: urlState.endDate,
      sort: urlState.sort,
      dir: urlState.dir,
      page: urlState.page,
      size: urlState.size,
      search,
    }),
    [
      urlState.type,
      urlState.categoryId,
      urlState.range,
      urlState.startDate,
      urlState.endDate,
      urlState.sort,
      urlState.dir,
      urlState.page,
      urlState.size,
      search,
    ]
  );

  const hasActiveFilters = useMemo(
    () =>
      search.trim().length > 0 ||
      urlState.type !== DEFAULT_URL_QUERY_STATE.type ||
      urlState.categoryId !== '' ||
      urlState.range !== DEFAULT_URL_QUERY_STATE.range,
    [search, urlState.type, urlState.categoryId, urlState.range]
  );

  return useMemo(
    () => ({
      query,
      hasActiveFilters,
      setSearch,
      updateUrlQuery,
      clearAllFilters,
    }),
    [query, hasActiveFilters, setSearch, updateUrlQuery, clearAllFilters]
  );
}
