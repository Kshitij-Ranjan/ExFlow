import { useState } from 'react';
import { CheckCircleIcon, CloseIcon, PlusIcon } from '../../components/Icons';
import type { CurrencyCode } from '../../types/dashboard';
import type { PaymentObligationLink } from '../../types/transactions';
import { ObligationsFilterBar } from './components/ObligationsFilterBar';
import { ObligationDetailDrawer } from './components/ObligationDetailDrawer';
import { ObligationFormDrawer } from './components/ObligationFormDrawer';
import { ObligationsSummaryStrip } from './components/ObligationsSummaryStrip';
import { ObligationsTableAndCards } from './components/ObligationsTableAndCards';
import { RecordPaymentDrawer } from './components/RecordPaymentDrawer';
import { useObligationsData } from './hooks/useObligationsData';
import type { ObligationDetailView, ObligationItemView } from './types/obligations';

interface ReceivablesPayablesPageProps {
  baseCurrency: CurrencyCode;
  displayCurrency: CurrencyCode;
  workspaceKey?: string;
  initialLink?: PaymentObligationLink | null;
  onConsumeInitialLink?: () => void;
  onNavigateToTransactions?: () => void;
}

export function ReceivablesPayablesPage({
  baseCurrency,
  displayCurrency,
  workspaceKey,
  initialLink,
  onConsumeInitialLink,
  onNavigateToTransactions,
}: ReceivablesPayablesPageProps) {
  const {
    activeTab,
    switchTab,
    filter,
    updateFilter,
    clearFilters,
    pageData,
    loading,
    error,
    reload,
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
  } = useObligationsData({
    displayCurrency,
    workspaceKey,
    initialLink,
    onConsumeInitialLink,
  });

  const [formState, setFormState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target: ObligationDetailView | null;
  }>({ open: false, mode: 'create', target: null });

  const [paymentTarget, setPaymentTarget] = useState<ObligationItemView | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const isReceivable = activeTab === 'RECEIVABLE';
  const hasActiveFilters =
    filter.search.trim().length > 0 ||
    filter.status !== 'ALL' ||
    filter.overdueOnly ||
    filter.range !== 'all_time';

  return (
    <div data-testid="receivables-payables-page" className="space-y-6 pb-8">
      {/* Page Header & Tab Switcher */}
      <header className="glass-primary p-5 sm:p-7 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.11em]"
              style={{ color: 'var(--brand-primary)' }}
            >
              Credit Obligations & Settlement Tracking
            </p>
            <h1
              className="text-2xl sm:text-3xl font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Receivables &amp; Payables
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Track unpaid customer receivables and supplier payables. Cash balances move only when
              partial or full settlement payments are recorded.
            </p>
          </div>

          <button
            type="button"
            data-testid="create-obligation-btn"
            onClick={() => setFormState({ open: true, mode: 'create', target: null })}
            className="glass-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white cursor-pointer self-start"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            <PlusIcon className="h-4 w-4" />
            <span>{isReceivable ? 'New Receivable' : 'New Payable'}</span>
          </button>
        </div>

        {/* Clean Two-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Obligation type views"
          className="inline-flex rounded-2xl border p-1 gap-1"
          style={{
            backgroundColor: 'var(--glass-secondary-bg)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={isReceivable}
            data-testid="tab-receivables"
            onClick={() => switchTab('RECEIVABLE')}
            className="rounded-xl px-4 py-2 text-sm font-medium transition-all cursor-pointer"
            style={{
              backgroundColor: isReceivable ? 'var(--brand-cta)' : 'transparent',
              color: isReceivable ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            Receivables (Money Owed to You)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isReceivable}
            data-testid="tab-payables"
            onClick={() => switchTab('PAYABLE')}
            className="rounded-xl px-4 py-2 text-sm font-medium transition-all cursor-pointer"
            style={{
              backgroundColor: !isReceivable ? 'var(--brand-cta)' : 'transparent',
              color: !isReceivable ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            Payables (Money You Owe)
          </button>
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          data-testid="obligations-status-banner"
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
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <ObligationsSummaryStrip
        summary={pageData?.summary ?? null}
        displayCurrency={displayCurrency}
        loading={loading}
      />

      <ObligationsFilterBar
        obligationType={activeTab}
        filter={filter}
        onUpdate={(patch) => updateFilter(patch, true)}
        onClear={clearFilters}
      />

      <ObligationsTableAndCards
        obligationType={activeTab}
        pageData={pageData}
        loading={loading}
        error={error}
        hasActiveFilters={hasActiveFilters}
        onInspect={(item) => void openDetail(activeTab, item.id)}
        onRecordPayment={(item) => setPaymentTarget(item)}
        onPageChange={(page) => updateFilter({ page }, false)}
        onPageSizeChange={(size) => updateFilter({ size }, true)}
        onRetry={() => void reload()}
        onClearFilters={clearFilters}
        onCreate={() => setFormState({ open: true, mode: 'create', target: null })}
      />

      <ObligationFormDrawer
        open={formState.open}
        mode={formState.mode}
        obligationType={activeTab}
        baseCurrency={baseCurrency}
        initialTarget={formState.target}
        onClose={() => setFormState({ open: false, mode: 'create', target: null })}
        onSubmitCreate={async (payload) => {
          const created = await createObligation(activeTab, payload);
          setStatusMessage(
            `${isReceivable ? 'Receivable' : 'Payable'} "${created.counterpartyName}" created (${created.currency} ${created.originalAmount}). Balance unchanged until settlement.`
          );
        }}
        onSubmitUpdate={async (id, payload) => {
          await updateObligation(activeTab, id, payload);
          setStatusMessage(`${isReceivable ? 'Receivable' : 'Payable'} details updated.`);
        }}
      />

      <RecordPaymentDrawer
        open={paymentTarget !== null}
        obligation={paymentTarget}
        baseCurrency={baseCurrency}
        categories={categories}
        onClose={() => setPaymentTarget(null)}
        onSubmitPayment={async (id, payload) => {
          const updated = await recordPayment(activeTab, id, payload);
          setStatusMessage(
            `Recorded ${updated.currency} settlement (${updated.status}). Linked ledger transaction created.`
          );
        }}
      />

      <ObligationDetailDrawer
        detail={detail}
        loading={detailLoading}
        error={detailError}
        categories={categories}
        onClose={closeDetail}
        onEdit={(d) => setFormState({ open: true, mode: 'edit', target: d })}
        onOpenRecordPayment={(d) =>
          setPaymentTarget({
            id: d.id,
            obligationType: d.obligationType,
            counterpartyName: d.counterpartyName,
            description: d.description,
            referenceNumber: d.referenceNumber,
            originalAmount: d.originalAmount,
            settledAmount: d.settledAmount,
            outstandingAmount: d.outstandingAmount,
            currency: d.currency,
            issueDate: d.issueDate,
            dueDate: d.dueDate,
            status: d.status,
            overdue: d.overdue,
            paymentCount: d.payments.length,
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          })
        }
        onReversePayment={async (obligationId, paymentId, payload) => {
          await reversePayment(activeTab, obligationId, paymentId, payload);
          setStatusMessage('Settlement reversed with audit entry and offsetting ledger transaction.');
        }}
        onCancelObligation={async (obligationId, reason) => {
          await cancelObligation(activeTab, obligationId, { cancellationReason: reason ?? null });
          setStatusMessage('Obligation cancelled permanently.');
        }}
        onNavigateToTransactions={onNavigateToTransactions}
      />
    </div>
  );
}
