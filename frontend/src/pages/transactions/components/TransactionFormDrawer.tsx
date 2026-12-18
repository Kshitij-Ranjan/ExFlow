import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { IsoCurrencyCode } from '../../../services/apiTypes';
import { mapTransactionApiError } from '../../../services/transactionsAdapter';
import type { CurrencyCode, TransactionType } from '../../../types/dashboard';
import type {
  CategoryRecord,
  CreateCategoryInput,
  CreateTransactionInput,
  LedgerTransaction,
} from '../../../types/transactions';
import { getTodayUtcIso } from '../../../utils/authFormErrors';
import {
  BASE_CURRENCY_OPTIONS,
  FOREIGN_TRANSACTION_CURRENCY_OPTIONS,
  formatMoney,
  formatShortDate,
  getCurrencyMinorUnitDigits,
} from '../../../utils/currency';
import {
  formatFixedDecimal,
  isPositiveDecimal,
  multiplyDecimalMoney,
  parseValidDecimal,
} from '../../../utils/decimal';
import { CloseIcon, PlusIcon } from '../../../components/Icons';

interface TransactionFormDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  baseCurrency: CurrencyCode;
  openingBalanceAsOfDate?: string | null;
  initialTransaction: LedgerTransaction | null;
  categories: CategoryRecord[];
  categoriesLoading?: boolean;
  loadingDetail?: boolean;
  onClose: () => void;
  onSubmitTransaction: (
    payload: CreateTransactionInput,
    editId?: string
  ) => Promise<void>;
  onCreateCategory: (input: CreateCategoryInput) => Promise<CategoryRecord>;
}

