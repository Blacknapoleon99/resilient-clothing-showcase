# RESILIENT E-COMMERCE - DEPLOYMENT PIPELINE

**Date:** October 29, 2025  
**Phase:** 0 - Planning

---

## Deployment Architecture

```
GitHub Repository
    ↓
GitHub Actions (CI/CD)
    ↓
┌─────────────────┬──────────────────┐
│   Frontend      │    Backend       │
│ Cloudflare Pages│ Cloudflare Workers│
└─────────────────┴──────────────────┘
         ↓                 ↓
    ┌────────────────────────────┐
    │   Cloudflare D1 (Database) │
    │   Cloudflare R2 (Storage)  │
    └────────────────────────────┘
```

---

## Environments

### Development
- **Frontend:** `http://localhost:5173` (Vite dev server)
- **Backend:** `http://localhost:8787` (Wrangler dev)
- **Database:** `resilient-db-dev` (D1)
- **Storage:** `resilient-images-dev` (R2)
- **Branch:** `develop`

### Production
- **Frontend:** `https://resilientclothing.com` (Cloudflare Pages)
- **Backend:** `https://api.resilientclothing.com` (Cloudflare Workers)
- **Database:** `resilient-db-prod` (D1)
- **Storage:** `resilient-images-prod` (R2)
- **Branch:** `main`

---

## Prerequisites Setup

### 1. Cloudflare Account Setup
```bash
# Already configured
CLOUDFLARE_ACCOUNT_ID=<CLOUDFLARE_ACCOUNT_ID>
CF_TOKEN_PLACEHOLDER=replace_me
```

### 2. Create D1 Databases
```bash
# Development
wrangler d1 create resilient-db-dev
# Output: database_id = "abc123..."

# Production
wrangler d1 create resilient-db-prod
# Output: database_id = "xyz789..."
```

### 3. Create R2 Buckets
```bash
# Development
wrangler r2 bucket create resilient-images-dev

# Production
wrangler r2 bucket create resilient-images-prod
```

### 4. Generate JWT Secret
```bash
# Windows PowerShell
$bytes = New-Object byte[] 32
[Security.Cryptography.RNGCryptoServiceProvider]::Create().GetBytes($bytes)
[Convert]::ToBase64String($bytes)

# Output: Store in GitHub Secrets as JWT_SECRET
```

### 5. Get Stripe Keys
```
1. Go to: https://dashboard.stripe.com/test/apikeys
2. Copy "Secret key" (starts with sk_test_)
3. Store in GitHub Secrets as STRIPE_SECRET_KEY
4. Set up webhook endpoint (after backend deployed)
5. Copy webhook secret as STRIPE_WEBHOOK_SECRET
```

### 6. Resend API Key
```
Already configured:
RESEND_API_KEY=re_replace_me
```

---

## GitHub Secrets Configuration

Navigate to: `Settings → Secrets and variables → Actions → New repository secret`

### Required Secrets
```
CLOUDFLARE_ACCOUNT_ID=<CLOUDFLARE_ACCOUNT_ID>
CF_TOKEN_PLACEHOLDER=replace_me
D1_DATABASE_ID_DEV=<from wrangler d1 create>
D1_DATABASE_ID_PROD=<from wrangler d1 create>
JWT_SECRET=<generated base64 string>
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
RESEND_API_KEY=re_replace_me
```

---

## GitHub Actions Workflows

### 1. Lint & Test (`.github/workflows/lint-test.yml`)
```yaml
name: Lint & Test

on:
  pull_request:
    branches: [develop, main]
  push:
    branches: [develop, main]

jobs:
  lint-test-frontend:
    name: Frontend Lint & Test
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./client
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: client/package-lock.json
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run ESLint
        run: npm run lint
      
      - name: Run Prettier
        run: npm run format:check
      
      - name: Run tests
        run: npm run test
  
  lint-test-backend:
    name: Backend Lint & Test
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./server
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: server/package-lock.json
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run ESLint
        run: npm run lint
      
      - name: Run Prettier
        run: npm run format:check
      
      - name: Run tests
        run: npm run test
```

