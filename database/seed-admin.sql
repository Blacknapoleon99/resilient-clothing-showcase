-- Demo Super Admin Seed
-- Replace this local-only demo password before using the project outside a throwaway dev database.
-- Email: admin@example.com
-- Password: ChangeMe-Demo-Only-123!

INSERT INTO users (id, email, password_hash, first_name, last_name, role, is_locked)
VALUES (
  'demo-super-admin-001',
  'admin@example.com',
  '$2a$12$REPLACE_WITH_LOCAL_BCRYPT_HASH_BEFORE_USE',
  'Demo',
  'Admin',
  'super_admin',
  1
) ON CONFLICT(email) DO UPDATE SET
  role = 'super_admin',
  is_locked = 1;