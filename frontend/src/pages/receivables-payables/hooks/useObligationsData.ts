import { useCallback, useEffect, useRef, useState } from 'react';
import { categoryService } from '../../../services/categoryService';
import type {
  CancelObligationRequest,
  CreateObligationRequest,
  ObligationFilterStatus,
  ObligationSortField,
  RecordObligationPaymentRequest,
  ReverseObligationPaymentRequest,
  SourceObligationType,
  UpdateObligationRequest,
} from '../../../services/apiTypes';
import { obligationApi } from '../../../services/obligationService';
import { mapCategoryResponseToRecord } from '../../../services/transactionsAdapter';
import type { CurrencyCode } from '../../../types/dashboard';
import type {
  CategoryRecord,
  DateRangePreset,
  PageSizeOption,
  PaymentObligationLink,
  SortDirection,
} from '../../../types/transactions';
import {
  mapDetailDtoToView,
  mapObligationApiError,
  mapObligationFilterToParams,
  mapPageDtoToView,
} from '../adapters/obligationsAdapter';
import type {
  ObligationDetailView,
  ObligationFilterState,
  ObligationPageView,
} from '../types/obligations';

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

const DEFAULT_FILTER: ObligationFilterState = {
  search: '',
  status: 'ALL',
  overdueOnly: false,
  range: 'all_time',
  startDate: '',
  endDate: '',
  sort: 'dueDate',
  dir: 'asc',
  page: 1,
  size: 20,
};

export interface UseObligationsDataOptions {
  readonly displayCurrency: CurrencyCode;
  readonly workspaceKey?: string;
  readonly initialLink?: PaymentObligationLink | null;
  readonly onConsumeInitialLink?: () => void;
}

