import { useCallback, useEffect, useRef, useState } from 'react';
import type { CurrencyCode, TransactionType } from '../../types/dashboard';
import type {
  CategoryRecord,
  CreateCategoryInput,
  CreateTransactionInput,
  DateRangePreset,
  LedgerTransaction,
  PageSizeOption,
  PaymentObligationLink,
  TransactionPageResult,
  TransactionSortField,
} from '../../types/transactions';
import { categoryService } from '../../services/categoryService';
import { transactionApi } from '../../services/transactionService';
import {
  mapCategoryResponseToRecord,
  mapCreateCategoryInputToRequest,
  mapFilterQueryToApiParams,
  mapTransactionApiError,
  mapTransactionDetailDtoToLedger,
  mapTransactionPageDtoToResult,
  mapUpsertInputToApiRequest,
} from '../../services/transactionsAdapter';
import { useTransactionQueryState } from '../../hooks/useTransactionQueryState';
import { AlertCircleIcon, CheckCircleIcon, CloseIcon } from '../../components/Icons';
import { TransactionsHeader } from './components/TransactionsHeader';
import { TransactionsSummaryStrip } from './components/TransactionsSummaryStrip';
import { TransactionControlsToolbar } from './components/TransactionControlsToolbar';
import { TransactionTable } from './components/TransactionTable';
import { TransactionCardList } from './components/TransactionCardList';
import { TransactionPagination } from './components/TransactionPagination';
import { TransactionFormDrawer } from './components/TransactionFormDrawer';
import { TransactionDetailDrawer } from './components/TransactionDetailDrawer';
import { DeleteTransactionModal } from './components/DeleteTransactionModal';

interface TransactionsPageProps {
  baseCurrency: CurrencyCode;
  displayCurrency: CurrencyCode;
  onNavigateToObligation?: (link: PaymentObligationLink) => void;
}

