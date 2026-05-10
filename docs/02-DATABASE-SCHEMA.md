# RESILIENT E-COMMERCE - DATABASE SCHEMA

**Date:** October 29, 2025  
**Phase:** 0 - Planning  
**Database:** Cloudflare D1 (SQLite)

---

## Schema Design Principles

### Data Types
- **Primary Keys:** TEXT (UUIDs via `crypto.randomUUID()`)
- **Timestamps:** TEXT (ISO8601 UTC: `new Date().toISOString()`)
- **Booleans:** INTEGER (0 = false, 1 = true)
- **Decimals:** REAL (store prices in dollars, e.g., 165.00)
- **JSON:** TEXT (use `JSON.stringify()`/`JSON.parse()`)

### Conventions
- **Soft Deletes:** `deleted_at TEXT` (NULL = active)
- **Foreign Keys:** CASCADE on delete (except where noted)
- **Indexes:** On all foreign keys and query columns
- **Constraints:** CHECK, UNIQUE, NOT NULL enforced at DB level
- **Naming:** snake_case for columns, singular for tables

---

## Complete Schema

### 1. users

**Purpose:** Store all user accounts (customers, managers, super_admin)

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  role TEXT NOT NULL CHECK(role IN ('super_admin', 'manager', 'customer')) DEFAULT 'customer',
  is_locked INTEGER NOT NULL DEFAULT 0,
  email_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_role ON users(role) WHERE deleted_at IS NULL;
```

**Columns:**
- `id`: UUID primary key
- `email`: Unique, validated email address
- `password_hash`: bcrypt hash (cost 12)
- `first_name`, `last_name`: Optional user names
- `role`: Hierarchical access control
- `is_locked`: 1 = cannot be deleted/modified (super_admin)
- `email_verified`: Future email verification feature
- `created_at`, `updated_at`: Audit timestamps
- `deleted_at`: Soft delete (NULL = active)

**Super Admin Seed:**
```sql
INSERT INTO users (
  id, 
  email, 
  password_hash, 
  first_name, 
  last_name, 
  role, 
  is_locked, 
  created_at, 
  updated_at
) VALUES (
  'super-admin-001',
  'developer@youremail.com',
  '$2a$12$[GENERATE_WITH_BCRYPT]',
  'Developer',
  'Admin',
  'super_admin',
  1,
  datetime('now'),
  datetime('now')
);
```

---

### 2. sessions

**Purpose:** Store refresh tokens for JWT authentication

```sql
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  refresh_token TEXT UNIQUE NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_refresh_token ON sessions(refresh_token);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
```

**Columns:**
- `id`: UUID primary key
- `user_id`: Reference to users table
- `refresh_token`: Unique token (httpOnly cookie)
- `expires_at`: ISO8601 expiration (30 days from creation)
- `created_at`: Creation timestamp

**Cleanup:** Periodically delete expired sessions

---

### 3. products

**Purpose:** Store product catalog

```sql
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price REAL NOT NULL CHECK(price >= 0),
  category TEXT NOT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK(stock_quantity >= 0),
  images TEXT NOT NULL,
  features TEXT NOT NULL,
  in_stock INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_products_category ON products(category) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_in_stock ON products(in_stock) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_created_at ON products(created_at DESC) WHERE deleted_at IS NULL;
