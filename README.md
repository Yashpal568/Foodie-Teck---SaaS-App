# Servora (`FoodieTech`) — Multi-Tenant Restaurant OS & SaaS Platform

<div align="center">

![Servora Hero Banner](./docs/assets/servora_hero_banner.jpg)

[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS%204.1-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%26%20Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Express](https://img.shields.io/badge/Express-5.2-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)

**A zero-commission, multi-tenant restaurant operating system and SaaS platform featuring contactless QR ordering, a real-time Kitchen Display System (KDS), POS & GST billing, tiered subscription entitlements, and private document storage.**

[Project Overview](#1-project-overview) • [Core Features](#2-core-features) • [Technology Stack](#3-technology-stack) • [Setup](#5-local-development-setup) • [Security](#8-security-architecture) • [Testing](#9-testing-and-build-commands)

</div>

---

## 1. Project Overview

Servora (`Yashpal568/Foodie-Teck---SaaS-App`) is a full-stack SaaS platform built for restaurants, cafes, and bars to run contactless QR dining, live kitchen operations, POS billing, and GST invoicing without aggregator commissions. It consists of:

- **`client/`**: React 19 + Vite SPA serving the public marketing site, signed customer QR menus, the multi-tenant merchant console (`/console/:restaurantId`), and the platform admin portal (`/admin/*`).
- **`server/`**: Express 5 backend API handling authoritative server-side billing/settlement calculations, admin session verification, email notifications (Nodemailer), PDF invoice attachments, QZ Tray payload signing, and scheduled subscription jobs.
- **`supabase/migrations/`**: PostgreSQL schema hardening, atomic order RPCs, Row-Level Security (RLS) policies, realtime publications, and private Supabase Storage policies.

---

## 2. Core Features

- **Restaurant Onboarding & Authentication**: Merchant registration (`/register`), email verification, login (`/login`), password reset flows, and a guided `OnboardingChecklist` with live setup completion tracking and Grand Opening launch modal.
- **Restaurant Dashboard & Settings**: Multi-tab merchant console (`/console/:restaurantId`) with lazy-loaded workspace modules, profile/brand showcase, real-time alert chimes, password & 2FA security settings, and GST configuration (`TaxSettings`).
- **Menu Management & Customer-Facing Menus**: Dynamic menu item & category management (`MenuManagement`) with Cloudinary image uploads, stock availability toggles, and a fast, mobile-first customer QR menu (`/menu`) supporting search, dietary filters, cart, and live GST calculation.
- **QR Code & Table Management**: Signed, tamper-proof Universal Restaurant QR and per-table QR generation (`QRCodeManagement`, `QRTemplateStudioModal`), floor occupancy tracking (`TableSessions`), and automated seat/billing status updates.
- **Order Management & POS**: Live Kitchen Display System (`OrderManagement`) with `Kanban`, `Grid`, and `List` views, 5-minute stage progression timers (`PREPARING -> READY -> SERVED`), `POSTerminal`, `SplitPaymentModal`, and `ThermalReceiptModal` (`80mm`, `58mm`, `A4`, `A5`, `Letter` PDF/print + QZ Tray integration).
- **Subscription Plans & Tiered Limits**: Tiered plan engine (`Starter`, `Professional`, `Enterprise`, and `All-in-One Welcome/Unlimited`) with dynamic `subscription_plans` overrides, cycle parsing (`planCycles.js`), and enforced table/menu limits (`planLimits.js`).
- **CRM & Analytics Entitlements**: Plan-gated `CustomerManagement` and `AnalyticsDashboard` modules with live `subscription_plans` realtime entitlement synchronization in `Sidebar`.
- **Admin Dashboard & Restaurant Verification**: Platform SuperAdmin portal (`/admin/dashboard`, `/admin/customers`, `/admin/verifications`, `/admin/plans`, `/admin/revenue`, `/admin/audit`, `/admin/support`, `/admin/settings`) featuring `AdminRestaurantDetailsSheet` for full merchant inspection.
- **UPI Payment Verification**: Manual UPI payment submission (`UPIPaymentModal`) with UTR validation, optional payment proof upload, and admin verification workflows.
- **Private FSSAI & Payment Document Storage**: Private Supabase Storage uploads (`privateStorage.service.js`, `uploadMetadata.service.js`) storing optional FSSAI certificates and payment proofs in private buckets rather than public URLs.
- **Admin-Only Signed Document Previews**: Short-lived signed URL generation (`AdminRestaurantDetailsSheet`) for authorized owners and platform admins.
- **Orphaned Document Cleanup & Recovery**: Orphan tracking (`ORPHAN_CLEANUP_PENDING` audit events) and cleanup/retry helpers to prevent dangling storage objects if a database mutation fails after upload.
- **Marketing Landing Page**: Modular landing experience (`client/src/components/landing/*`) with interactive QR-to-KDS sandbox, ROI calculator, live pricing section, and `get_public_landing_stats()` RPC integration (with non-fatal frontend fallback if the RPC is not yet deployed).

---

## 3. Technology Stack

| Layer | Technologies Verified in `package.json` |
|---|---|
| **Frontend** | React `19.2`, Vite `7.3`, React Router `7.12`, React Helmet Async `3.0` |
| **Styling & UI** | Tailwind CSS `4.1` (`@tailwindcss/vite`), Radix UI / shadcn/ui, Framer Motion `12.31`, Lucide React, Sonner |
| **Charts & PDF / QR** | Recharts `3.7`, `jspdf` `4.2` + `jspdf-autotable`, `qrcode`, `qz-tray` |
| **Backend API** | Node.js, Express `5.2`, Helmet `8.1`, CORS, Nodemailer `10.6`, PDFKit `0.19`, `node-cron` |
| **Database & Storage** | Supabase (`@supabase/supabase-js` `2.100+` client / `2.112+` server): PostgreSQL, Auth, Realtime, Private Storage |
| **Testing & Linting** | Vitest `5.1` (`jsdom`), Node built-in test runner (`node --test`), ESLint `9.39` |

---

## 4. Repository Structure

```text
foodie-tech/
├── client/                     # React + Vite frontend SPA
│   ├── public/                 # Static assets, SEO files, landing images
│   └── src/
│       ├── __tests__/          # Vitest unit, security, upload, and UI regression suites
│       ├── components/         # admin/, dashboard/, landing/, layout/, menu/, pos/, receipt/, settings/, ui/
│       ├── hooks/              # useOrderManagement, useRestaurantProfile, etc.
│       ├── lib/                # supabase, adminSupabase, adminAuth, adminDataService, api
│       ├── pages/              # Dashboard, CustomerMenu, admin/*, marketing/*
│       ├── services/           # order, restaurant, menu, privateStorage, uploadMetadata, cloudinary, admin
│       └── utils/              # planLimits, planCycles, orderPipelineHelpers, receiptHelpers, printConfig
├── server/                     # Express 5 API server
│   ├── middleware/             # Auth, tenant isolation, admin guards
│   ├── routes/                 # Billing, admin, email, QZ signing routes
│   ├── services/               # Email & PDF services
│   ├── jobs/                   # Cron jobs (subscription expiry checks)
│   └── tests/                  # Backend security, billing, email, QZ signing tests
├── supabase/
│   └── migrations/             # Ordered PostgreSQL & Storage RLS migrations
├── tests/
│   └── load/                   # Load, realtime, cancellation, and tenant-isolation test scripts
├── docs/                       # Architecture, PRD, security, and testing documentation
└── package.json                # Root workspace & load-test scripts
```

---

## 5. Local Development Setup

### Prerequisites
- **Node.js** v18+ (v20+ recommended)
- **npm**
- A configured [Supabase](https://supabase.com/) project

### Install & Run

1. **Install dependencies** (frontend and backend):
   ```bash
   npm --prefix client install
   npm --prefix server install
   ```

2. **Start the frontend dev server** (from repo root):
   ```bash
   npm run dev
   ```
   *(Runs `npm --prefix client run dev` on `http://localhost:5173`.)*

3. **Start the backend API server** (in a separate terminal):
   ```bash
   npm --prefix server run dev
   ```
   *(Or `npm --prefix server start` for non-watch mode.)*

---

## 6. Environment Configuration

Create `client/.env` and `server/.env` from their `.env.example` templates. Never commit real keys or secrets.

### Client (`client/.env`)
| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key |
| `VITE_API_URL` | Backend Express API base URL |
| `VITE_APP_URL` | Canonical public frontend origin (used for QR links & redirects) |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name for public menu/brand images |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | Unsigned Cloudinary upload preset for menu/brand images |
| `VITE_PLATFORM_UPI_ID` | Platform UPI ID displayed in subscription checkout |

### Server (`server/.env`)
| Variable | Purpose |
|---|---|
| `PORT` | Express server port |
| `NODE_ENV` | `development` or `production` |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (or `SUPABASE_SECRET_KEY`; server-only) |
| `ALLOWED_ORIGINS` | Comma-separated CORS allowlist origins |
| `FRONTEND_URL` | Primary frontend URL for password reset & email links |
| `GMAIL_USER` | SMTP/Gmail sender account |
| `GMAIL_APP_PASSWORD` | SMTP/Gmail app password |
| `EMAIL_FROM` | Outgoing sender display address |
| `QZ_CERT_PEM` | QZ Tray public certificate PEM (optional for thermal silent printing) |
| `QZ_PRIVATE_KEY` | QZ Tray RSA private key PEM for `/api/print/qz-sign` |
| `ALLOW_STAGING_SUPABASE` | Staging guard flag if applicable |

---

## 7. Supabase Setup

Apply the migrations in `supabase/migrations/` in exact timestamp order:

1. `20261127000001_security_hardening_rls.sql`
2. `20261127000002_atomic_order_and_data_integrity.sql`
3. `20261127000003_restaurant_gstin.sql`
4. `20261127000004_cancellation_inventory_and_suspension_rls.sql`
5. `20261127000005_enable_realtime_tables.sql`
6. `20261128000001_scale2_phase1_indexes_and_rpc_opt.sql`
7. `20261128000002_enable_menu_and_gst_realtime.sql`
8. `20261128000003_protect_public_stock_quantity.sql`
9. `20261128000004_isolate_authenticated_menu_select.sql`
10. `20261129000001_seed_plans_and_landing_stats.sql` — creates `public.get_public_landing_stats()`. *(Note: `LandingPage.jsx` includes a non-fatal fallback if this RPC has not yet been deployed to production.)*
11. `20261129000002_admin_visibility_phase2.sql`
12. `20261129000003_private_document_storage.sql` — provisions the two private Storage buckets and `storage.objects` RLS policies.
13. `20261129000004_audit_logs_strict_rls.sql` — enforces strict allowlists on `audit_logs` inserts.

### Private Storage Buckets Required
- **`restaurant-legal-documents`** (`public = false`, 5 MB limit; JPEG, PNG, WebP, AVIF, PDF) — stores merchant FSSAI certificates.
- **`restaurant-payment-proofs`** (`public = false`, 5 MB limit; JPEG, PNG, WebP, AVIF) — stores UPI payment screenshots.

---

## 8. Security Architecture

- **Supabase Auth**: JWT-backed authentication for merchants and platform admins; expired/malformed tokens are rejected (`401`).
- **Tenant Isolation**: Restaurant ownership is enforced via `private.owns_restaurant(...)` in PostgreSQL RLS and server-side tenant guards, preventing cross-restaurant reads or mutations.
- **Row-Level Security (RLS)**: Enabled across tenant tables (`restaurants`, `orders`, `menu_items`, `gst_settings`, `audit_logs`, etc.), with strict insert allowlists on `audit_logs` (`audit_logs_admin_insert`, `audit_logs_tenant_insert`: `'MENU_CHANGE'`, `'PAYMENT_SUBMITTED'`, `'ORPHAN_CLEANUP_PENDING'`).
- **Private Storage Buckets & Signed URLs**: Sensitive FSSAI and payment proof documents are stored in private buckets (`public = false`), scoped by `private.storage_object_restaurant_id(name)`, and accessed exclusively via short-lived signed URLs.
- **Platform-Admin Authorization**: Admin routes and SQL policies require verified `SUPER_ADMIN` claims (`private.is_platform_admin()` / `app_metadata` verification via `/api/admin/session`), never trusting client `user_metadata`.

---

## 9. Testing and Build Commands

```bash
# Frontend Vitest suite (client/src/__tests__/)
npm --prefix client test -- --run --maxWorkers=2

# Backend server tests (server/tests/*.test.js)
npm --prefix server test

# Frontend ESLint
npm run lint

# Frontend production build
npm run build
```

Root `package.json` also provides load/verification scripts under `tests/load/` (e.g., `npm run load:verify-env`, `npm run load:dry-run`, `npm run load:isolation`).

---

## 10. Production Build and Deployment Notes

- `npm run build` runs `vite build --emptyOutDir` inside `client/`, outputting static assets to `client/dist/` with source maps disabled and route/tab code-splitting (`React.lazy` in `App.jsx` and `Dashboard.jsx`).
- Ensure all `VITE_*` build-time variables are configured in your hosting provider (e.g., Netlify/Vercel/Cloudflare) and all `server/.env` variables are configured for the Express API host.
- Apply `supabase/migrations/` before enabling features that depend on new tables, buckets, or RPCs.

---

## 11. Important Developer Notes and Known Limitations

- **Demo Mode (`demo-merchant`)**: Demo console changes (such as demo GST settings or demo orders) are stored locally in `localStorage` so visitors can explore without mutating production Supabase records.
- **Public Landing Stats RPC**: `LandingPage.jsx` calls `supabase.rpc('get_public_landing_stats')` and falls back silently to static KPI labels if `20261129000001_seed_plans_and_landing_stats.sql` has not been applied on the target Supabase project.
- **ESLint Baseline**: `npm run lint` (`eslint .` in `client/`) currently reports pre-existing lint issues in untouched legacy test/utility files (such as `no-undef` for `process` in Node/Vite configs and `no-unused-vars` in older components).

---

## URL Routing Sitemap

| Route | Description | Access Level |
|---|---|---|
| `/` | Servora Marketing & Interactive QR-to-KDS Showcase | Public |
| `/pricing`, `/about`, `/contact`, `/docs` | Marketing, Pricing, Documentation & Support Pages | Public |
| `/login`, `/register`, `/forgot-password` | Merchant Auth & Onboarding | Public |
| `/menu` | Signed Digital Customer Ordering Menu | Public (Signed QR) |
| `/console/:restaurantId` | Merchant Dashboard, KDS, POS, Tables, QR & Settings | Protected (Merchant) |
| `/admin/dashboard`, `/admin/verifications`, `/admin/customers`, `/admin/plans`, `/admin/revenue`, `/admin/audit` | Platform SuperAdmin Portal | Protected (Admin) |

---

## License

Licensed under the **MIT License** — see [LICENSE](LICENSE) for details.
