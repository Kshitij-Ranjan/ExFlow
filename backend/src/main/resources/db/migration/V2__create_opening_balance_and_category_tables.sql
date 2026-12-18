-- V2: Signed opening balances (locked to business base currency) and typed categories
-- UTC Policy: All DATETIME(6) columns store and represent UTC instants. Cutoff as_of_date uses DATE.

CREATE TABLE opening_balances (
    id BIGINT NOT NULL AUTO_INCREMENT,
    business_id BIGINT NOT NULL,
    amount DECIMAL(19,4) NOT NULL,
    currency CHAR(3) NOT NULL,
    as_of_date DATE NOT NULL,
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    updated_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_opening_balances PRIMARY KEY (id),
    CONSTRAINT uk_opening_balance_business UNIQUE (business_id),
    CONSTRAINT fk_opening_balance_biz_currency FOREIGN KEY (business_id, currency)
        REFERENCES business_configurations (business_id, base_currency)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_opening_balance_currency_format CHECK (
        REGEXP_LIKE(currency, '^[A-Z]{3}$', 'c')
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transaction_categories (
    id BIGINT NOT NULL AUTO_INCREMENT,
    business_id BIGINT NOT NULL,
    name VARCHAR(60) NOT NULL,
    normalized_name VARCHAR(60) NOT NULL,
    type VARCHAR(16) NOT NULL,
    is_system_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_transaction_categories PRIMARY KEY (id),
    CONSTRAINT fk_categories_business FOREIGN KEY (business_id)
        REFERENCES businesses (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_category_type CHECK (type IN ('INCOME', 'EXPENSE')),
    CONSTRAINT uk_category_biz_type_norm UNIQUE (business_id, type, normalized_name),
    CONSTRAINT uk_category_composite_ref UNIQUE (id, business_id, type),
    INDEX idx_category_biz_type (business_id, type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
