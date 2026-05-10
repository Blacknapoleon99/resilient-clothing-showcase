-- Shipping Rates Migration

CREATE TABLE IF NOT EXISTS shipping_rates (
  id TEXT PRIMARY KEY,
  region_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  min_days INTEGER,
  max_days INTEGER,
  country_codes TEXT NOT NULL,
  active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT
);

-- Insert default shipping rates
INSERT INTO shipping_rates (id, region_name, display_name, price_cents, min_days, max_days, country_codes, sort_order) VALUES
('ship_usa_std', 'USA', 'Standard Shipping', 599, 5, 7, 'US', 1),
('ship_usa_exp', 'USA', 'Express Shipping', 1299, 2, 3, 'US', 2),
('ship_canada', 'Canada', 'Canada Standard', 999, 7, 10, 'CA', 3),
('ship_intl_std', 'International', 'International Standard', 1499, 10, 14, '*', 4),
('ship_intl_exp', 'International', 'International Express', 2499, 5, 7, '*', 5);

CREATE INDEX IF NOT EXISTS idx_shipping_rates_active ON shipping_rates(active);
