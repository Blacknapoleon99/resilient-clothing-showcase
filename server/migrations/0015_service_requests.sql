CREATE TABLE IF NOT EXISTS service_requests (
  id TEXT PRIMARY KEY,
  draft_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  company_name TEXT,
  website_url TEXT,
  instagram_handle TEXT,
  service_type TEXT NOT NULL,
  deposit_tier TEXT NOT NULL,
  deposit_amount_cents INTEGER NOT NULL,
  project_timeline TEXT,
  project_summary TEXT NOT NULL,
  deliverables TEXT,
  inspiration_notes TEXT,
  additional_notes TEXT,
  status TEXT NOT NULL DEFAULT 'checkout_created',
  stripe_session_id TEXT,
  stripe_payment_intent TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_service_requests_created_at ON service_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_requests_status ON service_requests(status);
CREATE INDEX IF NOT EXISTS idx_service_requests_session_id ON service_requests(stripe_session_id);
CREATE INDEX IF NOT EXISTS idx_service_requests_email ON service_requests(email);

CREATE TABLE IF NOT EXISTS service_request_uploads (
  id TEXT PRIMARY KEY,
  draft_id TEXT NOT NULL,
  request_id TEXT,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  url TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (request_id) REFERENCES service_requests(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_service_request_uploads_draft_id ON service_request_uploads(draft_id);
CREATE INDEX IF NOT EXISTS idx_service_request_uploads_request_id ON service_request_uploads(request_id);
CREATE INDEX IF NOT EXISTS idx_service_request_uploads_created_at ON service_request_uploads(created_at DESC);