function isAbortFailure(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

export function TransactionsPage({
  baseCurrency,
  displayCurrency,
  onNavigateToObligation,
}: TransactionsPageProps) {
  const {
    query,
    hasActiveFilters,
    setSearch,
    updateUrlQuery,
    clearAllFilters,
  } = useTransactionQueryState();

  const [ledgerResult, setLedgerResult] = useState<TransactionPageResult | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Interactive drawers and confirmation dialog state
  const [formDrawerState, setFormDrawerState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target: LedgerTransaction | null;
    loadingDetail: boolean;
  }>({ open: false, mode: 'create', target: null, loadingDetail: false });

  const [detailTarget, setDetailTarget] = useState<LedgerTransaction | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<LedgerTransaction | null>(null);

  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const ledgerAbortRef = useRef<AbortController | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const categoryAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestSeqRef.current += 1;
      ledgerAbortRef.current?.abort();
      detailAbortRef.current?.abort();
      categoryAbortRef.current?.abort();
    };
  }, []);

  const loadCategories = useCallback(async () => {
    categoryAbortRef.current?.abort();
    const controller = new AbortController();
    categoryAbortRef.current = controller;

    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const list = await categoryService.listCategories(undefined, controller.signal);
      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }
      setCategories(list.map(mapCategoryResponseToRecord));
      setCategoriesLoading(false);
    } catch (err) {
      if (isAbortFailure(err) || !isMountedRef.current || controller.signal.aborted) {
        return;
      }
      setCategoriesError(
        mapTransactionApiError(err, 'Unable to load transaction categories.').message
      );
      setCategoriesLoading(false);
    }
  }, []);

  const loadLedger = useCallback(async () => {
    // Do not fire incomplete custom date range calls; toolbar shows clear inline guidance
    if (query.range === 'custom' && (!query.startDate || !query.endDate)) {
      ledgerAbortRef.current?.abort();
      setLoading(false);
      setLoadError(null);
      return;
    }

    if (query.range === 'custom' && query.startDate > query.endDate) {
      ledgerAbortRef.current?.abort();
      setLoading(false);
      setLoadError('Custom range start date cannot be after end date.');
      return;
    }

    ledgerAbortRef.current?.abort();
    const controller = new AbortController();
    ledgerAbortRef.current = controller;

    const requestId = ++requestSeqRef.current;
    setLoading(true);
    setLoadError(null);

    try {
      const apiParams = mapFilterQueryToApiParams(query, displayCurrency);
      const response = await transactionApi.listTransactions(apiParams, controller.signal);

      if (
        !isMountedRef.current ||
        controller.signal.aborted ||
        requestId !== requestSeqRef.current
      ) {
        return;
      }

      const mapped = mapTransactionPageDtoToResult(response, query.range);

      // Guard against page overflow after delete/filter narrowing
      if (mapped.totalPages > 0 && query.page > mapped.totalPages) {
        updateUrlQuery({ page: mapped.totalPages });
        return;
      }

      setLedgerResult(mapped);
      setLoading(false);
    } catch (err) {
      if (
        isAbortFailure(err) ||
        !isMountedRef.current ||
        controller.signal.aborted ||
        requestId !== requestSeqRef.current
      ) {
        return;
      }
      setLoadError(mapTransactionApiError(err, 'Unable to load transactions.').message);
      setLoading(false);
    }
  }, [query, displayCurrency, updateUrlQuery]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  // Auto-dismiss transient success feedback banner
  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const handleTypeChange = (nextType: 'ALL' | TransactionType) => {
    updateUrlQuery({ type: nextType, categoryId: '' }, { resetPage: true });
  };

  const handleCategoryChange = (categoryId: string) => {
    updateUrlQuery({ categoryId }, { resetPage: true });
  };

  const handleRangeChange = (range: DateRangePreset) => {
    updateUrlQuery({ range }, { resetPage: true });
  };

  const handleCustomDatesChange = (startDate: string, endDate: string) => {
    updateUrlQuery({ range: 'custom', startDate, endDate }, { resetPage: true });
  };

  const handleSortChange = (sort: TransactionSortField) => {
    updateUrlQuery({ sort }, { resetPage: true });
  };

  const handleSortDirToggle = () => {
    updateUrlQuery(
      { dir: query.dir === 'desc' ? 'asc' : 'desc' },
      { resetPage: true }
    );
  };

  const handlePageChange = (page: number) => {
    updateUrlQuery({ page });
  };

  const handlePageSizeChange = (size: PageSizeOption) => {
    updateUrlQuery({ size }, { resetPage: true });
  };

  const handleInspect = useCallback(
    async (tx: LedgerTransaction) => {
      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;

      setDetailTarget(tx);
      setDetailLoading(true);
      setDetailError(null);

      try {
        const detail = await transactionApi.getTransaction(
          tx.id,
          displayCurrency,
          controller.signal
        );
        if (!isMountedRef.current || controller.signal.aborted) {
          return;
        }
        setDetailTarget(mapTransactionDetailDtoToLedger(detail));
        setDetailLoading(false);
      } catch (err) {
        if (isAbortFailure(err) || !isMountedRef.current || controller.signal.aborted) {
          return;
        }
        setDetailError(
          mapTransactionApiError(err, 'Unable to refresh full transaction details.').message
        );
        setDetailLoading(false);
      }
    },
    [displayCurrency]
  );

  const handleOpenCreate = () => {
    setFormDrawerState({ open: true, mode: 'create', target: null, loadingDetail: false });
  };

  const handleOpenEdit = async (tx: LedgerTransaction) => {
    if (tx.isPaymentLinked || tx.originType !== 'DIRECT') return;
    detailAbortRef.current?.abort();
    setDetailTarget(null);
    setFormDrawerState({ open: true, mode: 'edit', target: tx, loadingDetail: true });

    try {
      const fresh = await transactionApi.getTransaction(tx.id, displayCurrency);
      if (!isMountedRef.current) return;
      const mapped = mapTransactionDetailDtoToLedger(fresh);
      setFormDrawerState((prev) =>
        prev.open && prev.mode === 'edit' && prev.target?.id === tx.id
          ? { ...prev, target: mapped, loadingDetail: false }
          : prev
      );
    } catch {
      if (!isMountedRef.current) return;
      setFormDrawerState((prev) => ({ ...prev, loadingDetail: false }));
    }
  };

  const handleOpenDelete = (tx: LedgerTransaction) => {
    if (tx.isPaymentLinked || tx.originType !== 'DIRECT') return;
    setDeleteTarget(tx);
  };

  const handleSubmitTransaction = async (
    payload: CreateTransactionInput,
    editId?: string
  ) => {
    const request = mapUpsertInputToApiRequest(payload, baseCurrency);
    if (editId) {
      await transactionApi.updateTransaction(editId, request);
      setStatusMessage('Transaction updated.');
    } else {
      await transactionApi.createTransaction(request);
      setStatusMessage('Transaction saved to your ledger.');
    }
    await loadLedger();
  };

  const handleCreateCategory = async (input: CreateCategoryInput) => {
    const createdDto = await categoryService.createCategory(
      mapCreateCategoryInputToRequest(input)
    );
    const created = mapCategoryResponseToRecord(createdDto);
    await loadCategories();
    setStatusMessage(`Category "${created.name}" created.`);
    return created;
  };

  const handleConfirmDelete = async (id: string) => {
    await transactionApi.deleteTransaction(id);
    if (detailTarget?.id === id) {
      setDetailTarget(null);
    }
    setStatusMessage('Transaction removed from your ledger.');
    await loadLedger();
  };

  const items = ledgerResult?.items ?? [];

  return (
    <div className="mx-auto max-w-[1120px] space-y-6 py-4 sm:py-6">
      <TransactionsHeader
        totalFilteredCount={ledgerResult?.totalFilteredCount ?? 0}
        totalWorkspaceCount={ledgerResult?.totalWorkspaceCount ?? 0}
        hasActiveFilters={hasActiveFilters}
        onAddTransaction={handleOpenCreate}
      />

      {statusMessage && (
        <div
          role="status"
          data-testid="tx-status-banner"
          className="glass-secondary flex items-center justify-between gap-3 px-4 py-2.5 text-xs font-medium"
          style={{ color: 'var(--income-fg)' }}
        >
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss notification"
            className="rounded-md p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {categoriesError && (
        <div
          role="alert"
          data-testid="tx-categories-error-banner"
          className="glass-secondary flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
          style={{ color: 'var(--expense-fg)' }}
        >
          <div className="flex items-center gap-2">
            <AlertCircleIcon className="h-4 w-4 shrink-0" />
            <span>{categoriesError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadCategories()}
            className="glass-control px-3 py-1 text-xs font-medium shrink-0 cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            Retry Categories
          </button>
        </div>
      )}

      <TransactionsSummaryStrip
        summary={ledgerResult?.summary ?? null}
        displayCurrency={displayCurrency}
        loading={loading}
      />

      <TransactionControlsToolbar
        query={query}
        categories={categories}
        hasActiveFilters={hasActiveFilters}
        onSearchChange={setSearch}
        onTypeChange={handleTypeChange}
        onCategoryChange={handleCategoryChange}
        onRangeChange={handleRangeChange}
        onCustomDatesChange={handleCustomDatesChange}
        onSortChange={handleSortChange}
        onSortDirToggle={handleSortDirToggle}
        onClearFilters={clearAllFilters}
      />

      <TransactionTable
        items={items}
        displayCurrency={displayCurrency}
        baseCurrency={baseCurrency}
        loading={loading}
        error={loadError}
        hasActiveFilters={hasActiveFilters}
        totalWorkspaceCount={ledgerResult?.totalWorkspaceCount ?? 0}
        onInspect={(tx) => void handleInspect(tx)}
        onEdit={(tx) => void handleOpenEdit(tx)}
        onDelete={handleOpenDelete}
        onRetry={() => void loadLedger()}
        onClearFilters={clearAllFilters}
        onAddTransaction={handleOpenCreate}
      />

      {!loadError && (
        <TransactionCardList
          items={items}
          displayCurrency={displayCurrency}
          baseCurrency={baseCurrency}
          onInspect={(tx) => void handleInspect(tx)}
          onEdit={(tx) => void handleOpenEdit(tx)}
          onDelete={handleOpenDelete}
        />
      )}

      {ledgerResult && !loadError && (
        <TransactionPagination
          page={ledgerResult.page}
          size={ledgerResult.size}
          totalPages={ledgerResult.totalPages}
          totalFilteredCount={ledgerResult.totalFilteredCount}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      <p className="px-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Stored ledger amounts remain anchored to {baseCurrency} using fixed decimal arithmetic. Entries dated on or before your opening balance date are preserved as historical records and excluded from current balance totals.
      </p>

      <TransactionFormDrawer
        open={formDrawerState.open}
        mode={formDrawerState.mode}
        baseCurrency={baseCurrency}
        openingBalanceAsOfDate={ledgerResult?.summary.openingBalanceAsOfDate ?? null}
        initialTransaction={formDrawerState.target}
        categories={categories}
        categoriesLoading={categoriesLoading}
        loadingDetail={formDrawerState.loadingDetail}
        onClose={() =>
          setFormDrawerState({ open: false, mode: 'create', target: null, loadingDetail: false })
        }
        onSubmitTransaction={handleSubmitTransaction}
        onCreateCategory={handleCreateCategory}
      />

      <TransactionDetailDrawer
        transaction={detailTarget}
        displayCurrency={displayCurrency}
        loadingDetail={detailLoading}
        detailError={detailError}
        onRetryDetail={() => {
          if (detailTarget) void handleInspect(detailTarget);
        }}
        onClose={() => {
          detailAbortRef.current?.abort();
          setDetailTarget(null);
          setDetailLoading(false);
          setDetailError(null);
        }}
        onEdit={(tx) => void handleOpenEdit(tx)}
        onDelete={handleOpenDelete}
        onNavigateToObligation={onNavigateToObligation}
      />

      <DeleteTransactionModal
        transaction={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirmDelete={handleConfirmDelete}
      />
    </div>
  );
}
