# RESILIENT E-COMMERCE - TECH STACK SPECIFICATION

**Date:** October 29, 2025  
**Phase:** 0 - Planning

---

## Frontend Stack

### Core Framework
- **React:** 18.3+ (latest stable)
- **Build Tool:** Vite 5.4+ (fast HMR, optimized builds)
- **Language:** TypeScript 5.5+ (strict mode enabled)
- **Styling:** TailwindCSS 3.4+ (utility-first, custom config)

### Animation Library (October 2025 Modern Approach)
**Replace inline CSS animations with Framer Motion 11.5+**

#### Why Framer Motion?
- **Performance:** GPU-accelerated, optimized for React
- **Developer Experience:** Declarative API, TypeScript support
- **Features:** Layout animations, gesture handling, scroll triggers
- **Bundle Size:** Tree-shakeable, ~30KB gzipped
- **Maintenance:** Active development, excellent docs

#### Migration Plan from Prototype
```typescript
// OLD (Inline CSS Keyframes)
<div style={{ animation: 'slideUp 1.2s cubic-bezier(0.16, 1, 0.3, 1)' }}>
  <h1>{title}</h1>
</div>

// NEW (Framer Motion)
import { motion } from 'framer-motion';

<motion.div
  initial={{ opacity: 0, y: 60 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
>
  <h1>{title}</h1>
</motion.div>
```

#### Animation Patterns to Implement
1. **Page Transitions:** `AnimatePresence` for route changes
2. **Scroll Animations:** `useScroll` + `useTransform` for parallax
3. **Hover/Tap:** `whileHover`, `whileTap` for interactive elements
4. **Stagger:** `staggerChildren` for product grid reveals
5. **Layout:** `layout` prop for smooth position changes
6. **Spring Physics:** Natural motion with `type: "spring"`

### State Management
- **Zustand 4.5+:** Lightweight, no boilerplate
  - Cart store
  - Auth store
  - UI state (modals, drawers)

### Forms & Validation
- **React Hook Form 7.53+:** Performance-focused forms
- **Zod 3.23+:** TypeScript-first schema validation

### HTTP Client
- **Axios 1.7+:** 
  - Request/response interceptors
  - JWT token injection
  - Error handling

### Routing
- **React Router 6.26+:** 
  - Nested routes
  - Protected routes
  - Lazy loading

### UI Components
- **Lucide React 0.441+:** Modern icon library (already in prototype)
- **Headless UI 2.1+:** Accessible components (modals, dropdowns)

---

## Backend Stack

### Runtime & Framework
- **Cloudflare Workers:** V8 isolates, edge computing
- **Hono 4.6+:** Ultra-fast web framework
  - Lightweight (~13KB)
  - TypeScript native
  - Middleware support
  - Edge-optimized

### Language & ORM
- **TypeScript 5.5+:** Strict mode, shared types
- **Drizzle ORM 0.33+:** 
  - Type-safe queries
  - Edge-compatible
  - Zero dependencies
  - SQL-like syntax

### Database & Storage
- **Cloudflare D1:** SQLite at edge
  - Free tier: 5GB storage
  - Low latency
  - SQL-based
- **Cloudflare R2:** S3-compatible object storage
  - Free tier: 10GB storage
  - Image hosting
  - No egress fees

### Authentication
- **JWT:** JSON Web Tokens
  - Library: `jose 5.9+` (edge-compatible)
  - Access token: 7 days
  - Refresh token: 30 days
- **Password Hashing:** `bcrypt.js 2.4+`
  - Cost factor: 12
  - Secure, battle-tested

### Validation
- **Zod 3.23+:** Shared schemas with frontend

### External Services
- **Stripe API 16.12+:** Payment processing (test mode)
- **Resend API 4.0+:** Transactional emails
  - Order confirmations
  - Password resets
  - Shipping notifications

---

## Development Tools

### Package Management
- **npm 10+:** Workspaces for monorepo

### Code Quality
- **ESLint 9+:** TypeScript rules, React hooks
- **Prettier 3.3+:** Consistent formatting
- **Husky 9+:** Git hooks
- **lint-staged:** Pre-commit linting

### Testing
- **Vitest 2+:** Unit tests (Vite-native)
- **Playwright 1.48+:** E2E tests
- **Testing Library:** React component tests

### CI/CD
- **GitHub Actions:** Automated workflows
  - Lint & test on PR
  - Deploy on merge to main
  - Separate dev/prod pipelines

---

## Infrastructure

