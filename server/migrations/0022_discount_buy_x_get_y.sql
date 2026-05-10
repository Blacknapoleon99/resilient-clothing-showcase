DROP TABLE IF EXISTS discount_codes_new;

CREATE TABLE discount_codes_new (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('percentage', 'fixed', 'free_shipping', 'buy_x_get_y')),
  amount INTEGER NOT NULL,
  min_order_amount INTEGER DEFAULT 0,
  max_uses INTEGER,
  used_count INTEGER DEFAULT 0,
  expires_at TEXT,
  active INTEGER DEFAULT 1,
  rule_config TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

INSERT INTO discount_codes_new (
  id,
  code,
  type,
  amount,
  min_order_amount,
  max_uses,
  used_count,
  expires_at,
  active,
  created_at,
  updated_at
)
SELECT
  id,
  code,
  type,
  amount,
  min_order_amount,
  max_uses,
  used_count,
  expires_at,
  active,
  created_at,
  updated_at
FROM discount_codes;

DROP TABLE discount_codes;
ALTER TABLE discount_codes_new RENAME TO discount_codes;
