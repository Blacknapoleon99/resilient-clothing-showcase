CREATE TABLE IF NOT EXISTS order_email_attempts (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  email_type TEXT NOT NULL,
  recipient TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('sent', 'failed')),
  resend_message_id TEXT,
  error_message TEXT,
  metadata TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_order_email_attempts_order ON order_email_attempts(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_email_attempts_recipient ON order_email_attempts(recipient, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_email_attempts_status ON order_email_attempts(status, created_at DESC);