### Hosting & CDN
- **Cloudflare Pages:** Frontend hosting
  - Automatic builds from Git
  - Global CDN
  - Free SSL
- **Cloudflare Workers:** Backend API
  - Deploy to 300+ locations
  - 10ms CPU limit per request
  - Stateless architecture

### Security
- **Cloudflare WAF:** Web Application Firewall
- **Bot Fight Mode:** DDoS protection
- **Rate Limiting:** Custom middleware
- **HTTPS:** Automatic, enforced

### Monitoring
- **Sentry 8+:** Error tracking
  - Frontend errors
  - Backend exceptions
  - Performance monitoring
- **Google Analytics 4:** User analytics
  - Page views
  - E-commerce events
  - Conversion tracking
- **Cloudflare Analytics:** Built-in metrics

### Environment Management
- **Development:**
  - D1 database: `resilient-db-dev`
  - R2 bucket: `resilient-images-dev`
  - Frontend: `http://localhost:5173`
  - Backend: `http://localhost:8787`
- **Production:**
  - D1 database: `resilient-db-prod`
  - R2 bucket: `resilient-images-prod`
  - Frontend: `https://resilientclothing.com`
  - Backend: `https://api.resilientclothing.com`

---

## Design Preservation

### From Prototype
✅ **Keep:**
- Black/white/zinc-900 color scheme
- Intro video screen experience
- Hero "TRANSCEND THE ORDINARY" layout
- Product grid hover effects
- Modal carousel functionality
- Typography tracking and spacing
- 300ms transition timing
- Mobile-first responsive breakpoints
- Touch-friendly 44x44px targets

🔄 **Modernize:**
- CSS keyframe animations → Framer Motion
- Inline styles → Tailwind utilities
- localStorage auth → JWT + httpOnly cookies
- Hardcoded products → D1 database
- Client-only state → Server-backed cart

---

## Performance Targets

### Lighthouse Scores (Desktop)
- Performance: >90
- Accessibility: >95
- Best Practices: >95
- SEO: >90

### Core Web Vitals
- **FCP** (First Contentful Paint): <1.5s
- **LCP** (Largest Contentful Paint): <2.5s
- **TTI** (Time to Interactive): <3s
- **CLS** (Cumulative Layout Shift): <0.1

### Optimization Strategies
1. **Code Splitting:** React.lazy() for routes
2. **Image Optimization:** WebP format, lazy loading
3. **Font Loading:** Preload critical fonts
4. **Caching:** Service worker for static assets
5. **Bundle Size:** Tree-shaking, minification
6. **Edge Computing:** Cloudflare Workers for low latency

---

## Dependencies Summary

### Frontend (`client/package.json`)
```json
{
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.26.2",
    "framer-motion": "^11.5.4",
    "zustand": "^4.5.5",
    "axios": "^1.7.7",
    "react-hook-form": "^7.53.0",
    "zod": "^3.23.8",
    "@headlessui/react": "^2.1.8",
    "lucide-react": "^0.441.0",
    "@stripe/stripe-js": "^4.7.0",
    "@stripe/react-stripe-js": "^2.8.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.2",
    "vite": "^5.4.8",
    "typescript": "^5.5.4",
    "tailwindcss": "^3.4.13",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.47",
    "eslint": "^9.11.1",
    "prettier": "^3.3.3",
    "@types/react": "^18.3.10",
    "@types/react-dom": "^18.3.0",
    "vitest": "^2.1.1",
    "@testing-library/react": "^16.0.1",
    "@playwright/test": "^1.48.0"
  }
}
```

### Backend (`server/package.json`)
```json
{
  "dependencies": {
    "hono": "^4.6.3",
    "drizzle-orm": "^0.33.0",
    "jose": "^5.9.3",
    "bcryptjs": "^2.4.3",
    "zod": "^3.23.8",
    "stripe": "^16.12.0",
    "resend": "^4.0.0"
  },
  "devDependencies": {
    "wrangler": "^3.78.12",
    "typescript": "^5.5.4",
    "drizzle-kit": "^0.24.2",
    "@cloudflare/workers-types": "^4.20241011.0",
    "vitest": "^2.1.1"
  }
}
```

---

## Next Steps

1. ✅ Tech stack defined
2. ⏭️ Database schema design
3. ⏭️ API endpoint mapping
4. ⏭️ Folder structure creation
5. ⏭️ Authentication flow diagram
6. ⏭️ RBAC specification
7. ⏭️ Deployment pipeline design