### 2. Deploy Backend (`.github/workflows/deploy-backend.yml`)
```yaml
name: Deploy Backend

on:
  push:
    branches:
      - develop
      - main
    paths:
      - 'server/**'
      - 'shared/**'
      - 'database/**'
      - '.github/workflows/deploy-backend.yml'

jobs:
  deploy:
    name: Deploy to Cloudflare Workers
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./server
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: server/package-lock.json
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm run test
      
      - name: Determine environment
        id: env
        run: |
          if [ "${{ github.ref }}" == "refs/heads/main" ]; then
            echo "environment=production" >> $GITHUB_OUTPUT
            echo "db_id=${{ secrets.D1_DATABASE_ID_PROD }}" >> $GITHUB_OUTPUT
          else
            echo "environment=development" >> $GITHUB_OUTPUT
            echo "db_id=${{ secrets.D1_DATABASE_ID_DEV }}" >> $GITHUB_OUTPUT
          fi
      
      - name: Run database migrations
        run: |
          npm install -g wrangler
          for file in ../database/migrations/*.sql; do
            wrangler d1 execute ${{ steps.env.outputs.db_id }} --file="$file" --env=${{ steps.env.outputs.environment }}
          done
        env:
          CF_TOKEN_PLACEHOLDER: ${{ secrets.CF_TOKEN_PLACEHOLDER }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
      
      - name: Deploy to Cloudflare Workers
        run: npx wrangler deploy --env=${{ steps.env.outputs.environment }}
        env:
          CF_TOKEN_PLACEHOLDER: ${{ secrets.CF_TOKEN_PLACEHOLDER }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
      
      - name: Set secrets
        run: |
          npx wrangler secret put JWT_SECRET --env=${{ steps.env.outputs.environment }} <<< "${{ secrets.JWT_SECRET }}"
          npx wrangler secret put STRIPE_SECRET_KEY --env=${{ steps.env.outputs.environment }} <<< "${{ secrets.STRIPE_SECRET_KEY }}"
          npx wrangler secret put STRIPE_WEBHOOK_SECRET --env=${{ steps.env.outputs.environment }} <<< "${{ secrets.STRIPE_WEBHOOK_SECRET }}"
          npx wrangler secret put RESEND_API_KEY --env=${{ steps.env.outputs.environment }} <<< "${{ secrets.RESEND_API_KEY }}"
        env:
          CF_TOKEN_PLACEHOLDER: ${{ secrets.CF_TOKEN_PLACEHOLDER }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
```

### 3. Deploy Frontend (`.github/workflows/deploy-frontend.yml`)
```yaml
name: Deploy Frontend

on:
  push:
    branches:
      - develop
      - main
    paths:
      - 'client/**'
      - 'shared/**'
      - '.github/workflows/deploy-frontend.yml'

jobs:
  deploy:
    name: Deploy to Cloudflare Pages
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./client
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: client/package-lock.json
      
      - name: Install dependencies
        run: npm ci
      
      - name: Determine environment
        id: env
        run: |
          if [ "${{ github.ref }}" == "refs/heads/main" ]; then
            echo "environment=production" >> $GITHUB_OUTPUT
            echo "api_url=https://api.resilientclothing.com" >> $GITHUB_OUTPUT
            echo "project_name=resilient-clothing" >> $GITHUB_OUTPUT
          else
            echo "environment=development" >> $GITHUB_OUTPUT
            echo "api_url=https://api-dev.resilientclothing.com" >> $GITHUB_OUTPUT
            echo "project_name=resilient-clothing-dev" >> $GITHUB_OUTPUT
          fi
      
      - name: Build
        run: npm run build
        env:
          VITE_API_URL: ${{ steps.env.outputs.api_url }}
          VITE_STRIPE_PUBLISHABLE_KEY: ${{ secrets.STRIPE_PUBLISHABLE_KEY }}
          VITE_GA_MEASUREMENT_ID: ${{ secrets.GA_MEASUREMENT_ID }}
          VITE_SENTRY_DSN: ${{ secrets.SENTRY_DSN }}
      
      - name: Deploy to Cloudflare Pages
        uses: cloudflare/pages-action@v1
        with:
          apiToken: ${{ secrets.CF_TOKEN_PLACEHOLDER }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          projectName: ${{ steps.env.outputs.project_name }}
          directory: ./client/dist
          gitHubToken: ${{ secrets.GITHUB_TOKEN }}
```

