-- Analytics Events Table
-- Tracks page views, add-to-cart, checkout starts, etc.
CREATE TABLE IF NOT EXISTS analytics_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL, -- 'page_view', 'add_to_cart', 'checkout_start', 'checkout_complete', 'search'
    product_id TEXT,
    user_id TEXT,
    session_id TEXT,
    page_path TEXT,
    referrer TEXT,
    user_agent TEXT,
    metadata TEXT, -- JSON for extra data
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Daily Aggregated Stats (for fast dashboard queries)
CREATE TABLE IF NOT EXISTS analytics_daily (
    date TEXT PRIMARY KEY, -- YYYY-MM-DD
    page_views INTEGER DEFAULT 0,
    unique_visitors INTEGER DEFAULT 0,
    orders_count INTEGER DEFAULT 0,
    revenue_cents INTEGER DEFAULT 0,
    new_customers INTEGER DEFAULT 0,
    cart_additions INTEGER DEFAULT 0,
    checkout_starts INTEGER DEFAULT 0,
    checkout_completions INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_events_date ON analytics_events(created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_product ON analytics_events(product_id);
