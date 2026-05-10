# RESILIENT E-COMMERCE - COMPLETE FOLDER STRUCTURE

**Date:** October 29, 2025  
**Phase:** 0 - Planning

---

## Root Structure

```
resilient-clothing/
├── .github/                    # GitHub workflows
├── client/                     # React frontend
├── server/                     # Cloudflare Workers backend
├── database/                   # Database migrations & schema
├── shared/                     # Shared TypeScript types
├── docs/                       # Project documentation
├── .gitignore
├── README.md
└── package.json                # Root workspace config
```

---

## Frontend Structure (`client/`)

```
client/
├── public/
│   ├── favicon.ico
│   ├── robots.txt
│   ├── sitemap.xml
│   └── manifest.json
│
├── src/
│   ├── assets/
│   │   ├── images/
│   │   │   └── logo.svg
│   │   └── videos/
│   │       └── .gitkeep
│   │
│   ├── components/
│   │   ├── common/
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Spinner.tsx
│   │   │   ├── ErrorBoundary.tsx
│   │   │   └── Toast.tsx
│   │   │
│   │   ├── layout/
│   │   │   ├── Header.tsx
│   │   │   ├── Footer.tsx
│   │   │   ├── Navigation.tsx
│   │   │   ├── MobileMenu.tsx
│   │   │   └── ScrollToTop.tsx
│   │   │
│   │   ├── product/
│   │   │   ├── ProductCard.tsx
│   │   │   ├── ProductGrid.tsx
│   │   │   ├── ProductModal.tsx
│   │   │   ├── ProductCarousel.tsx
│   │   │   ├── SizeSelector.tsx
│   │   │   └── ProductReviews.tsx
│   │   │
│   │   ├── cart/
│   │   │   ├── CartDrawer.tsx
│   │   │   ├── CartItem.tsx
│   │   │   ├── CartSummary.tsx
│   │   │   └── CartBadge.tsx
│   │   │
│   │   ├── checkout/
│   │   │   ├── CheckoutForm.tsx
│   │   │   ├── ShippingForm.tsx
│   │   │   ├── PaymentForm.tsx
│   │   │   └── OrderSummary.tsx
│   │   │
│   │   ├── auth/
│   │   │   ├── LoginForm.tsx
│   │   │   ├── RegisterForm.tsx
│   │   │   └── ProtectedRoute.tsx
│   │   │
│   │   ├── admin/
│   │   │   ├── ProductForm.tsx
│   │   │   ├── ProductList.tsx
│   │   │   ├── OrderList.tsx
│   │   │   ├── OrderDetails.tsx
│   │   │   ├── InventoryTable.tsx
│   │   │   ├── ReviewModeration.tsx
│   │   │   └── UserManagement.tsx
│   │   │
│   │   └── customer/
│   │       ├── Dashboard.tsx
│   │       ├── OrderHistory.tsx
│   │       ├── OrderDetails.tsx
│   │       ├── ProfileSettings.tsx
│   │       ├── PasswordChange.tsx
│   │       └── Wishlist.tsx
│   │
│   ├── pages/
│   │   ├── Home.tsx
│   │   ├── Products.tsx
│   │   ├── ProductDetail.tsx
│   │   ├── Cart.tsx
│   │   ├── Checkout.tsx
│   │   ├── OrderConfirmation.tsx
│   │   ├── Login.tsx
│   │   ├── Register.tsx
│   │   ├── CustomerDashboard.tsx
│   │   ├── AdminDashboard.tsx
│   │   ├── NotFound.tsx
│   │   └── About.tsx
│   │
│   ├── store/
│   │   ├── authStore.ts          # Zustand: user, token, login, logout
│   │   ├── cartStore.ts          # Zustand: items, add, remove, update
│   │   ├── uiStore.ts            # Zustand: modals, drawers, loading
│   │   └── index.ts              # Export all stores
│   │
│   ├── hooks/
│   │   ├── useAuth.ts            # Auth helpers
│   │   ├── useCart.ts            # Cart operations
│   │   ├── useProducts.ts        # Product queries
│   │   ├── useOrders.ts          # Order queries
│   │   ├── useDebounce.ts        # Debounce utility
│   │   └── useMediaQuery.ts      # Responsive helpers
│   │
│   ├── lib/
│   │   ├── api.ts                # Axios instance with interceptors
│   │   ├── stripe.ts             # Stripe.js initialization
│   │   ├── analytics.ts          # GA4 tracking
│   │   └── sentry.ts             # Error tracking
│   │
│   ├── utils/
│   │   ├── format.ts             # Currency, date formatting
│   │   ├── validation.ts         # Zod schemas
│   │   ├── storage.ts            # localStorage helpers
│   │   └── constants.ts          # App constants
│   │
│   ├── styles/
│   │   ├── globals.css           # Global styles, Tailwind imports
│   │   └── animations.css        # Custom CSS animations (if needed)
│   │
│   ├── types/
│   │   └── index.ts              # Re-export from shared/
│   │
│   ├── App.tsx                   # Root component
│   ├── main.tsx                  # Entry point
│   ├── router.tsx                # React Router setup
│   └── vite-env.d.ts             # Vite types
│
├── .env.development
├── .env.production
├── .eslintrc.json
├── .prettierrc
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

---

## Backend Structure (`server/`)

```
server/
├── src/
│   ├── routes/
│   │   ├── auth.ts               # Auth endpoints
│   │   ├── products.ts           # Product CRUD
│   │   ├── cart.ts               # Cart operations
│   │   ├── inventory.ts          # Inventory management
│   │   ├── checkout.ts           # Checkout flow
│   │   ├── orders.ts             # Order queries
│   │   ├── reviews.ts            # Review system
│   │   ├── wishlist.ts           # Wishlist operations
│   │   ├── customer.ts           # Customer dashboard
│   │   ├── admin.ts              # Admin operations
│   │   ├── upload.ts             # Image upload to R2
│   │   └── webhooks.ts           # Stripe webhooks
│   │
│   ├── middleware/
│   │   ├── auth.ts               # JWT verification
│   │   ├── rbac.ts               # Role-based access control
│   │   ├── rateLimit.ts          # Rate limiting
│   │   ├── cors.ts               # CORS configuration
│   │   ├── errorHandler.ts      # Global error handling
│   │   └── logger.ts             # Request logging
│   │
│   ├── services/
│   │   ├── authService.ts        # Auth business logic
│   │   ├── productService.ts     # Product operations
│   │   ├── cartService.ts        # Cart logic
│   │   ├── inventoryService.ts   # Stock management
│   │   ├── orderService.ts       # Order creation & management
│   │   ├── reviewService.ts      # Review logic
│   │   ├── wishlistService.ts    # Wishlist operations
│   │   ├── emailService.ts       # Resend email sending
│   │   ├── stripeService.ts      # Stripe integration
│   │   └── uploadService.ts      # R2 upload logic
│   │
│   ├── db/
│   │   ├── client.ts             # D1 client initialization
│   │   ├── queries/
│   │   │   ├── users.ts          # User queries
│   │   │   ├── products.ts       # Product queries
│   │   │   ├── cart.ts           # Cart queries
│   │   │   ├── orders.ts         # Order queries
│   │   │   ├── reviews.ts        # Review queries
│   │   │   └── inventory.ts      # Inventory queries
│   │   └── schema.ts             # Drizzle schema (imported from database/)
│   │
│   ├── utils/
│   │   ├── jwt.ts                # JWT sign/verify
│   │   ├── hash.ts               # bcrypt helpers
│   │   ├── validation.ts         # Zod schemas
│   │   ├── errors.ts             # Custom error classes
│   │   ├── response.ts           # Standard response format
│   │   └── constants.ts          # App constants
│   │
│   ├── types/
│   │   ├── env.ts                # Cloudflare env bindings
│   │   └── index.ts              # Re-export from shared/
│   │
│   └── index.ts                  # Hono app entry point
│
├── .dev.vars                     # Local environment variables
├── .eslintrc.json
├── .prettierrc
├── package.json
├── tsconfig.json
└── wrangler.toml                 # Cloudflare Workers config
```

---

## Database Structure (`database/`)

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
│
├── schema.ts                     # Drizzle ORM schema
├── migrate.ts                    # Migration runner script
└── seed.ts                       # Seed data for development
```

