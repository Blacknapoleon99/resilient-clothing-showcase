-- Early Access Waitlist
CREATE TABLE IF NOT EXISTS waitlist (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  source TEXT DEFAULT 'website', -- 'website', 'product_page', 'checkout'
  joined_at TEXT DEFAULT (datetime('now')),
  notified BOOLEAN DEFAULT 0,
  active BOOLEAN DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_waitlist_email ON waitlist(email);
CREATE INDEX IF NOT EXISTS idx_waitlist_active ON waitlist(active);

-- Access Codes (for "EARLY_ACCESS_DEMO" etc.)
CREATE TABLE IF NOT EXISTS access_codes (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  grants_access_to TEXT DEFAULT 'early_access', -- 'early_access', 'exclusive_products', 'vip_pricing'
  valid_from TEXT DEFAULT (datetime('now')),
  valid_until TEXT, -- NULL = no expiration
  max_uses INTEGER, -- NULL = unlimited
  current_uses INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_access_codes_code ON access_codes(code);
CREATE INDEX IF NOT EXISTS idx_access_codes_active ON access_codes(active);

-- Track which users have unlocked which codes
CREATE TABLE IF NOT EXISTS user_access_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT, -- NULL if guest/email only
  email TEXT NOT NULL,
  code_id TEXT NOT NULL,
  unlocked_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (code_id) REFERENCES access_codes(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_access_codes_email ON user_access_codes(email);
CREATE INDEX IF NOT EXISTS idx_user_access_codes_code ON user_access_codes(code_id);

-- Insert default "EARLY_ACCESS_DEMO" code
INSERT INTO access_codes (id, code, description, grants_access_to, max_uses)
VALUES (
  'code_EARLY_ACCESS_DEMO_' || hex(randomblob(8)),
  'EARLY_ACCESS_DEMO',
  'Exclusive members-only access to early drops and special products',
  'early_access',
  NULL
);