### 4. E2E Tests (`.github/workflows/e2e-tests.yml`)
```yaml
name: E2E Tests

on:
  pull_request:
    branches: [main]
  schedule:
    - cron: '0 0 * * *' # Daily at midnight

jobs:
  test:
    name: Playwright E2E Tests
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - name: Install dependencies
        run: npm ci
        working-directory: ./client
      
      - name: Install Playwright
        run: npx playwright install --with-deps
        working-directory: ./client
      
      - name: Run Playwright tests
        run: npm run test:e2e
        working-directory: ./client
        env:
          PLAYWRIGHT_TEST_BASE_URL: https://resilient-clothing-dev.pages.dev
      
      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: client/playwright-report/
          retention-days: 30
```

---

## Wrangler Configuration

### `server/wrangler.toml`
```toml
name = "resilient-api"
main = "src/index.ts"
compatibility_date = "2025-10-29"
node_compat = true

# Development environment
[env.development]
name = "resilient-api-dev"
vars = { 
  ENVIRONMENT = "development",
  FRONTEND_URL = "http://localhost:5173"
}

[[env.development.d1_databases]]
binding = "DB"
database_name = "resilient-db-dev"
database_id = "YOUR_DEV_DB_ID"

[[env.development.r2_buckets]]
binding = "IMAGES"
bucket_name = "resilient-images-dev"

# Production environment
[env.production]
name = "resilient-api"
vars = { 
  ENVIRONMENT = "production",
  FRONTEND_URL = "https://resilientclothing.com"
}

[[env.production.d1_databases]]
binding = "DB"
database_name = "resilient-db-prod"
database_id = "YOUR_PROD_DB_ID"

[[env.production.r2_buckets]]
binding = "IMAGES"
bucket_name = "resilient-images-prod"

# Routes (production only)
[[env.production.routes]]
pattern = "api.resilientclothing.com/*"
zone_name = "resilientclothing.com"
```

---

## Local Development

### Start Development Servers

**Terminal 1 - Backend:**
```bash
cd server
npm install
npm run dev
# Runs on http://localhost:8787
```

**Terminal 2 - Frontend:**
```bash
cd client
npm install
npm run dev
# Runs on http://localhost:5173
```

### Environment Files

**`server/.dev.vars`** (gitignored):
```env
ENVIRONMENT=development
JWT_SECRET=your-local-jwt-secret
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
RESEND_API_KEY=re_...
FRONTEND_URL=http://localhost:5173
```

**`client/.env.development`** (gitignored):
```env
VITE_API_URL=http://localhost:8787
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
VITE_GA_MEASUREMENT_ID=G-...
VITE_SENTRY_DSN=https://...
```

---

## Database Migrations

### Manual Migration (Development)
```bash
cd database
wrangler d1 execute resilient-db-dev --file=./migrations/0001_create_users.sql
```

### Automated Migration (CI/CD)
Handled by GitHub Actions in `deploy-backend.yml`

### Migration Script
```bash
# database/migrate.sh
#!/bin/bash

ENV=$1 # "development" or "production"

if [ "$ENV" == "production" ]; then
  DB_ID=$D1_DATABASE_ID_PROD
else
  DB_ID=$D1_DATABASE_ID_DEV
fi

for file in migrations/*.sql; do
  echo "Running migration: $file"
  wrangler d1 execute $DB_ID --file="$file" --env=$ENV
done

echo "Migrations complete!"
```

---

## Rollback Strategy

### Backend Rollback
```bash
# List deployments
wrangler deployments list --env=production

# Rollback to previous version
wrangler rollback <deployment-id> --env=production
```

### Frontend Rollback
```bash
# Via Cloudflare Dashboard:
# 1. Go to Workers & Pages → resilient-clothing
# 2. Click "Deployments" tab
# 3. Find previous deployment
# 4. Click "Rollback to this deployment"
```

### Database Rollback
- **Strategy:** Create down migrations for each up migration
- **File:** `migrations/0001_create_users_down.sql`
- **Manual:** Run down migrations in reverse order

---

## Monitoring & Alerts

### Cloudflare Analytics
- **Workers:** Request count, errors, CPU time
- **Pages:** Page views, bandwidth, build time
- **D1:** Query count, latency
- **R2:** Storage usage, requests

### Sentry Error Tracking
```typescript
// client/src/lib/sentry.ts
import * as Sentry from '@sentry/react';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  integrations: [
    new Sentry.BrowserTracing(),
    new Sentry.Replay(),
  ],
  tracesSampleRate: 1.0,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
});
```

