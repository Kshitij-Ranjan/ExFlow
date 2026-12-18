import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CurrencyCode,
  DashboardSummaryView,
  NavigationRoute,
} from '../../types/dashboard';
import type {
  CategoryRecord,
  CreateCategoryInput,
  CreateTransactionInput,
} from '../../types/transactions';
import { categoryService } from '../../services/categoryService';
import { dashboardApi } from '../../services/dashboardService';
import {
  mapDashboardApiError,
  mapDashboardSummaryDtoToView,
} from '../../services/dashboardAdapter';
import { transactionApi } from '../../services/transactionService';
import {
  mapCategoryResponseToRecord,
  mapCreateCategoryInputToRequest,
  mapUpsertInputToApiRequest,
} from '../../services/transactionsAdapter';
import { formatShortDate } from '../../utils/currency';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CloseIcon,
} from '../../components/Icons';
import { TransactionFormDrawer } from '../transactions/components/TransactionFormDrawer';
import { WelcomeSection } from './components/WelcomeSection';
import { WelcomeFinancialSummary } from './components/WelcomeFinancialSummary';

const WORKSPACE_STARTING_POINTS: Array<{
  route: Exclude<NavigationRoute, 'dashboard' | 'settings'>;
  title: string;
  subtitle: string;
}> = [
  {
    route: 'transactions',
    title: 'Transactions',
    subtitle: 'Record, search, and manage business income and expenses',
  },
  {
    route: 'analytics',
    title: 'Expense Analytics',
    subtitle: 'Review spending trends and category breakdowns',
  },
  {
    route: 'receivables-payables',
    title: 'Receivables & Payables',
    subtitle: 'Track customer invoices, supplier bills, and due dates',
  },
];

