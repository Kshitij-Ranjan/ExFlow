-- V3: Authoritative transactions ledger with FX audit trail, category-type scope, and payment-link seam
-- UTC Policy: All DATETIME(6) columns store and represent UTC instants. transaction_date uses DATE.

CREATE TABLE transactions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    business_id BIGINT NOT NULL,
    category_id BIGINT NOT NULL,
    type VARCHAR(16) NOT NULL,
    description VARCHAR(160) NOT NULL,
    transaction_date DATE NOT NULL,
    original_amount DECIMAL(19,4) NOT NULL,
    original_currency CHAR(3) NOT NULL,
    exchange_rate_to_base DECIMAL(19,8) NOT NULL,
    exchange_rate_source VARCHAR(32) NOT NULL,
    exchange_rate_captured_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    amount_base DECIMAL(19,4) NOT NULL,
    base_currency CHAR(3) NOT NULL,
    origin_type VARCHAR(24) NOT NULL DEFAULT 'DIRECT',
    source_obligation_type VARCHAR(16) NULL,
    source_obligation_id BIGINT NULL,
    source_payment_id BIGINT NULL,
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    updated_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_transactions PRIMARY KEY (id),
    CONSTRAINT fk_tx_biz_base_currency FOREIGN KEY (business_id, base_currency)
        REFERENCES business_configurations (business_id, base_currency)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_tx_category_type_scope FOREIGN KEY (category_id, business_id, type)
        REFERENCES transaction_categories (id, business_id, type)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_tx_type CHECK (type IN ('INCOME', 'EXPENSE')),
    CONSTRAINT chk_tx_currency_format CHECK (
        REGEXP_LIKE(original_currency, '^[A-Z]{3}$', 'c')
        AND REGEXP_LIKE(base_currency, '^[A-Z]{3}$', 'c')
    ),
    CONSTRAINT chk_tx_amounts_positive CHECK (
        original_amount > 0
        AND exchange_rate_to_base > 0
        AND amount_base > 0
    ),
    CONSTRAINT chk_tx_fx_source_rules CHECK (
        (original_currency = base_currency
            AND exchange_rate_to_base = 1.00000000
            AND exchange_rate_source = 'BASE_CURRENCY')
        OR (original_currency <> base_currency
            AND exchange_rate_source = 'MANUAL')
    ),
    CONSTRAINT chk_tx_origin_type_matrix CHECK (
        (origin_type = 'DIRECT' AND type IN ('INCOME', 'EXPENSE'))
        OR (origin_type = 'RECEIVABLE_PAYMENT' AND type = 'INCOME')
        OR (origin_type = 'PAYABLE_PAYMENT' AND type = 'EXPENSE')
    ),
    CONSTRAINT chk_tx_payment_link_consistency CHECK (
        (origin_type = 'DIRECT'
            AND source_obligation_type IS NULL
            AND source_obligation_id IS NULL
            AND source_payment_id IS NULL)
        OR (origin_type = 'RECEIVABLE_PAYMENT'
            AND source_obligation_type = 'RECEIVABLE'
            AND source_obligation_id IS NOT NULL
            AND source_payment_id IS NOT NULL)
        OR (origin_type = 'PAYABLE_PAYMENT'
            AND source_obligation_type = 'PAYABLE'
            AND source_obligation_id IS NOT NULL
            AND source_payment_id IS NOT NULL)
    ),
    CONSTRAINT uk_tx_source_payment_id UNIQUE (source_payment_id),
    INDEX idx_tx_biz_date_id_desc (business_id, transaction_date DESC, id DESC),
    INDEX idx_tx_biz_amount_id_desc (business_id, amount_base DESC, id DESC),
    INDEX idx_tx_biz_type_date (business_id, type, transaction_date DESC, id DESC),
    INDEX idx_tx_biz_cat_date (business_id, category_id, transaction_date DESC, id DESC),
    INDEX idx_tx_source_obligation (business_id, source_obligation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