export function useObligationsData({
  displayCurrency,
  workspaceKey,
  initialLink,
  onConsumeInitialLink,
}: UseObligationsDataOptions) {
  const [activeTab, setActiveTab] = useState<SourceObligationType>(
    () => initialLink?.obligationType ?? 'RECEIVABLE'
  );
  const [filter, setFilter] = useState<ObligationFilterState>(DEFAULT_FILTER);

  const [pageData, setPageData] = useState<ObligationPageView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [detail, setDetail] = useState<ObligationDetailView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const listAbortRef = useRef<AbortController | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestSeqRef.current += 1;
      listAbortRef.current?.abort();
      detailAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    setPageData(null);
    setDetail(null);
    setError(null);
    setFilter(DEFAULT_FILTER);
  }, [workspaceKey]);

  const loadCategories = useCallback(async () => {
    try {
      const dtos = await categoryService.listCategories();
      if (isMountedRef.current) {
        setCategories(dtos.map(mapCategoryResponseToRecord));
      }
    } catch {
      // Categories are optional fallback-assisted during settlement; ignore background load failure cleanly
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories, workspaceKey]);

  const loadPage = useCallback(async () => {
    if (filter.range === 'custom' && (!filter.startDate || !filter.endDate)) {
      listAbortRef.current?.abort();
      setLoading(false);
      setError(null);
      return;
    }
    if (filter.range === 'custom' && filter.startDate > filter.endDate) {
      listAbortRef.current?.abort();
      setLoading(false);
      setError('Custom range start date cannot be later than end date.');
      return;
    }

    listAbortRef.current?.abort();
    const controller = new AbortController();
    listAbortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    setLoading(true);
    setError(null);

    try {
      const params = mapObligationFilterToParams(filter, displayCurrency);
      const dto = await obligationApi.listObligations(activeTab, params, controller.signal);
      if (!isMountedRef.current || controller.signal.aborted || reqId !== requestSeqRef.current) {
        return;
      }
      const mapped = mapPageDtoToView(dto);
      if (mapped.totalPages > 0 && filter.page > mapped.totalPages) {
        setFilter((curr) => ({ ...curr, page: mapped.totalPages }));
        return;
      }
      setPageData(mapped);
      setLoading(false);
    } catch (err) {
      if (
        isAbortError(err) ||
        !isMountedRef.current ||
        controller.signal.aborted ||
        reqId !== requestSeqRef.current
      ) {
        return;
      }
      setError(mapObligationApiError(err, 'Unable to load obligations right now.').message);
      setLoading(false);
    }
  }, [activeTab, displayCurrency, filter]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const openDetail = useCallback(
    async (type: SourceObligationType, id: string) => {
      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      setDetailLoading(true);
      setDetailError(null);
      try {
        const dto = await obligationApi.getDetail(type, id, displayCurrency, controller.signal);
        if (!isMountedRef.current || controller.signal.aborted) return;
        setDetail(mapDetailDtoToView(dto));
        setDetailLoading(false);
      } catch (err) {
        if (isAbortError(err) || !isMountedRef.current || controller.signal.aborted) return;
        setDetailError(mapObligationApiError(err, 'Unable to load obligation details.').message);
        setDetailLoading(false);
      }
    },
    [displayCurrency]
  );

  // Honor deep navigation from TransactionDetailDrawer ("View Obligation →")
  useEffect(() => {
    if (!initialLink?.obligationId || !initialLink.obligationType) {
      return;
    }
    setActiveTab(initialLink.obligationType);
    void openDetail(initialLink.obligationType, initialLink.obligationId);
    onConsumeInitialLink?.();
  }, [initialLink, onConsumeInitialLink, openDetail]);

  const switchTab = useCallback((nextTab: SourceObligationType) => {
    setActiveTab((prev) => {
      if (prev === nextTab) return prev;
      setDetail(null);
      setDetailError(null);
      setFilter(DEFAULT_FILTER);
      return nextTab;
    });
  }, []);

  const updateFilter = useCallback(
    (
      patch: Partial<{
        search: string;
        status: ObligationFilterStatus;
        overdueOnly: boolean;
        range: DateRangePreset;
        startDate: string;
        endDate: string;
        sort: ObligationSortField;
        dir: SortDirection;
        page: number;
        size: PageSizeOption;
      }>,
      resetPage = true
    ) => {
      setFilter((curr) => ({
        ...curr,
        ...patch,
        page: resetPage ? 1 : (patch.page ?? curr.page),
      }));
    },
    []
  );

  const clearFilters = useCallback(() => {
    setFilter(DEFAULT_FILTER);
  }, []);

  const createObligation = useCallback(
    async (type: SourceObligationType, payload: CreateObligationRequest) => {
      const created = await obligationApi.createObligation(type, payload);
      const mapped = mapDetailDtoToView(created);
      await loadPage();
      return mapped;
    },
    [loadPage]
  );

  const updateObligation = useCallback(
    async (type: SourceObligationType, id: string, payload: UpdateObligationRequest) => {
      const updated = await obligationApi.updateObligation(type, id, payload);
      const mapped = mapDetailDtoToView(updated);
      setDetail((curr) => (curr && curr.id === mapped.id ? mapped : curr));
      await loadPage();
      return mapped;
    },
    [loadPage]
  );

  const recordPayment = useCallback(
    async (type: SourceObligationType, id: string, payload: RecordObligationPaymentRequest) => {
      const updated = await obligationApi.recordPayment(type, id, payload);
      const mapped = mapDetailDtoToView(updated);
      setDetail(mapped);
      await loadPage();
      return mapped;
    },
    [loadPage]
  );

  const reversePayment = useCallback(
    async (
      type: SourceObligationType,
      id: string,
      paymentId: string,
      payload: ReverseObligationPaymentRequest
    ) => {
      const updated = await obligationApi.reversePayment(type, id, paymentId, payload);
      const mapped = mapDetailDtoToView(updated);
      setDetail(mapped);
      await loadPage();
      return mapped;
    },
    [loadPage]
  );

  const cancelObligation = useCallback(
    async (type: SourceObligationType, id: string, payload?: CancelObligationRequest) => {
      const updated = await obligationApi.cancelObligation(type, id, payload);
      const mapped = mapDetailDtoToView(updated);
      setDetail(mapped);
      await loadPage();
      return mapped;
    },
    [loadPage]
  );

  const closeDetail = useCallback(() => {
    detailAbortRef.current?.abort();
    setDetail(null);
    setDetailLoading(false);
    setDetailError(null);
  }, []);

  return {
    activeTab,
    switchTab,
    filter,
    updateFilter,
    clearFilters,
    pageData,
    loading,
    error,
    reload: loadPage,
    categories,
    detail,
    detailLoading,
    detailError,
    openDetail,
    closeDetail,
    createObligation,
    updateObligation,
    recordPayment,
    reversePayment,
    cancelObligation,
  };
}
