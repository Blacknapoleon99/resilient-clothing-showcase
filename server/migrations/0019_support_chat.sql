CREATE TABLE IF NOT EXISTS support_chat_threads (
  id TEXT PRIMARY KEY,
  customer_user_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting_for_staff',
  assigned_staff_user_id TEXT,
  assigned_staff_email TEXT,
  closed_at TEXT,
  closed_by_user_id TEXT,
  transcript_sent_at TEXT,
  last_message_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_staff_user_id) REFERENCES users(id),
  FOREIGN KEY (closed_by_user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_support_chat_threads_customer
  ON support_chat_threads(customer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_chat_threads_status
  ON support_chat_threads(status, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_chat_threads_staff
  ON support_chat_threads(assigned_staff_user_id, status, last_message_at DESC);

CREATE TABLE IF NOT EXISTS support_chat_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  sender_user_id TEXT,
  sender_email TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  sender_type TEXT NOT NULL,
  message_encrypted TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (thread_id) REFERENCES support_chat_threads(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_support_chat_messages_thread
  ON support_chat_messages(thread_id, created_at ASC);

CREATE TABLE IF NOT EXISTS support_chat_transcripts (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL UNIQUE,
  transcript_encrypted TEXT NOT NULL,
  emailed_to TEXT,
  emailed_at TEXT,
  created_by_user_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (thread_id) REFERENCES support_chat_threads(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_support_chat_transcripts_thread
  ON support_chat_transcripts(thread_id, created_at DESC);
