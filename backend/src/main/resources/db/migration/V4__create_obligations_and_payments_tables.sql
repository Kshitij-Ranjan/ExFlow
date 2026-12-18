-- V4: Receivables & Payables obligations, immutable settlement/reversal ledger,
--     category ownership/type FKs, and full composite FKs from transactions.
-- UTC Policy: All DATETIME(6) columns represent UTC instants. Calendar dates use DATE.

CREATE TABLE obligations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    business_id BIGINT NOT NULL,
    obligation_type VARCHAR(16) NOT NULL,
    counterparty_name VARCHAR(150) NOT NULL,
    description VARCHAR(160) NOT NULL,
    reference_number VARCHAR(80) NULL,
    notes VARCHAR(500) NULL,
    original_amount DECIMAL(19,4) NOT NULL,
    settled_amount DECIMAL(19,4) NOT NULL DEFAULT 0.0000,
    outstanding_amount DECIMAL(19,4) NOT NULL,
    currency CHAR(3) NOT NULL,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    version BIGINT NOT NULL DEFAULT 0,
    cancelled_at DATETIME(6) NULL COMMENT 'UTC instant',
    cancellation_reason VARCHAR(200) NULL,
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    updated_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_obligations PRIMARY KEY (id),
    CONSTRAINT fk_obligations_business FOREIGN KEY (business_id)
        REFERENCES businesses (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uk_obligation_composite_ref UNIQUE (id, business_id, obligation_type),
    CONSTRAINT uk_obligation_biz_currency UNIQUE (id, business_id, obligation_type, currency),
    CONSTRAINT chk_obligation_type CHECK (obligation_type IN ('RECEIVABLE', 'PAYABLE')),
    CONSTRAINT chk_obligation_status CHECK (status IN ('OPEN', 'PARTIALLY_PAID', 'PAID', 'CANCELLED')),
    CONSTRAINT chk_obligation_currency_format CHECK (REGEXP_LIKE(currency, '^[A-Z]{3}$', 'c')),
    CONSTRAINT chk_obligation_dates CHECK (due_date >= issue_date),
    CONSTRAINT chk_obligation_amounts CHECK (
        original_amount > 0
        AND settled_amount >= 0
        AND outstanding_amount >= 0
        AND settled_amount <= original_amount
        AND settled_amount + outstanding_amount = original_amount
    ),
    CONSTRAINT chk_obligation_status_amounts CHECK (
        (status = 'OPEN' AND settled_amount = 0 AND outstanding_amount = original_amount)
        OR (status = 'PARTIALLY_PAID' AND settled_amount > 0 AND outstanding_amount > 0)
        OR (status = 'PAID' AND settled_amount = original_amount AND outstanding_amount = 0)
        OR (status = 'CANCELLED' AND settled_amount = 0 AND outstanding_amount = original_amount)
    ),
    CONSTRAINT chk_obligation_cancellation CHECK (
        (status = 'CANCELLED' AND cancelled_at IS NOT NULL)
        OR (status <> 'CANCELLED' AND cancelled_at IS NULL AND cancellation_reason IS NULL)
    ),
    INDEX idx_obl_biz_type_status_due (business_id, obligation_type, status, due_date ASC, id DESC),
    INDEX idx_obl_biz_type_due (business_id, obligation_type, due_date ASC, id DESC),
    INDEX idx_obl_biz_type_outstanding (business_id, obligation_type, outstanding_amount DESC, id DESC),
    INDEX idx_obl_biz_type_issue (business_id, obligation_type, issue_date DESC, id DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE obligation_payments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    business_id BIGINT NOT NULL,
    obligation_id BIGINT NOT NULL,
    obligation_type VARCHAR(16) NOT NULL,
    entry_type VARCHAR(16) NOT NULL DEFAULT 'SETTLEMENT',
    transaction_type VARCHAR(16) NOT NULL,
    reversed_payment_id BIGINT NULL,
    reversed_entry_type VARCHAR(16) NULL,
    payment_amount DECIMAL(19,4) NOT NULL,
    payment_currency CHAR(3) NOT NULL,
    payment_date DATE NOT NULL,
    exchange_rate_to_base DECIMAL(19,8) NOT NULL,
    exchange_rate_source VARCHAR(32) NOT NULL,
    exchange_rate_captured_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    amount_base DECIMAL(19,4) NOT NULL,
    base_currency CHAR(3) NOT NULL,
    category_id BIGINT NOT NULL,
    reference VARCHAR(80) NULL,
    notes VARCHAR(300) NULL,
    is_reversed BOOLEAN NOT NULL DEFAULT FALSE,
    reversed_at DATETIME(6) NULL COMMENT 'UTC instant',
    reversal_reason VARCHAR(200) NULL,
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_obligation_payments PRIMARY KEY (id),
    CONSTRAINT fk_obl_pay_obligation_currency FOREIGN KEY (obligation_id, business_id, obligation_type, payment_currency)
        REFERENCES obligations (id, business_id, obligation_type, currency)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_obl_pay_biz_base_currency FOREIGN KEY (business_id, base_currency)
        REFERENCES business_configurations (business_id, base_currency)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_obl_pay_category_type_scope FOREIGN KEY (category_id, business_id, transaction_type)
        REFERENCES transaction_categories (id, business_id, type)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_obl_pay_reversed_settlement FOREIGN KEY (reversed_payment_id, business_id, obligation_id, reversed_entry_type)
        REFERENCES obligation_payments (id, business_id, obligation_id, entry_type)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uk_obl_pay_tx_link UNIQUE (
        id, business_id, obligation_id, obligation_type, transaction_type, category_id
    ),
    CONSTRAINT uk_obl_pay_reversal_scope UNIQUE (id, business_id, obligation_id, entry_type),
    CONSTRAINT uk_obl_pay_reversed_once UNIQUE (reversed_payment_id),
    CONSTRAINT chk_obl_pay_type CHECK (obligation_type IN ('RECEIVABLE', 'PAYABLE')),
    CONSTRAINT chk_obl_pay_entry_type CHECK (entry_type IN ('SETTLEMENT', 'REVERSAL')),
    CONSTRAINT chk_obl_pay_tx_type_matrix CHECK (
        (obligation_type = 'RECEIVABLE' AND entry_type = 'SETTLEMENT' AND transaction_type = 'INCOME')
        OR (obligation_type = 'PAYABLE' AND entry_type = 'SETTLEMENT' AND transaction_type = 'EXPENSE')
        OR (obligation_type = 'RECEIVABLE' AND entry_type = 'REVERSAL' AND transaction_type = 'EXPENSE')
        OR (obligation_type = 'PAYABLE' AND entry_type = 'REVERSAL' AND transaction_type = 'INCOME')
    ),
    CONSTRAINT chk_obl_pay_reversal_ref CHECK (
        (entry_type = 'SETTLEMENT'
            AND reversed_payment_id IS NULL
            AND reversed_entry_type IS NULL
            AND ((is_reversed = FALSE AND reversed_at IS NULL AND reversal_reason IS NULL)
                OR (is_reversed = TRUE AND reversed_at IS NOT NULL AND reversal_reason IS NOT NULL AND CHAR_LENGTH(TRIM(reversal_reason)) > 0)))
        OR (entry_type = 'REVERSAL'
            AND reversed_payment_id IS NOT NULL
            AND reversed_entry_type = 'SETTLEMENT'
            AND is_reversed = FALSE
            AND reversed_at IS NULL
            AND reversal_reason IS NULL)
    ),
    CONSTRAINT chk_obl_pay_amounts CHECK (
        payment_amount > 0
        AND exchange_rate_to_base > 0
        AND amount_base > 0
    ),
    CONSTRAINT chk_obl_pay_currency_format CHECK (
        REGEXP_LIKE(payment_currency, '^[A-Z]{3}$', 'c')
        AND REGEXP_LIKE(base_currency, '^[A-Z]{3}$', 'c')
    ),
    CONSTRAINT chk_obl_pay_fx_rules CHECK (
        (payment_currency = base_currency
            AND exchange_rate_to_base = 1.00000000
            AND exchange_rate_source = 'BASE_CURRENCY')
        OR (payment_currency <> base_currency
            AND exchange_rate_source = 'MANUAL')
    ),
    INDEX idx_obl_pay_obligation (obligation_id, payment_date DESC, id DESC),
    INDEX idx_obl_pay_business_date (business_id, payment_date DESC, id DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Extend transactions for reversals and enforce complete composite FKs
ALTER TABLE transactions
    DROP CHECK chk_tx_origin_type_matrix,
    DROP CHECK chk_tx_payment_link_consistency,
    ADD CONSTRAINT chk_tx_origin_type_matrix CHECK (
        (origin_type = 'DIRECT' AND type IN ('INCOME', 'EXPENSE'))
        OR (origin_type = 'RECEIVABLE_PAYMENT' AND type = 'INCOME')
        OR (origin_type = 'PAYABLE_PAYMENT' AND type = 'EXPENSE')
        OR (origin_type = 'RECEIVABLE_REVERSAL' AND type = 'EXPENSE')
        OR (origin_type = 'PAYABLE_REVERSAL' AND type = 'INCOME')
    ),
    ADD CONSTRAINT chk_tx_payment_link_consistency CHECK (
        (origin_type = 'DIRECT'
            AND source_obligation_type IS NULL
            AND source_obligation_id IS NULL
            AND source_payment_id IS NULL)
        OR (origin_type IN ('RECEIVABLE_PAYMENT', 'RECEIVABLE_REVERSAL')
            AND source_obligation_type = 'RECEIVABLE'
            AND source_obligation_id IS NOT NULL
            AND source_payment_id IS NOT NULL)
        OR (origin_type IN ('PAYABLE_PAYMENT', 'PAYABLE_REVERSAL')
            AND source_obligation_type = 'PAYABLE'
            AND source_obligation_id IS NOT NULL
            AND source_payment_id IS NOT NULL)
    ),
    ADD CONSTRAINT fk_tx_source_obligation FOREIGN KEY (
        source_obligation_id, business_id, source_obligation_type
    )
        REFERENCES obligations (id, business_id, obligation_type)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    ADD CONSTRAINT fk_tx_source_payment FOREIGN KEY (
        source_payment_id, business_id, source_obligation_id, source_obligation_type, type, category_id
    )
        REFERENCES obligation_payments (
            id, business_id, obligation_id, obligation_type, transaction_type, category_id
        )
        ON DELETE RESTRICT ON UPDATE RESTRICT;
