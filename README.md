# Resilient Clothing Showcase

Public-safe portfolio version of a full-stack e-commerce platform for a streetwear brand. This repository keeps the engineering structure visible while replacing private production data, credentials, deployment identifiers, and media with placeholders.

## What This Demonstrates

- React, TypeScript, Vite, Tailwind, Framer Motion, Zustand frontend
- Cloudflare Workers API built with Hono
- Cloudflare D1 schema and migration structure
- R2-style media library architecture
- JWT auth, RBAC, admin dashboard, order management, inventory, discounts, and analytics flows
- Stripe Checkout and webhook integration points using placeholder configuration only
- Resend transactional email integration points using placeholder configuration only
- Expo/React Native mobile companion app structure

## Repository Safety

This showcase intentionally does not include:

- `.env`, `.dev.vars`, production `wrangler.toml`, or real deployment config
- API keys, JWT secrets, webhook secrets, Cloudflare account IDs, D1 IDs, or R2 bucket IDs
- Customer, order, admin, or transaction records
- Private agent/editor state
- Original private media, racing/media assets, generated product feed exports, or local machine paths
- Original git history

Use `.env.example` and `server/wrangler.toml.example` as templates for local development.

## Local Setup

```bash
# Frontend
cd client
npm install
npm run dev

# API, in another terminal
cd server
npm install
copy .dev.vars.example .dev.vars
copy wrangler.toml.example wrangler.toml
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:8787` by default. Override with `RSLNT_PROXY_TARGET` if your local Worker runs elsewhere.

## Environment

Create local-only files from the examples:

- `.env.example` for app-level values
- `server/.dev.vars.example` for Worker secrets
- `server/wrangler.toml.example` for Cloudflare resources

All values are placeholders. Use your own test resources and never commit local secrets.

## Demo Data And Media

The public version uses fake emails, fake preview codes, placeholder campaign artwork, and placeholder product visuals. The original private product/media exports were removed so this can be shared as a code portfolio project.

## Useful Commands

```bash
cd client
npm run build
npm run typecheck
npm run lint

cd ../server
npm run typecheck
npm test
npm run lint
```

## Architecture Notes

The app is split into `client`, `server`, `database`, and `mobile` workspaces. The frontend owns the storefront and admin UI. The Worker API owns auth, checkout session creation, webhook handling, order workflows, content settings, inventory, discounts, and email handoff. D1 migrations document the relational data model, while R2 integration points keep media handling separate from product records.

This is a showcase repo, not a production deployment. Before using it commercially, rotate in your own keys, create fresh Cloudflare resources, configure Stripe and Resend test accounts, and replace all placeholder assets with licensed media.
