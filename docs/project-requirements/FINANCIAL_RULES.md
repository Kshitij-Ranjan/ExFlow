# ExFlow Financial & Accounting Rules

ExFlow is a small-business financial tracking and cash-activity ledger — not a bank, payment gateway, tax engine, or full accrual accounting/invoicing suite.

## 1. Opening Balance & Transaction Cutoff
- Opening Balance (`opening_balances`) may be positive, zero, or negative and represents cash position at the **end of `as_of_date`**.
- **Cutoff invariant:** Transactions dated `transaction_date <= as_of_date` are historical records (`historicalBeforeOpeningBalance = true`, `countsTowardBalance = false`) and are excluded from Current Balance and post-opening Expense Analytics.
- **Current Balance formula:** `Opening Balance + SUM(qualifying INCOME) - SUM(qualifying EXPENSE)` across `DIRECT`, `RECEIVABLE_PAYMENT`, `PAYABLE_PAYMENT`, `RECEIVABLE_REVERSAL`, and `PAYABLE_REVERSAL`.

## 2. Receivables & Payables Lifecycle
- **Unpaid obligations do not move cash balance:** Creating an `OPEN` Receivable or Payable records an obligation to collect or pay later; it never creates an `INCOME`/`EXPENSE` transaction.
- **Partial & Full Settlements (`SETTLEMENT`):**
  - Payments are recorded strictly in the parent obligation's `currency`.
  - Under parent pessimistic lock (`SELECT ... FOR UPDATE`), `0 < paymentAmount <= outstandingAmount` creates one immutable `obligation_payments` row and one linked read-only `transactions` row (`RECEIVABLE_PAYMENT` -> `INCOME`; `PAYABLE_PAYMENT` -> `EXPENSE`) in an atomic transaction.
  - `Net Settled Amount = SUM(SETTLEMENT) - SUM(REVERSAL)`, transitioning status cleanly across `OPEN`, `PARTIALLY_PAID`, and `PAID`.
- **Overdue Derivation:** Overdue is never a conflicting status; it is derived as `status IN ('OPEN', 'PARTIALLY_PAID') AND outstanding_amount > 0 AND due_date < todayUtc`.
- **Cancellation:** Permitted only for `OPEN` obligations with zero payment history; cancelled obligations remain visible historically and cannot be edited, deleted, or settled.

## 3. Payment Corrections & Reversals
- Historical payments and payment-linked transactions are immutable and read-only in `/transactions`.
- Reversing an active `SETTLEMENT` requires a non-blank `reversalReason`, preserves the original row (`is_reversed = true`, `reversed_at`, `reversal_reason`), inserts a new `REVERSAL` payment copying exact original amount, currency, FX rate, and base amount, and creates an opposite-direction ledger transaction (`RECEIVABLE_REVERSAL` -> `EXPENSE`; `PAYABLE_REVERSAL` -> `INCOME`). Reversals cannot be reversed (`409 CANNOT_REVERSE_REVERSAL`).

## 4. Analytics & Cross-Period Reversal Classification
- `RECEIVABLE_PAYMENT` (+Income) and `RECEIVABLE_REVERSAL` (-Income, excluded from operating Expense Category Breakdown) reconcile operating income; `PAYABLE_PAYMENT` (+Expense) and `PAYABLE_REVERSAL` (-Expense, attributed back to the original supplier settlement's expense category on the reversal date) reconcile operating expenses.
- Every reporting period maintains:
  - `Total Income - Total Expenses == Net Cash Movement`
  - `SUM(category breakdown net amounts) == Total Expenses` (negative cross-period category recoveries are shown transparently without silent flooring).

## 5. Multi-Currency & Option 3 Display Currency
- Each foreign-currency transaction and foreign-currency obligation settlement captures an explicit manual FX rate (`1 Original = X Base`) up to 8 decimals and persists rounded base amounts (`DECIMAL(19,4)`, `RoundingMode.HALF_UP`).
- Display Currency conversion uses Option 3 (`Unavailable-by-Default`): non-base display selections render stored base values with an explicit unavailability indicator; unpaid foreign obligations are summarized per currency without fabricated FX conversion rates.