export function TransactionFormDrawer({
  open,
  mode,
  baseCurrency,
  openingBalanceAsOfDate = null,
  initialTransaction,
  categories,
  categoriesLoading = false,
  loadingDetail = false,
  onClose,
  onSubmitTransaction,
  onCreateCategory,
}: TransactionFormDrawerProps) {
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(() => getTodayUtcIso());
  const [currency, setCurrency] = useState<IsoCurrencyCode>(baseCurrency);
  const [amountInput, setAmountInput] = useState('');
  const [exchangeRateInput, setExchangeRateInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  // Inline workspace-scoped category creator state
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const isSavingCategoryRef = useRef(false);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  // Hydrate fields whenever drawer opens or target transaction changes
  useEffect(() => {
    if (!open) return;

    setFormError(null);
    setFieldErrors({});
    setCreatingCategory(false);
    setNewCategoryName('');
    setCategoryError(null);
    setIsSubmitting(false);
    isSubmittingRef.current = false;
    isSavingCategoryRef.current = false;

    if (mode === 'edit' && initialTransaction) {
      setType(initialTransaction.type);
      setDescription(initialTransaction.description);
      setCategoryId(initialTransaction.categoryId);
      setDate(initialTransaction.date);
      setCurrency(initialTransaction.originalCurrency);
      setAmountInput(initialTransaction.originalAmount);
      setExchangeRateInput(
        initialTransaction.originalCurrency !== baseCurrency
          ? initialTransaction.exchangeRateToBase
          : ''
      );
    } else {
      const defaultType: TransactionType = 'EXPENSE';
      const firstExpenseCat = categories.find((c) => c.type === defaultType);
      setType(defaultType);
      setDescription('');
      setCategoryId(firstExpenseCat?.id ?? '');
      setDate(getTodayUtcIso());
      setCurrency(baseCurrency);
      setAmountInput('');
      setExchangeRateInput('');
    }
    // Intentionally initialize only when drawer opens / switches record
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, initialTransaction?.id, baseCurrency]);

  // Keep category selection strictly aligned to selected Transaction Type
  useEffect(() => {
    if (!open) return;
    const isValidForType = filteredCategories.some((c) => c.id === categoryId);
    if (!isValidForType) {
      setCategoryId(filteredCategories[0]?.id ?? '');
    }
  }, [open, filteredCategories, categoryId]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  if (!open) {
    return null;
  }

  const todayUtc = getTodayUtcIso();
  const isReadOnlyPaymentLinked = Boolean(
    mode === 'edit' &&
      initialTransaction &&
      (initialTransaction.isPaymentLinked || initialTransaction.originType !== 'DIRECT')
  );

  const isForeign = currency !== baseCurrency;
  const amountScale = getCurrencyMinorUnitDigits(currency);
  const baseScale = getCurrencyMinorUnitDigits(baseCurrency);

  const parsedAmount = parseValidDecimal(amountInput, { maxDecimals: amountScale });
  const parsedRate = isForeign
    ? parseValidDecimal(exchangeRateInput, { maxDecimals: 8 })
    : '1';

  const hasValidAmount = Boolean(parsedAmount && isPositiveDecimal(parsedAmount));
  const hasValidRate = !isForeign || Boolean(parsedRate && isPositiveDecimal(parsedRate, 8));

  const liveBaseAmount =
    hasValidAmount && hasValidRate && parsedAmount && parsedRate
      ? isForeign
        ? multiplyDecimalMoney(parsedAmount, parsedRate, baseScale)
        : formatFixedDecimal(parsedAmount, baseScale)
      : null;

  const isBeforeOpeningCutoff = Boolean(
    openingBalanceAsOfDate && date && date <= openingBalanceAsOfDate
  );

  const selectedCategory = filteredCategories.find((c) => c.id === categoryId);

  const handleSaveNewCategory = async () => {
    if (isSavingCategoryRef.current || isSavingCategory) return;
    setCategoryError(null);
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError('Enter a category name.');
      return;
    }
    if (trimmed.length > 60) {
      setCategoryError('Category name must be 60 characters or fewer.');
      return;
    }

    isSavingCategoryRef.current = true;
    setIsSavingCategory(true);
    try {
      const created = await onCreateCategory({
        name: trimmed,
        type,
      });
      setCategoryId(created.id);
      setNewCategoryName('');
      setCreatingCategory(false);
    } catch (err) {
      const mapped = mapTransactionApiError(err, 'Could not create category.');
      setCategoryError(mapped.fieldErrors.name ?? mapped.message);
    } finally {
      isSavingCategoryRef.current = false;
      setIsSavingCategory(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmittingRef.current || isSubmitting || isReadOnlyPaymentLinked) return;

    setFormError(null);
    setFieldErrors({});

    if (!description.trim()) {
      setFormError('Enter a transaction description.');
      return;
    }
    if (!categoryId) {
      setFormError(`Select or create a ${type.toLowerCase()} category.`);
      return;
    }
    if (!date) {
      setFormError('Select a transaction date.');
      return;
    }
    if (date > todayUtc) {
      setFormError(`Transaction date cannot be in the future (latest allowed: ${todayUtc}).`);
      return;
    }
    if (!hasValidAmount || !parsedAmount) {
      setFormError(
        amountScale === 0
          ? `Enter a valid whole-number positive amount for ${currency} (0 decimal places).`
          : `Enter a valid positive amount (up to ${amountScale} decimal places for ${currency}).`
      );
      return;
    }
    if (isForeign && (!hasValidRate || !parsedRate)) {
      setFormError(
        `Enter a valid positive exchange rate up to 8 decimals (1 ${currency} = ? ${baseCurrency}).`
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onSubmitTransaction(
        {
          type,
          description: description.trim(),
          categoryId,
          date,
          originalAmount: formatFixedDecimal(parsedAmount, amountScale),
          originalCurrency: currency,
          exchangeRateToBase: isForeign && parsedRate ? parsedRate : undefined,
        },
        mode === 'edit' ? initialTransaction?.id : undefined
      );
      onClose();
    } catch (err) {
      // Preserve form data so owner can correct the error without losing edits
      const mapped = mapTransactionApiError(err, 'Unable to save transaction.');
      setFormError(mapped.message);
      setFieldErrors(mapped.fieldErrors);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const fieldStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  const renderFieldError = (key: string) =>
    fieldErrors[key] ? (
      <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--expense-fg)' }}>
        {fieldErrors[key]}
      </p>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'edit' ? 'Edit transaction' : 'Add transaction'}
      data-testid="tx-form-drawer"
    >
      <div
        className="fixed inset-0 bg-black/45"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
        aria-hidden="true"
      />

      <div className="glass-overlay relative z-10 flex h-full w-full max-w-lg flex-col sm:rounded-l-[24px]">
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              {mode === 'edit' ? 'Edit Transaction' : 'Add Transaction'}
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {mode === 'edit'
                ? 'Update record details in your business ledger'
                : 'Record income or expense in your business ledger'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSubmitting) onClose();
            }}
            aria-label="Close transaction drawer"
            className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-1 flex-col justify-between overflow-y-auto exflow-scroll p-5 space-y-5"
        >
          <div className="space-y-4">
            {loadingDetail && (
              <div
                className="rounded-[10px] border px-3 py-2 text-xs"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-input)',
                  color: 'var(--text-secondary)',
                }}
              >
                Loading latest transaction details...
              </div>
            )}

            {isReadOnlyPaymentLinked && (
              <div
                role="alert"
                className="rounded-[10px] border px-3 py-2.5 text-xs"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--brand-primary)',
                }}
              >
                This transaction is linked to a Receivable/Payable payment settlement and cannot be edited directly.
              </div>
            )}

            {/* Transaction Type Segmented Control */}
            <div>
              <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Transaction Type
              </span>
              <div
                className="grid grid-cols-2 rounded-[11px] border p-1"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {(['EXPENSE', 'INCOME'] as TransactionType[]).map((option) => {
                  const active = type === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={isReadOnlyPaymentLinked}
                      data-testid={`tx-form-type-${option.toLowerCase()}`}
                      onClick={() => {
                        setType(option);
                        setCreatingCategory(false);
                        setCategoryError(null);
                      }}
                      className="rounded-[8px] py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      style={{
                        background: active ? 'var(--glass-primary-bg)' : 'transparent',
                        color: active
                          ? option === 'INCOME'
                            ? 'var(--income-fg)'
                            : 'var(--expense-fg)'
                          : 'var(--text-secondary)',
                      }}
                    >
                      {option === 'INCOME' ? 'Income' : 'Expense'}
                    </button>
                  );
                })}
              </div>
              {renderFieldError('type')}
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="tx-form-description"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                Description
              </label>
              <input
                id="tx-form-description"
                type="text"
                maxLength={255}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isReadOnlyPaymentLinked}
                placeholder="e.g., Supplier carton restock or wholesale dispatch"
                className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] disabled:opacity-60"
                style={fieldStyle}
              />
              {renderFieldError('description')}
            </div>

            {/* Type-Scoped Category + Date */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="tx-form-category"
                    className="block text-xs font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Category ({type === 'INCOME' ? 'Income' : 'Expense'})
                  </label>
                  <button
                    type="button"
                    data-testid="tx-form-new-category-toggle"
                    disabled={isReadOnlyPaymentLinked}
                    onClick={() => {
                      setCreatingCategory((prev) => !prev);
                      setCategoryError(null);
                    }}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium hover:underline cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    <PlusIcon className="h-3 w-3" />
                    <span>{creatingCategory ? 'Cancel' : 'New category'}</span>
                  </button>
                </div>

                <select
                  id="tx-form-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={isReadOnlyPaymentLinked || categoriesLoading}
                  className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer disabled:opacity-60"
                  style={fieldStyle}
                >
                  {categoriesLoading && (
                    <option value="">Loading categories...</option>
                  )}
                  {!categoriesLoading && filteredCategories.length === 0 && (
                    <option value="">No {type.toLowerCase()} categories yet</option>
                  )}
                  {filteredCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {renderFieldError('categoryId')}
              </div>

              <div>
                <label
                  htmlFor="tx-form-date"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Transaction Date
                </label>
                <input
                  id="tx-form-date"
                  type="date"
                  max={todayUtc}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={isReadOnlyPaymentLinked}
                  className="w-full rounded-[11px] border px-3 py-2 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] disabled:opacity-60"
                  style={fieldStyle}
                />
                {renderFieldError('date')}
                {isBeforeOpeningCutoff && openingBalanceAsOfDate && (
                  <p
                    data-testid="tx-form-cutoff-note"
                    className="mt-1 text-[11px] leading-snug"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    On or before opening balance date ({formatShortDate(openingBalanceAsOfDate)}): stored as historical, excluded from current balance.
                  </p>
                )}
              </div>
            </div>

            {/* Inline Workspace & Type-Scoped Category Creation */}
            {creatingCategory && (
              <div
                data-testid="tx-inline-category-box"
                className="glass-secondary p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                    New {type === 'INCOME' ? 'Income' : 'Expense'} Category
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Saved to your business
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    id="tx-new-category-name"
                    type="text"
                    maxLength={60}
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder={`e.g., ${type === 'INCOME' ? 'Trade Rebates' : 'Customs & Duties'}`}
                    className="flex-1 rounded-[10px] border px-3 py-1.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                    style={fieldStyle}
                  />
                  <button
                    type="button"
                    data-testid="tx-save-new-category-btn"
                    onClick={handleSaveNewCategory}
                    disabled={isSavingCategory}
                    className="glass-control px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    {isSavingCategory ? 'Adding...' : 'Add'}
                  </button>
                </div>

                {categoryError && (
                  <p
                    data-testid="tx-inline-category-error"
                    className="text-xs font-medium"
                    style={{ color: 'var(--expense-fg)' }}
                  >
                    {categoryError}
                  </p>
                )}
              </div>
            )}

            {/* Original Currency & Amount */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tx-form-currency"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Transaction Currency
                </label>
                <select
                  id="tx-form-currency"
                  value={currency}
                  disabled={isReadOnlyPaymentLinked}
                  onChange={(e) => {
                    const nextCurrency = e.target.value;
                    setCurrency(nextCurrency);
                    if (nextCurrency === baseCurrency) {
                      setExchangeRateInput('');
                    }
                  }}
                  className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer disabled:opacity-60"
                  style={fieldStyle}
                >
                  <optgroup label="Base & Core Currencies">
                    {BASE_CURRENCY_OPTIONS.map((meta) => (
                      <option key={meta.code} value={meta.code}>
                        {meta.code} — {meta.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Other ISO 4217 Currencies">
                    {FOREIGN_TRANSACTION_CURRENCY_OPTIONS.map((meta) => (
                      <option key={meta.code} value={meta.code}>
                        {meta.code} — {meta.name}
                        {meta.minorUnitDigits !== 2 ? ` (${meta.minorUnitDigits} dec)` : ''}
                      </option>
                    ))}
                  </optgroup>
                </select>
                {renderFieldError('originalCurrency')}
              </div>

              <div>
                <label
                  htmlFor="tx-form-amount"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Original Amount ({currency}
                  {amountScale === 0 ? ' · whole units' : amountScale === 3 ? ' · 3 decimals' : ''})
                </label>
                <input
                  id="tx-form-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  disabled={isReadOnlyPaymentLinked}
                  placeholder={amountScale === 0 ? '0' : amountScale === 3 ? '0.000' : '0.00'}
                  className="w-full rounded-[11px] border px-3 py-2 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] disabled:opacity-60"
                  style={fieldStyle}
                />
                {renderFieldError('originalAmount')}
              </div>
            </div>

            {/* Transaction-Time Exchange Rate (only when foreign currency selected) */}
            {isForeign && (
              <div
                data-testid="tx-foreign-rate-section"
                className="glass-secondary p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="tx-form-exchange-rate"
                    className="block text-xs font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Transaction Exchange Rate (1 {currency} = ? {baseCurrency})
                  </label>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Source: Manual entry
                  </span>
                </div>

                <input
                  id="tx-form-exchange-rate"
                  type="text"
                  inputMode="decimal"
                  value={exchangeRateInput}
                  onChange={(e) => setExchangeRateInput(e.target.value)}
                  disabled={isReadOnlyPaymentLinked}
                  placeholder="Enter exact rate used (up to 8 decimals)"
                  className="w-full rounded-[10px] border px-3 py-2 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] disabled:opacity-60"
                  style={fieldStyle}
                />
                {renderFieldError('exchangeRateToBase')}
              </div>
            )}

            {/* Inline Live Review Summary (.glass-secondary) */}
            <section
              aria-label="Live transaction review summary"
              data-testid="tx-inline-review-summary"
              className="glass-secondary p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-[11px] font-semibold uppercase tracking-[0.08em]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Review Summary
                </h3>
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: type === 'INCOME' ? 'var(--income-fg)' : 'var(--expense-fg)' }}
                >
                  {type === 'INCOME' ? 'Income' : 'Expense'}
                </span>
              </div>

              <dl className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt style={{ color: 'var(--text-secondary)' }}>Category</dt>
                  <dd className="font-medium text-right" style={{ color: 'var(--text-primary)' }}>
                    {selectedCategory?.name ?? 'Not selected'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt style={{ color: 'var(--text-secondary)' }}>Date</dt>
                  <dd className="tabular-nums font-medium" style={{ color: 'var(--text-primary)' }}>
                    {date ? formatShortDate(date) : '—'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt style={{ color: 'var(--text-secondary)' }}>Original Amount</dt>
                  <dd className="tabular-nums font-medium" style={{ color: 'var(--text-primary)' }}>
                    {hasValidAmount && parsedAmount
                      ? `${formatMoney(parsedAmount, currency)} (${currency})`
                      : '—'}
                  </dd>
                </div>

                {isForeign && (
                  <div className="flex items-center justify-between gap-3">
                    <dt style={{ color: 'var(--text-secondary)' }}>Exchange Rate</dt>
                    <dd className="tabular-nums font-medium" style={{ color: 'var(--text-primary)' }}>
                      {hasValidRate && parsedRate
                        ? `1 ${currency} = ${parsedRate} ${baseCurrency}`
                        : 'Enter positive rate'}
                    </dd>
                  </div>
                )}

                <div
                  className="flex items-center justify-between gap-3 pt-2 border-t"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <dt className="font-medium" style={{ color: 'var(--text-primary)' }}>
                    Estimated Base Amount ({baseCurrency})
                  </dt>
                  <dd
                    data-testid="tx-review-base-amount"
                    className="text-sm font-semibold tabular-nums"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {liveBaseAmount ? formatMoney(liveBaseAmount, baseCurrency) : '—'}
                  </dd>
                </div>
              </dl>

              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                The authoritative {baseCurrency} conversion is calculated and stored permanently on save without fluctuating later.
              </p>
            </section>

            {formError && (
              <p
                role="alert"
                data-testid="tx-form-error"
                className="text-xs font-medium"
                style={{ color: 'var(--expense-fg)' }}
              >
                {formError}
              </p>
            )}
          </div>

          <div
            className="flex items-center justify-end gap-2.5 border-t pt-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="glass-control px-4 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
              style={{ color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isReadOnlyPaymentLinked}
              data-testid="tx-form-submit-btn"
              className="glass-cta px-5 py-2 text-sm font-medium text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              {isSubmitting ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
