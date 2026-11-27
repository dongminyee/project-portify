-- CreateTable
CREATE TABLE `users` (
    `id` CHAR(36) NOT NULL,
    `email_normalized` VARCHAR(254) COLLATE utf8mb4_bin NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updated_at` DATETIME(6) NOT NULL,

    UNIQUE INDEX `users_email_normalized_key`(`email_normalized`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `portfolios` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(1000) NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updated_at` DATETIME(6) NOT NULL,

    INDEX `portfolios_user_id_created_at_id_idx`(`user_id`, `created_at`, `id`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `auth_sessions` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `refresh_token_hash` VARCHAR(64) NOT NULL,
    `expires_at` DATETIME(6) NOT NULL,
    `revoked_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updated_at` DATETIME(6) NOT NULL,

    UNIQUE INDEX `auth_sessions_refresh_token_hash_key`(`refresh_token_hash`),
    INDEX `auth_sessions_user_id_revoked_at_idx`(`user_id`, `revoked_at`),
    INDEX `auth_sessions_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assets` (
    `id` CHAR(36) NOT NULL,
    `exchange_mic` VARCHAR(4) NOT NULL,
    `symbol` VARCHAR(32) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `type` ENUM('STOCK', 'ETF') NOT NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `assets_exchange_mic_symbol_key`(`exchange_mic`, `symbol`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transactions` (
    `id` CHAR(36) NOT NULL,
    `portfolio_id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `side` ENUM('BUY', 'SELL') NOT NULL,
    `quantity` DECIMAL(20, 8) NOT NULL,
    `unit_price` DECIMAL(28, 8) NOT NULL,
    `fee` DECIMAL(28, 8) NOT NULL DEFAULT 0,
    `executed_at` DATETIME(6) NOT NULL,
    `ledger_order` BIGINT NOT NULL AUTO_INCREMENT,
    `client_request_id` CHAR(36) NOT NULL,
    `creation_fingerprint` CHAR(64) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updated_at` DATETIME(6) NOT NULL,

    UNIQUE INDEX `transactions_ledger_order_key`(`ledger_order`),
    INDEX `transactions_portfolio_id_executed_at_ledger_order_idx`(`portfolio_id`, `executed_at`, `ledger_order`),
    INDEX `transactions_portfolio_id_asset_id_executed_at_ledger_order_idx`(`portfolio_id`, `asset_id`, `executed_at`, `ledger_order`),
    UNIQUE INDEX `transactions_portfolio_id_client_request_id_key`(`portfolio_id`, `client_request_id`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `market_quotes` (
    `asset_id` CHAR(36) NOT NULL,
    `source` VARCHAR(64) NOT NULL,
    `price` DECIMAL(28, 8) NOT NULL,
    `price_as_of` DATETIME(6) NOT NULL,
    `fetched_at` DATETIME(6) NOT NULL,

    PRIMARY KEY (`asset_id`, `source`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `daily_prices` (
    `asset_id` CHAR(36) NOT NULL,
    `source` VARCHAR(64) NOT NULL,
    `trading_date` DATE NOT NULL,
    `close` DECIMAL(28, 8) NOT NULL,
    `adjustment_basis` ENUM('RAW', 'ADJUSTED') NOT NULL,
    `fetched_at` DATETIME(6) NOT NULL,

    PRIMARY KEY (`asset_id`, `source`, `trading_date`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `target_allocations` (
    `portfolio_id` CHAR(36) NOT NULL,
    `asset_id` CHAR(36) NOT NULL,
    `weight_bps` INTEGER NOT NULL,

    INDEX `target_allocations_asset_id_idx`(`asset_id`),
    PRIMARY KEY (`portfolio_id`, `asset_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `portfolios` ADD CONSTRAINT `portfolios_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `auth_sessions` ADD CONSTRAINT `auth_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_portfolio_id_fkey` FOREIGN KEY (`portfolio_id`) REFERENCES `portfolios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `market_quotes` ADD CONSTRAINT `market_quotes_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_prices` ADD CONSTRAINT `daily_prices_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `target_allocations` ADD CONSTRAINT `target_allocations_portfolio_id_fkey` FOREIGN KEY (`portfolio_id`) REFERENCES `portfolios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `target_allocations` ADD CONSTRAINT `target_allocations_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE users
  ADD CONSTRAINT users_email_normalized_check CHECK (
    CHAR_LENGTH(email_normalized) > 0
    AND BINARY email_normalized = BINARY LOWER(TRIM(email_normalized))
    AND NOT REGEXP_LIKE(email_normalized, '[[:space:]]')),
  ADD CONSTRAINT users_password_hash_check CHECK (CHAR_LENGTH(TRIM(password_hash)) > 0);

ALTER TABLE portfolios
  ADD CONSTRAINT portfolios_currency_check CHECK (BINARY currency = 'USD'),
  ADD CONSTRAINT portfolios_name_check CHECK (CHAR_LENGTH(TRIM(name)) > 0),
  ADD CONSTRAINT portfolios_version_check CHECK (version > 0);

ALTER TABLE auth_sessions
  ADD CONSTRAINT auth_sessions_hash_check CHECK (REGEXP_LIKE(refresh_token_hash, '^[0-9a-f]{64}$', 'c')),
  ADD CONSTRAINT auth_sessions_expiry_check CHECK (expires_at > created_at),
  ADD CONSTRAINT auth_sessions_revocation_check CHECK (revoked_at IS NULL OR revoked_at >= created_at);

ALTER TABLE assets
  ADD CONSTRAINT assets_exchange_mic_check CHECK (REGEXP_LIKE(exchange_mic, '^[A-Z0-9]{4}$', 'c')),
  ADD CONSTRAINT assets_symbol_check CHECK (CHAR_LENGTH(symbol) > 0 AND BINARY symbol = BINARY UPPER(symbol)
    AND NOT REGEXP_LIKE(symbol, '[[:space:]]')),
  ADD CONSTRAINT assets_name_check CHECK (REGEXP_LIKE(name, '[^[:space:]]')),
  ADD CONSTRAINT assets_currency_check CHECK (BINARY currency = 'USD');

ALTER TABLE transactions
  ADD CONSTRAINT transactions_quantity_check CHECK (quantity > 0),
  ADD CONSTRAINT transactions_unit_price_check CHECK (unit_price > 0),
  ADD CONSTRAINT transactions_fee_check CHECK (fee >= 0),
  ADD CONSTRAINT transactions_version_check CHECK (version > 0);

CREATE TRIGGER transactions_immutable_ledger_order BEFORE UPDATE ON transactions
FOR EACH ROW
BEGIN
  IF NEW.ledger_order <> OLD.ledger_order THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ledger_order is immutable';
  END IF;
END;

ALTER TABLE market_quotes
  ADD CONSTRAINT market_quotes_source_check CHECK (REGEXP_LIKE(source, '^[a-z][a-z0-9_-]*$', 'c')),
  ADD CONSTRAINT market_quotes_price_check CHECK (price > 0),
  ADD CONSTRAINT market_quotes_time_check CHECK (price_as_of <= fetched_at);

ALTER TABLE daily_prices
  ADD CONSTRAINT daily_prices_source_check CHECK (REGEXP_LIKE(source, '^[a-z][a-z0-9_-]*$', 'c')),
  ADD CONSTRAINT daily_prices_close_check CHECK (close > 0),
  ADD CONSTRAINT daily_prices_time_check CHECK (trading_date <= DATE(fetched_at));

ALTER TABLE target_allocations
  ADD CONSTRAINT target_allocations_weight_bps_check CHECK (weight_bps BETWEEN 1 AND 10000);