function isAbortFailure(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

interface DashboardPageProps {
  displayCurrency: CurrencyCode;
  onNavigate: (route: NavigationRoute) => void;
  workspaceKey?: string;
}

export function DashboardPage({
  displayCurrency,
  onNavigate,
  workspaceKey,
}: DashboardPageProps) {
  const [summary, setSummary] = useState<DashboardSummaryView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Real Transaction creation drawer state (lazily loads categories on open)
  const [addDrawerOpen, setAddDrawerOpen] = useState(false);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);

  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const summaryAbortRef = useRef<AbortController | null>(null);
  const categoryAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestSeqRef.current += 1;
      summaryAbortRef.current?.abort();
      categoryAbortRef.current?.abort();
      setSummary(null);
      setCategories([]);
    };
  }, []);

  // Ensure owner/workspace changes immediately clear previous in-memory dashboard state
  useEffect(() => {
    setSummary(null);
    setCategories([]);
    setError(null);
    setStatusMessage(null);
    setAddDrawerOpen(false);
  }, [workspaceKey]);

  const loadSummary = useCallback(async () => {
    summaryAbortRef.current?.abort();
    const controller = new AbortController();
    summaryAbortRef.current = controller;

    const requestId = ++requestSeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const dto = await dashboardApi.getSummary(displayCurrency, controller.signal);
      if (
        !isMountedRef.current ||
        controller.signal.aborted ||
        requestId !== requestSeqRef.current
      ) {
        return;
      }
      setSummary(mapDashboardSummaryDtoToView(dto));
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
      const mapped = mapDashboardApiError(err);
      setError(mapped.message);
      setLoading(false);
    }
  }, [displayCurrency]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, workspaceKey]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const loadCategories = useCallback(async () => {
    categoryAbortRef.current?.abort();
    const controller = new AbortController();
    categoryAbortRef.current = controller;

    setCategoriesLoading(true);
    try {
      const list = await categoryService.listCategories(undefined, controller.signal);
      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }
      setCategories(list.map(mapCategoryResponseToRecord));
    } finally {
      if (isMountedRef.current && !controller.signal.aborted) {
        setCategoriesLoading(false);
      }
    }
  }, []);

  const handleOpenAddTransaction = () => {
    setAddDrawerOpen(true);
    if (categories.length === 0) {
      void loadCategories().catch(() => {
        // Handled cleanly inside TransactionFormDrawer if empty
      });
    }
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

  const handleSubmitTransaction = async (payload: CreateTransactionInput) => {
    const baseCurrency = summary?.baseCurrency ?? 'INR';
    const request = mapUpsertInputToApiRequest(payload, baseCurrency);
    await transactionApi.createTransaction(request);
    setStatusMessage('Transaction recorded in your ledger.');
    await loadSummary();
  };

  if (loading && !summary) {
    return (
      <div
        data-testid="dashboard-loading-state"
        aria-busy="true"
        aria-label="Loading dashboard overview"
        className="mx-auto max-w-[680px] space-y-12 py-6 sm:py-10"
      >
        <div className="space-y-4">
          <div className="h-4 w-48 rounded-full animate-pulse" style={{ backgroundColor: 'var(--glass-secondary-bg)' }} />
          <div className="h-14 w-64 rounded-2xl animate-pulse" style={{ backgroundColor: 'var(--glass-secondary-bg)' }} />
          <div className="h-16 w-80 rounded-2xl animate-pulse" style={{ backgroundColor: 'var(--glass-secondary-bg)' }} />
        </div>
        <div className="glass-primary h-48 animate-pulse p-7 sm:p-10" />
        <div className="glass-secondary h-36 animate-pulse px-6 py-6 sm:px-8 sm:py-7" />
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="mx-auto max-w-[680px] space-y-10 py-6 sm:py-10">
        <section
          role="alert"
          data-testid="dashboard-error-banner"
          className="glass-primary p-7 sm:p-10 space-y-5"
        >
          <div className="flex items-start gap-3">
            <AlertCircleIcon
              className="h-5 w-5 shrink-0 mt-0.5"
              style={{ color: 'var(--expense-fg)' }}
            />
            <div className="space-y-1.5">
              <h1
                className="text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Unable to load dashboard summary
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {error}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void loadSummary()}
              data-testid="dashboard-retry-btn"
              className="glass-cta px-4 py-2 text-sm font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="glass-control px-4 py-2 text-sm font-medium cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Open Transactions
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  return (
    <div className="mx-auto max-w-[680px] space-y-14 sm:space-y-16 py-6 sm:py-10">
      {statusMessage && (
        <div
          role="status"
          data-testid="dashboard-status-banner"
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

      {error && (
        <div
          role="alert"
          data-testid="dashboard-error-banner"
          className="glass-secondary flex items-center justify-between gap-3 px-4 py-3 text-xs"
          style={{ color: 'var(--expense-fg)' }}
        >
          <div className="flex items-center gap-2">
            <AlertCircleIcon className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadSummary()}
            data-testid="dashboard-retry-btn"
            className="glass-control px-3 py-1 text-xs font-medium shrink-0 cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            Retry
          </button>
        </div>
      )}

      {/* A. Vertical Two-Line Editorial Welcome Section */}
      <WelcomeSection
        ownerName={summary.ownerName}
        businessName={summary.businessName}
        onAddTransaction={handleOpenAddTransaction}
      />

      {/* B. Vertically Stacked Financial Summary (Current Balance -> Total Expenses) */}
      <WelcomeFinancialSummary
        calculatedBalanceBase={summary.calculatedBalanceBase}
        currentMonthExpensesBase={summary.currentMonthExpensesBase}
        currentMonthLabel={summary.currentMonthLabel}
        baseCurrency={summary.baseCurrency}
        displayCurrency={displayCurrency}
        displayResolution={summary.displayResolution}
        displayAmounts={summary.displayAmounts}
        balanceVisible={balanceVisible}
        onToggleBalanceVisibility={() => setBalanceVisible((visible) => !visible)}
      />

      {/* D. Vertical Liquid Glass Workspace Shortcuts */}
      <section aria-label="Workspace modules" className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2
            className="text-xs font-semibold uppercase tracking-[0.09em]"
            style={{ color: 'var(--text-secondary)' }}
          >
            Workspace
          </h2>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {summary.businessType} · Base currency {summary.baseCurrency}
          </span>
        </div>

        <div className="flex flex-col space-y-3.5">
          {WORKSPACE_STARTING_POINTS.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              className="glass-secondary glass-interactive group flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {item.subtitle}
                </p>
              </div>

              <ArrowRightIcon
                className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                style={{ color: 'var(--brand-primary)' }}
              />
            </button>
          ))}
        </div>
      </section>

      {/* Authoritative Balance Cutoff Notice */}
      <p className="px-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Showing stored {summary.baseCurrency} records for {summary.businessName}. Calculated balance includes transactions dated after your opening balance ({formatShortDate(summary.openingBalanceAsOfDate)}).
      </p>

      {/* Real Transaction Entry Drawer */}
      <TransactionFormDrawer
        open={addDrawerOpen}
        mode="create"
        baseCurrency={summary.baseCurrency}
        openingBalanceAsOfDate={summary.openingBalanceAsOfDate}
        initialTransaction={null}
        categories={categories}
        categoriesLoading={categoriesLoading}
        onClose={() => setAddDrawerOpen(false)}
        onSubmitTransaction={handleSubmitTransaction}
        onCreateCategory={handleCreateCategory}
      />
    </div>
  );
}
