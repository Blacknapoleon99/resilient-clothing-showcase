-- Migration: Enhanced analytics tracking
-- Adds IP tracking and visitor fingerprinting for detailed analytics

-- Add IP address to analytics_events for visitor tracking
ALTER TABLE analytics_events ADD COLUMN ip_address TEXT;

-- Create visitors table for aggregate visitor stats
CREATE TABLE IF NOT EXISTS visitors (
    id TEXT PRIMARY KEY,
    fingerprint TEXT UNIQUE,  -- Device/browser fingerprint
    ip_address TEXT,
    first_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    visit_count INTEGER DEFAULT 1,
    page_view_count INTEGER DEFAULT 0,
    cart_count INTEGER DEFAULT 0,
    purchase_count INTEGER DEFAULT 0,
    total_spent_cents INTEGER DEFAULT 0,
    device_type TEXT,  -- 'mobile', 'tablet', 'desktop'
    browser TEXT,
    country TEXT,
    user_id TEXT,  -- Link to registered user if any
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Search queries tracking
CREATE TABLE IF NOT EXISTS search_queries (
    id TEXT PRIMARY KEY,
    query TEXT NOT NULL,
    results_count INTEGER DEFAULT 0,
    session_id TEXT,
    visitor_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Product views for popularity tracking
CREATE TABLE IF NOT EXISTS product_views (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    session_id TEXT,
    visitor_id TEXT,
    user_id TEXT,
    duration_seconds INTEGER,  -- How long they viewed
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_visitors_fingerprint ON visitors(fingerprint);
CREATE INDEX IF NOT EXISTS idx_visitors_ip ON visitors(ip_address);
CREATE INDEX IF NOT EXISTS idx_search_queries_query ON search_queries(query);
CREATE INDEX IF NOT EXISTS idx_product_views_product ON product_views(product_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_ip ON analytics_events(ip_address);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events(session_id);
