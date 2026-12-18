# ExFlow Database Schema Documentation (`V1`–`V4`)

All tables use **MySQL 8.0**, **InnoDB**, `utf8mb4_unicode_ci`, signed `BIGINT` surrogate primary/foreign keys, `DECIMAL(19,4)` monetary amounts, `DECIMAL(19,8)` FX rates, `DATE` business calendar dates, and `DATETIME(6)` UTC audit instants. Foreign keys universally apply `ON DELETE RESTRICT ON UPDATE RESTRICT` to preserve historical financial integrity.

## Flyway Migration History

1. **`V1__create_identity_and_business_tables.sql`**
   - `owners`: owner identity (`email` unique, BCrypt password hash).
   - `businesses`: single V1 workspace per owner (`uk_businesses_owner`).
   - `business_configurations`: immutable `base_currency` and mutable `display_currency` preference (`uk_biz_config_biz_base_currency` on `(business_id, base_currency)`).
2. **`V2__create_opening_balance_and_category_tables.sql`**
   - `opening_balances`: signed amount locked to business base currency (`fk_opening_balance_biz_currency`), effective cutoff `as_of_date`.
   - `transaction_categories`: workspace-scoped `INCOME`/`EXPENSE` categories with case-insensitive uniqueness (`uk_category_biz_type_norm`) and composite reference (`uk_category_composite_ref (id, business_id, type)`).
3. **`V3__create_transactions_table.sql`**
   - `transactions`: authoritative general ledger capturing `original_amount`, `original_currency`, `exchange_rate_to_base`, `exchange_rate_source`, `amount_base`, `base_currency`, `origin_type`, `source_obligation_type`, `source_obligation_id`, and `source_payment_id` (`uk_tx_source_payment_id UNIQUE`).
4. **`V4__create_obligations_and_payments_tables.sql`**
   - `obligations`: shared customer receivables (`RECEIVABLE`) and supplier payables (`PAYABLE`) with counterparty, reference, `original_amount`, `settled_amount`, `outstanding_amount`, `currency`, `issue_date`, `due_date` (`>= issue_date`), `status` (`OPEN | PARTIALLY_PAID | PAID | CANCELLED`), optimistic `version`, and cancellation audit metadata (`chk_obligation_amounts`, `chk_obligation_status_amounts`, `chk_obligation_cancellation`).
   - `obligation_payments`: immutable settlement (`SETTLEMENT`) and reversal (`REVERSAL`) ledger rows. Composite FKs enforce:
     - `fk_obl_pay_obligation_currency`: `payment_currency == obligation.currency` on the owned obligation.
     - `fk_obl_pay_category_type_scope`: `(category_id, business_id, transaction_type)` matches an owned category of exact matching `INCOME`/`EXPENSE` direction (`chk_obl_pay_tx_type_matrix`).
     - `fk_obl_pay_reversed_settlement` & `uk_obl_pay_reversed_once`: a reversal targets one same-obligation `SETTLEMENT` row at most once (`entry_type = 'SETTLEMENT'`); `chk_obl_pay_reversal_ref` requires non-blank `reversal_reason` and `reversed_at` on reversed settlements and keeps `reversal_reason`/`reversed_at` `NULL` on reversal rows themselves.
   - `transactions` `V4` constraints: extends `chk_tx_origin_type_matrix` and `chk_tx_payment_link_consistency` for `RECEIVABLE_REVERSAL` (`EXPENSE`) and `PAYABLE_REVERSAL` (`INCOME`), and adds `fk_tx_source_obligation` and 6-column `fk_tx_source_payment (source_payment_id, business_id, source_obligation_id, source_obligation_type, type, category_id)`. Nullable columns remain compatible with `DIRECT` rows under InnoDB `MATCH SIMPLE`.