### Google Analytics 4
```typescript
// client/src/lib/analytics.ts
import ReactGA from 'react-ga4';

ReactGA.initialize(import.meta.env.VITE_GA_MEASUREMENT_ID);

export const trackPageView = (path: string) => {
  ReactGA.send({ hitType: 'pageview', page: path });
};

export const trackEvent = (category: string, action: string, label?: string) => {
  ReactGA.event({ category, action, label });
};
```

---

## Performance Optimization

### Frontend
- **Code Splitting:** React.lazy() for routes
- **Image Optimization:** WebP format, lazy loading
- **Caching:** Service worker for static assets
- **Bundle Size:** Tree-shaking, minification

### Backend
- **Edge Computing:** Cloudflare Workers (300+ locations)
- **Database:** D1 at edge, indexed queries
- **Caching:** Cloudflare Cache API for products
- **Rate Limiting:** Prevent abuse

### CDN
- **Cloudflare:** Automatic global CDN
- **Cache Rules:** Static assets cached for 1 year
- **Compression:** Brotli/Gzip automatic

---

## Security Checklist

- ✅ HTTPS enforced (Cloudflare automatic)
- ✅ CORS restricted to frontend domain
- ✅ JWT tokens with expiration
- ✅ httpOnly cookies for refresh tokens
- ✅ Rate limiting on auth endpoints
- ✅ Input validation (Zod schemas)
- ✅ SQL injection prevention (parameterized queries)
- ✅ XSS prevention (React escaping)
- ✅ CSRF protection (SameSite cookies)
- ✅ Secrets in environment variables (not code)
- ✅ Cloudflare WAF enabled
- ✅ Bot Fight Mode enabled

---

## Deployment Checklist

### Before First Deploy
- [ ] Create D1 databases (dev + prod)
- [ ] Create R2 buckets (dev + prod)
- [ ] Generate JWT secret
- [ ] Get Stripe API keys
- [ ] Configure GitHub Secrets
- [ ] Update `wrangler.toml` with database IDs
- [ ] Run database migrations locally
- [ ] Test locally (frontend + backend)

### Deploy to Development
- [ ] Push to `develop` branch
- [ ] GitHub Actions runs tests
- [ ] Backend deploys to Workers (dev)
- [ ] Frontend deploys to Pages (dev)
- [ ] Run smoke tests on dev environment
- [ ] Verify database migrations applied

### Deploy to Production
- [ ] Create PR from `develop` to `main`
- [ ] Code review
- [ ] Merge PR
- [ ] GitHub Actions runs tests
- [ ] Backend deploys to Workers (prod)
- [ ] Frontend deploys to Pages (prod)
- [ ] Run smoke tests on prod environment
- [ ] Monitor error rates (Sentry)
- [ ] Verify analytics (GA4)

### Post-Deploy
- [ ] Test critical user flows (register, login, checkout)
- [ ] Verify Stripe webhooks working
- [ ] Check email delivery (Resend)
- [ ] Monitor Cloudflare Analytics
- [ ] Update documentation if needed

---

## Custom Domain Setup

### Backend (api.resilientclothing.com)
```bash
# 1. Add custom domain in Cloudflare Workers
wrangler domains add api.resilientclothing.com --env=production

# 2. DNS will be configured automatically
```

### Frontend (resilientclothing.com)
```
1. Go to Cloudflare Pages → resilient-clothing
2. Click "Custom domains" tab
3. Add "resilientclothing.com"
4. Add "www.resilientclothing.com" (redirect to apex)
5. DNS records created automatically
```

---

## Troubleshooting

### Build Fails
```bash
# Check logs in GitHub Actions
# Common issues:
# - Missing environment variables
# - TypeScript errors
# - Test failures
```

### Deployment Fails
```bash
# Check Wrangler logs
wrangler tail --env=production

# Common issues:
# - Invalid wrangler.toml
# - Missing secrets
# - Database migration errors
```

### Runtime Errors
```bash
# Check Sentry dashboard
# Check Cloudflare Workers logs
# Check browser console (frontend)
```

---

## Next Steps

1. ✅ Deployment pipeline designed
2. ⏭️ Set up GitHub repository
3. ⏭️ Configure GitHub Secrets
4. ⏭️ Create GitHub Actions workflows
5. ⏭️ Test deployment to development
6. ⏭️ Begin Phase 1 implementation