---

## Shared Types (`shared/`)

```
shared/
├── types/
│   ├── user.ts                   # User, Role types
│   ├── product.ts                # Product, Category types
│   ├── cart.ts                   # Cart, CartItem types
│   ├── order.ts                  # Order, OrderItem, OrderStatus types
│   ├── review.ts                 # Review types
│   ├── wishlist.ts               # Wishlist types
│   ├── api.ts                    # API request/response types
│   └── index.ts                  # Export all types
│
├── schemas/
│   ├── auth.ts                   # Zod schemas for auth
│   ├── product.ts                # Zod schemas for products
│   ├── cart.ts                   # Zod schemas for cart
│   ├── order.ts                  # Zod schemas for orders
│   ├── review.ts                 # Zod schemas for reviews
│   └── index.ts                  # Export all schemas
│
└── constants/
    ├── roles.ts                  # Role constants
    ├── statuses.ts               # Order/payment status constants
    ├── categories.ts             # Product categories
    └── index.ts                  # Export all constants
```

---

## Documentation (`docs/`)

```
docs/
├── 01-TECH-STACK.md              # Tech stack specification
├── 02-DATABASE-SCHEMA.md         # Database design
├── 03-API-ENDPOINTS.md           # API documentation
├── 04-FOLDER-STRUCTURE.md        # This file
├── 05-AUTH-FLOW.md               # Authentication flow diagram
├── 06-RBAC.md                    # Role-based access control
├── 07-DEPLOYMENT.md              # Deployment pipeline
├── 08-ANIMATION-GUIDE.md         # Framer Motion patterns
├── PHASE-1-CHECKLIST.md          # Phase 1 testing checklist
├── PHASE-2-CHECKLIST.md          # Phase 2 testing checklist
├── PHASE-3-CHECKLIST.md          # Phase 3 testing checklist
├── PHASE-4-CHECKLIST.md          # Phase 4 testing checklist
└── PHASE-5-CHECKLIST.md          # Phase 5 testing checklist
```

