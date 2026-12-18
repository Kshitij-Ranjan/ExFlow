-- V1: Owner identity, single V1 business workspace, and business currency configuration
-- UTC Policy: All DATETIME(6) columns store and represent UTC instants (mapped to java.time.Instant
-- under JDBC serverTimezone=UTC and hibernate.jdbc.time_zone=UTC). Business dates use DATE.

CREATE TABLE owners (
    id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    updated_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_owners PRIMARY KEY (id),
    CONSTRAINT uk_owners_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE businesses (
    id BIGINT NOT NULL AUTO_INCREMENT,
    owner_id BIGINT NOT NULL,
    business_name VARCHAR(150) NOT NULL,
    business_type VARCHAR(80) NOT NULL,
    location VARCHAR(150) NOT NULL,
    onboarded_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    updated_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_businesses PRIMARY KEY (id),
    CONSTRAINT uk_businesses_owner UNIQUE (owner_id),
    CONSTRAINT fk_businesses_owner FOREIGN KEY (owner_id)
        REFERENCES owners (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_configurations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    business_id BIGINT NOT NULL,
    base_currency CHAR(3) NOT NULL,
    display_currency CHAR(3) NOT NULL,
    created_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    updated_at DATETIME(6) NOT NULL COMMENT 'UTC instant',
    CONSTRAINT pk_business_configurations PRIMARY KEY (id),
    CONSTRAINT uk_biz_config_business UNIQUE (business_id),
    CONSTRAINT uk_biz_config_biz_base_currency UNIQUE (business_id, base_currency),
    CONSTRAINT fk_biz_config_business FOREIGN KEY (business_id)
        REFERENCES businesses (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_biz_config_currency_format CHECK (
        REGEXP_LIKE(base_currency, '^[A-Z]{3}$', 'c')
        AND REGEXP_LIKE(display_currency, '^[A-Z]{3}$', 'c')
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