```

**Columns:**
- `id`: UUID primary key
- `name`: Product name (e.g., "ESSENTIAL OVERSIZED HOODIE")
- `description`: Full product description
- `price`: Price in dollars (e.g., 165.00)
- `category`: Category (ESSENTIALS, TOPS, BOTTOMS, OUTERWEAR)
- `stock_quantity`: Single inventory count (no per-size tracking)
- `images`: JSON array `["url1", "url2"]` (R2 URLs)
- `features`: JSON array `["feature1", "feature2"]`
- `in_stock`: 1 = available, 0 = sold out (auto-updated)
- `created_at`, `updated_at`: Audit timestamps
- `deleted_at`: Soft delete

**Example Data:**
```json
{
  "id": "prod-001",
  "name": "ESSENTIAL OVERSIZED HOODIE",
  "description": "Heavyweight French terry cotton...",
  "price": 165.00,
  "category": "ESSENTIALS",
  "stock_quantity": 50,
  "images": "[\"https://r2.../hoodie-1.jpg\",\"https://r2.../hoodie-2.jpg\"]",
  "features": "[\"Premium 450GSM Cotton\",\"Oversized Fit\"]",
  "in_stock": 1
}
```

---

### 4. cart_items

**Purpose:** Persistent cart for users and guest sessions

```sql
CREATE TABLE cart_items (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  session_id TEXT,
  product_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  size TEXT NOT NULL CHECK(size IN ('S', 'M', 'L', 'XL')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE(user_id, product_id, size),
  UNIQUE(session_id, product_id, size),
  CHECK((user_id IS NOT NULL AND session_id IS NULL) OR (user_id IS NULL AND session_id IS NOT NULL))
);

CREATE INDEX idx_cart_items_user_id ON cart_items(user_id);
CREATE INDEX idx_cart_items_session_id ON cart_items(session_id);
CREATE INDEX idx_cart_items_product_id ON cart_items(product_id);
```

**Columns:**
- `id`: UUID primary key
- `user_id`: For logged-in users (NULL for guests)
- `session_id`: For guest carts (NULL for users)
- `product_id`: Reference to products
- `quantity`: Number of items
- `size`: Selected size
- `created_at`, `updated_at`: Audit timestamps

**Logic:**
- Guest cart: `session_id` set, `user_id` NULL
- User cart: `user_id` set, `session_id` NULL
- On login: Merge guest cart into user cart

---

### 5. inventory_logs

**Purpose:** Audit trail for stock changes

```sql
CREATE TABLE inventory_logs (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  change_amount INTEGER NOT NULL,
  previous_quantity INTEGER NOT NULL,
  new_quantity INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK(reason IN ('restock', 'adjustment', 'order', 'return', 'damage')),
  admin_id TEXT,
  notes TEXT,
  timestamp TEXT NOT NULL,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_inventory_logs_product_id ON inventory_logs(product_id);
CREATE INDEX idx_inventory_logs_timestamp ON inventory_logs(timestamp DESC);
CREATE INDEX idx_inventory_logs_admin_id ON inventory_logs(admin_id);
```

**Columns:**
- `id`: UUID primary key
- `product_id`: Reference to products
- `change_amount`: +10 (restock) or -5 (adjustment)
- `previous_quantity`: Stock before change
- `new_quantity`: Stock after change
- `reason`: Why stock changed
- `admin_id`: Manager who made change (NULL for system)
- `notes`: Optional explanation
- `timestamp`: When change occurred

**Example:**
```json
{
  "id": "log-001",
  "product_id": "prod-001",
  "change_amount": -1,
  "previous_quantity": 50,
  "new_quantity": 49,
  "reason": "order",
  "admin_id": null,
  "notes": "Order RES-2025-00001",
  "timestamp": "2025-10-29T12:34:56.789Z"
}
```

---

### 6. orders

**Purpose:** Store customer orders

```sql
CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  user_id TEXT,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  shipping_address_line1 TEXT NOT NULL,
  shipping_address_line2 TEXT,
  shipping_city TEXT NOT NULL,
  shipping_state TEXT NOT NULL,
  shipping_zip TEXT NOT NULL,
  shipping_country TEXT NOT NULL DEFAULT 'US',
  phone TEXT NOT NULL,
  subtotal REAL NOT NULL CHECK(subtotal >= 0),
  tax REAL NOT NULL DEFAULT 0 CHECK(tax >= 0),
  shipping_cost REAL NOT NULL DEFAULT 0 CHECK(shipping_cost >= 0),
  total REAL NOT NULL CHECK(total >= 0),
  status TEXT NOT NULL CHECK(status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')) DEFAULT 'pending',
  stripe_payment_intent_id TEXT UNIQUE,
  payment_status TEXT NOT NULL CHECK(payment_status IN ('pending', 'succeeded', 'failed', 'refunded')) DEFAULT 'pending',
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  shipped_at TEXT,
  delivered_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_orders_order_number ON orders(order_number);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_payment_status ON orders(payment_status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_orders_stripe_payment_intent_id ON orders(stripe_payment_intent_id);
```

**Columns:**
- `id`: UUID primary key
- `order_number`: Human-readable (RES-2025-00001)
- `user_id`: Reference to users (NULL for guest orders)
- `customer_email`, `customer_name`: Snapshot at order time
- `shipping_address_*`: Full shipping address
- `phone`: Contact number
- `subtotal`, `tax`, `shipping_cost`, `total`: Financial breakdown
- `status`: Order fulfillment status
- `stripe_payment_intent_id`: Stripe reference
- `payment_status`: Payment state
- `notes`: Internal notes (manager only)
- `created_at`, `updated_at`: Audit timestamps
- `shipped_at`, `delivered_at`: Fulfillment timestamps

**Order Number Generation:**
```typescript
const year = new Date().getFullYear();
const count = await getOrderCountForYear(year);
const orderNumber = `RES-${year}-${String(count + 1).padStart(5, '0')}`;
// Example: RES-2025-00001
```

---

### 7. order_items

**Purpose:** Line items for each order

```sql
CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_price REAL NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  size TEXT NOT NULL CHECK(size IN ('S', 'M', 'L', 'XL')),
  subtotal REAL NOT NULL CHECK(subtotal >= 0),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);
```

**Columns:**
- `id`: UUID primary key
- `order_id`: Reference to orders
- `product_id`: Reference to products (RESTRICT to prevent deletion)
- `product_name`, `product_price`: Snapshot at order time
- `quantity`: Number ordered
- `size`: Selected size
- `subtotal`: `quantity * product_price`

**Note:** Product data is snapshotted to preserve historical pricing

---

### 8. order_status_history

**Purpose:** Track order status changes

```sql
CREATE TABLE order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
  notes TEXT,
  changed_by TEXT,
  timestamp TEXT NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_order_status_history_order_id ON order_status_history(order_id);
CREATE INDEX idx_order_status_history_timestamp ON order_status_history(timestamp DESC);
```

**Columns:**
- `id`: UUID primary key
- `order_id`: Reference to orders
- `status`: New status
- `notes`: Optional explanation
- `changed_by`: Manager who changed status (NULL for system)
- `timestamp`: When change occurred

---

### 9. reviews

**Purpose:** Product reviews from verified purchasers

```sql
CREATE TABLE reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
  comment TEXT,
  approved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  UNIQUE(user_id, product_id)
);

CREATE INDEX idx_reviews_product_id ON reviews(product_id);
CREATE INDEX idx_reviews_user_id ON reviews(user_id);
CREATE INDEX idx_reviews_approved ON reviews(approved);
CREATE INDEX idx_reviews_created_at ON reviews(created_at DESC);
```

**Columns:**
- `id`: UUID primary key
- `product_id`: Reference to products
- `user_id`: Reference to users
- `order_id`: Reference to orders (proof of purchase)
- `rating`: 1-5 stars
- `comment`: Optional text review
- `approved`: 0 = pending, 1 = approved by manager
- `created_at`, `updated_at`: Audit timestamps

**Rules:**
- Only verified purchasers (delivered orders) can review
- One review per product per user
- Manager approval required before display
- Editing a review resets `approved` to 0

---

### 10. wishlists

**Purpose:** User wishlist/favorites

```sql
CREATE TABLE wishlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE(user_id, product_id)
);

CREATE INDEX idx_wishlists_user_id ON wishlists(user_id);
CREATE INDEX idx_wishlists_product_id ON wishlists(product_id);
```

**Columns:**
- `id`: UUID primary key
- `user_id`: Reference to users
- `product_id`: Reference to products
- `created_at`: When added to wishlist

---

## Migration Files

### Structure
```
database/
├── migrations/
│   ├── 0001_create_users.sql
│   ├── 0002_create_sessions.sql
│   ├── 0003_create_products.sql
│   ├── 0004_create_cart_items.sql
│   ├── 0005_create_inventory_logs.sql
│   ├── 0006_create_orders.sql
│   ├── 0007_create_order_items.sql
│   ├── 0008_create_order_status_history.sql
│   ├── 0009_create_reviews.sql
│   ├── 0010_create_wishlists.sql
│   └── 0011_seed_super_admin.sql
├── schema.ts (Drizzle schema definitions)
└── migrate.ts (Migration runner)
```

### Running Migrations

**Development:**
```bash
wrangler d1 execute resilient-db-dev --file=./database/migrations/0001_create_users.sql
```

**Production:**
```bash
wrangler d1 execute resilient-db-prod --file=./database/migrations/0001_create_users.sql
```

**Automated (via script):**
```bash
npm run db:migrate:dev
npm run db:migrate:prod
```

---

## Drizzle ORM Schema

**File:** `database/schema.ts`

```typescript
import { sqliteTable, text, integer, real, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  firstName: text('first_name'),
  lastName: text('last_name'),
  role: text('role', { enum: ['super_admin', 'manager', 'customer'] }).notNull().default('customer'),
  isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
}, (table) => ({
  emailIdx: index('idx_users_email').on(table.email).where(sql`deleted_at IS NULL`),
  roleIdx: index('idx_users_role').on(table.role).where(sql`deleted_at IS NULL`),
}));

// ... (similar definitions for other tables)
```

---

## Data Integrity Rules

### Soft Deletes
- Never hard delete users, products, or orders
- Use `deleted_at IS NULL` in queries
- Cascade soft deletes where appropriate

### Transactions
- Use D1 transactions for:
  - Order creation + stock decrement
  - Cart merge on login
  - Inventory adjustments

### Constraints
- All CHECK constraints enforced at DB level
- UNIQUE constraints prevent duplicates
- FOREIGN KEY constraints maintain referential integrity

### Audit Trail
- All tables have `created_at` and `updated_at`
- Inventory logs track all stock changes
- Order status history tracks fulfillment

---

## Next Steps

1. ✅ Database schema designed
2. ⏭️ Create migration SQL files
3. ⏭️ Define Drizzle ORM schema
4. ⏭️ Write migration runner script
5. ⏭️ Test migrations on dev D1 database