---

## GitHub Workflows (`.github/workflows/`)

```
.github/
└── workflows/
    ├── deploy-frontend.yml       # Deploy client to Cloudflare Pages
    ├── deploy-backend.yml        # Deploy server to Cloudflare Workers
    ├── run-tests.yml             # Run tests on PR
    └── lint.yml                  # Lint code on PR
```

---

## Configuration Files

### Root `package.json`
```json
{
  "name": "resilient-clothing",
  "version": "1.0.0",
  "private": true,
  "workspaces": [
    "client",
    "server",
    "shared"
  ],
  "scripts": {
    "dev": "npm run dev --workspace=client & npm run dev --workspace=server",
    "build": "npm run build --workspace=client && npm run build --workspace=server",
    "test": "npm run test --workspace=client && npm run test --workspace=server",
    "lint": "npm run lint --workspace=client && npm run lint --workspace=server",
    "format": "prettier --write \"**/*.{ts,tsx,js,jsx,json,md}\"",
    "db:migrate:dev": "wrangler d1 execute resilient-db-dev --file=./database/migrations/*.sql",
    "db:migrate:prod": "wrangler d1 execute resilient-db-prod --file=./database/migrations/*.sql"
  },
  "devDependencies": {
    "prettier": "^3.3.3",
    "husky": "^9.1.6",
    "lint-staged": "^15.2.10"
  }
}
```

### Client `.env.development`
```env
VITE_API_URL=http://localhost:8787
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
VITE_GA_MEASUREMENT_ID=G-...
VITE_SENTRY_DSN=https://...
```

### Client `.env.production`
```env
VITE_API_URL=https://api.resilientclothing.com
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
VITE_GA_MEASUREMENT_ID=G-...
VITE_SENTRY_DSN=https://...
```

### Server `.dev.vars`
```env
ENVIRONMENT=development
JWT_SECRET=your-jwt-secret-here
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
RESEND_API_KEY=re_...
FRONTEND_URL=http://localhost:5173
```

### Server `wrangler.toml`
```toml
name = "resilient-api"
main = "src/index.ts"
compatibility_date = "2025-10-29"

[env.development]
vars = { ENVIRONMENT = "development" }
[[env.development.d1_databases]]
binding = "DB"
database_name = "resilient-db-dev"
database_id = "..."

[[env.development.r2_buckets]]
binding = "IMAGES"
bucket_name = "resilient-images-dev"

[env.production]
vars = { ENVIRONMENT = "production" }
[[env.production.d1_databases]]
binding = "DB"
database_name = "resilient-db-prod"
database_id = "..."

[[env.production.r2_buckets]]
binding = "IMAGES"
bucket_name = "resilient-images-prod"
```

---

## Git Ignore

### Root `.gitignore`
```
# Dependencies
node_modules/
.pnpm-store/

# Environment
.env
.env.local
.env.*.local
.dev.vars

# Build outputs
dist/
build/
.wrangler/

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Logs
*.log
npm-debug.log*

# Testing
coverage/
.nyc_output/

# Temporary
.tmp/
temp/
```

---

## Key Design Decisions

### Monorepo Structure
- **Why:** Shared types, consistent tooling, atomic commits
- **Tool:** npm workspaces (built-in, no extra dependencies)

### Separate Frontend/Backend
- **Why:** Independent deployment, clear boundaries, scalability
- **Deploy:** Cloudflare Pages (client) + Workers (server)

### Shared Types Package
- **Why:** Type safety across frontend/backend, single source of truth
- **Import:** `import type { User } from '@resilient/shared';`

### Database Migrations
- **Why:** Version control for schema, reproducible deployments
- **Tool:** Raw SQL + Drizzle ORM for queries

### Component Organization
- **Why:** Feature-based grouping, easy to find, scales well
- **Pattern:** `components/{feature}/{Component}.tsx`

### Service Layer
- **Why:** Separate business logic from routes, testable, reusable
- **Pattern:** Routes → Services → DB Queries

---

## File Naming Conventions

### TypeScript Files
- **Components:** PascalCase (`ProductCard.tsx`)
- **Utilities:** camelCase (`formatCurrency.ts`)
- **Types:** camelCase (`user.ts`)
- **Constants:** camelCase (`roles.ts`)

### Database Files
- **Migrations:** Numbered (`0001_create_users.sql`)
- **Schema:** camelCase (`schema.ts`)

### Documentation
- **Numbered:** `01-TECH-STACK.md`
- **Descriptive:** `PHASE-1-CHECKLIST.md`

---

## Import Aliases

### Client `tsconfig.json`
```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"],
      "@/components/*": ["./src/components/*"],
      "@/pages/*": ["./src/pages/*"],
      "@/store/*": ["./src/store/*"],
      "@/hooks/*": ["./src/hooks/*"],
      "@/lib/*": ["./src/lib/*"],
      "@/utils/*": ["./src/utils/*"],
      "@resilient/shared": ["../shared/types/index.ts"]
    }
  }
}
```

### Server `tsconfig.json`
```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"],
      "@/routes/*": ["./src/routes/*"],
      "@/services/*": ["./src/services/*"],
      "@/middleware/*": ["./src/middleware/*"],
      "@/db/*": ["./src/db/*"],
      "@/utils/*": ["./src/utils/*"],
      "@resilient/shared": ["../shared/types/index.ts"]
    }
  }
}
```

---

## Next Steps

1. ✅ Folder structure defined
2. ⏭️ Create authentication flow diagram
3. ⏭️ Define RBAC specification
4. ⏭️ Design deployment pipeline
5. ⏭️ Begin Phase 1 implementation
