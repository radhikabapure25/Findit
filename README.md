# FindIt — Lost & Found Management System

**Live App:** [https://radhikabapure25.github.io/Findit/](https://radhikabapure25.github.io/Findit/)  
**Detailed Report (PDF):** [`docs/FindIt_RADIO_Project_Report.pdf`](docs/FindIt_RADIO_Project_Report.pdf)

FindIt is a modern Lost & Found web application that replaces paper registers and scattered notice boards with one clean, searchable platform. Anyone can report a lost or found item, filter and search active listings, copy contact details in one click, edit details, mark items as returned, and remove outdated reports—without needing an account or a separate backend server.

This project was designed, built, and deployed using the **RADIO Framework** (**R**equirements, **A**rchitecture, **D**ata Model, **I**nterface Definition, **O**ptimizations & Deep Dive), culminating in a zero-backend static frontend hosted on **GitHub Pages** connected directly to **Supabase PostgreSQL**.

---

## Table of Contents

1. [Live Deployment & Highlights](#live-deployment--highlights)
2. [How We Proceeded: The RADIO Method](#how-we-proceeded-the-radio-method)
3. [Features](#features)
4. [System Architecture](#system-architecture)
5. [Tech Stack](#tech-stack)
6. [Project Structure](#project-structure)
7. [Database Schema & RLS Policies](#database-schema--rls-policies)
8. [GitHub Pages Deployment (No Backend Server Needed)](#github-pages-deployment-no-backend-server-needed)
9. [Local Development](#local-development)
10. [Testing & Quality Assurance](#testing--quality-assurance)
11. [Security Overview](#security-overview)

---

## Live Deployment & Highlights

- **Production URL:** [https://radhikabapure25.github.io/Findit/](https://radhikabapure25.github.io/Findit/)
- **Hosting:** GitHub Pages via automated GitHub Actions CI/CD (`.github/workflows/deploy-pages.yml`)
- **Database & API:** Supabase PostgreSQL with auto-generated HTTPS PostgREST API and Row Level Security (`supabase/schema.sql`)
- **Zero-Backend Ready:** No separate Node/Express hosting or `VITE_API_BASE_URL` required; includes automatic browser `localStorage` fallback when deployed standalone
- **Detailed Process PDF:** [`docs/FindIt_RADIO_Project_Report.pdf`](docs/FindIt_RADIO_Project_Report.pdf)

---

## How We Proceeded: The RADIO Method

FindIt was engineered step-by-step using the **RADIO** system design methodology:

### 1. R — Requirements Exploration
- **Core Goal:** Replace manual campus/community lost-and-found registers with a fast, searchable board supporting the complete item lifecycle (`open` → `edited` → `returned` / `deleted`).
- **Functional Scope:** Create lost/found reports with validation, browse via status tabs (`All`, `Lost`, `Found`, `Returned`), search by keyword, filter by category, sort (`Newest`, `Oldest`, `A–Z`), toggle between Grid and Compact List views, copy contact details, edit reports, mark items returned, and delete with inline confirmation.
- **Non-Functional Constraints:** Zero login friction, clean end-user copy free of internal developer jargon, WCAG AA contrast and keyboard accessibility (`Escape`/backdrop modal close, focus rings), and responsive layouts across desktop (`1440px`) and mobile (`390px`).

### 2. A — Architecture & High-Level Design
- **Architectural Evolution:** Started from a traditional three-tier plan (React + Express + MySQL) and simplified to a **backendless SPA + Managed PostgreSQL** architecture:
  - **Frontend:** Modular React 19 + TypeScript + Vite SPA deployed statically to GitHub Pages with relative asset paths (`base: './'`), `.nojekyll`, and `404.html`.
  - **Backend-as-a-Service:** Supabase provides managed PostgreSQL, HTTPS REST endpoints (PostgREST), and Database Webhooks—eliminating the need to deploy or maintain a separate Express API server.
  - **Resilient Persistence Layer (`src/lib/api.ts`):** Uses direct browser-to-Supabase REST when `VITE_SUPABASE_ANON_KEY` is configured, falls back smoothly to `localStorage` (`src/lib/local-store.ts`) in standalone static mode, and supports local Express dev (`server.ts`) seamlessly.

### 3. D — Data Model & Schema Design
- **Single Normalized Table (`public.items`):** Stores every report with UUID primary keys, PostgreSQL `CHECK` constraints matching client validation rules (`type`, `title` 2–60 chars, `category` 2–40 chars, `location` 2–80 chars, `description` ≤300 chars, `contact` 3–80 chars, `status` in `open`/`returned`), and a composite index on `(status, type, created_at desc)`.
- **Row Level Security (RLS):** Explicit PostgreSQL policies in `supabase/schema.sql` govern `SELECT`, `INSERT`, `UPDATE`, and `DELETE` for the public board while ensuring initial inserts start as `open`.
- **Typed Domain Contracts (`src/types/findit.ts`):** Clean mapping between snake_case database columns and camelCase TypeScript interfaces.

### 4. I — Interface Definition (API & UI Contracts)
- **Supabase PostgREST Contract (`src/lib/supabase-client.ts`):**
  - `GET /rest/v1/items?select=*&order=created_at.desc&limit=200` — List reports & compute live metrics
  - `POST /rest/v1/items` (`Prefer: return=representation`) — Create new lost/found report
  - `PATCH /rest/v1/items?id=eq.<id>` (`Prefer: return=representation`) — Update report details or mark as `returned`
  - `DELETE /rest/v1/items?id=eq.<id>` (`Prefer: return=representation`) — Remove report
- **UI Accessibility & Interaction Contracts:** Native semantic HTML (`<header>`, `<nav>`, `<main>`, `<article>`, `role="dialog"`), unique action labels (`Edit <title>`, `Mark <title> as returned`, `Delete <title>`), and consistent inline field validation.

### 5. O — Optimizations & Deep Dive
- **Backendless Simplification:** Removed `VITE_API_BASE_URL` completely so GitHub Pages connects straight to Supabase with zero proxy latency or cold-start delays.
- **Security Hardening:** Built-in browser guard (`isLikelyPrivilegedSupabaseKey`) blocks accidental `service_role` or `sb_secret_` keys from running in the client; strict ID validation (`^[a-zA-Z0-9_-]{1,64}$`) prevents PostgREST filter injection; RLS denials return clear `403` diagnostics instead of misleading `404`s.
- **UI Polish & Performance:** Editorial typography (`Bricolage Grotesque`, `Plus Jakarta Sans`, `IBM Plex Mono`), tabular numerals (`tabular-nums`), interactive summary stat filters, Grid/List view toggle, smart Email/Phone icons with clipboard copy, and 180ms compositor-only animations respecting `prefers-reduced-motion`.
- **Deployment Troubleshooting Solved:**
  - Handled missing-table (`PGRST205`) states gracefully before SQL provisioning.
  - Added `UPDATE` and `DELETE` RLS policies to `supabase/schema.sql` so public anon keys support the full lifecycle.
  - Fixed GitHub Actions `Setup Node.js` failure by removing `cache: npm` (repository uses `bun.lock`) and adding `--legacy-peer-deps`.

---

## Features

- **Report Lost or Found Items:** Guided modal form with semantic Lost/Found selection, live description character counter (`0/300`), Escape/backdrop dismissal, and inline field validation.
- **Interactive Dashboard Statistics:** Live tabular counters for Total Reports, Lost Items, Found Items, and Returned Items that filter the board on click.
- **Search, Filter & Dual Layouts:** Instant search across item name, location, category, description, and contact info, paired with status tabs, category filter, sorting, and a **Grid / Compact List** switcher.
- **One-Click Contact Copy:** Automatically distinguishes email vs. phone contacts and copies details to the clipboard with confirmation feedback.
- **Full Item Lifecycle:** Edit existing reports, mark items as returned in one click, and delete reports with inline confirmation.

---

## System Architecture

```text
+-----------------------------------+
|  Browser (React 19 + Vite SPA)    |
|  Hosted on GitHub Pages           |
|  https://radhikabapure25.github.io/Findit/
+-----------------+-----------------+
                  |
                  | HTTPS REST / JSON (Anon Key + RLS)
                  v
+-----------------------------------+        +-----------------------------------+
|  Supabase PostgreSQL + PostgREST  | -----> |  Supabase Database Webhooks       |
|  (public.items + CHECK + RLS)     |        |  (Optional event notifications)   |
+-----------------------------------+        +-----------------------------------+

Standalone Fallback (if VITE_SUPABASE_ANON_KEY is unset):
Browser SPA <---> Browser localStorage (pre-seeded deterministic dataset)
```

---

## Tech Stack

| Layer | Technology |
| ----- | ---------- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons |
| Typography | Bricolage Grotesque (Display), Plus Jakarta Sans (Body), IBM Plex Mono (Data) |
| Database & API | Supabase PostgreSQL + Auto-generated PostgREST API + Row Level Security |
| Hosting & CI/CD | GitHub Pages + GitHub Actions (`.github/workflows/deploy-pages.yml`) |
| Local Dev Server | Node.js, Express, `tsx` (optional local full-stack runtime) |
| Testing | Node built-in test runner (`node:test`) with `tsx` (20 unit tests) |

---

## Project Structure

```text
.
├── .github/workflows/
│   └── deploy-pages.yml              # Automated GitHub Pages build & deploy workflow
├── docs/
│   └── FindIt_RADIO_Project_Report.pdf # Detailed RADIO methodology project report (PDF)
├── supabase/
│   └── schema.sql                    # PostgreSQL items table, index & RLS policies
├── index.html                        # HTML entry point & Google Fonts
├── vite.config.ts                    # Relative base './', .nojekyll & 404.html emitter
├── server.ts                         # Optional local Express dev/API server
├── .env.example                      # Environment variable template (no secrets)
└── src/
    ├── main.tsx                      # React bootstrap
    ├── App.tsx                       # Root application state, modal & toasts
    ├── index.css                     # Tailwind CSS v4 tokens & motion rules
    ├── types/findit.ts               # Shared TypeScript interfaces & enums
    ├── data/seed-items.ts            # Deterministic seed dataset for standalone mode
    ├── lib/
    │   ├── api.ts                    # Unified client router (Supabase → API → localStorage)
    │   ├── supabase-client.ts        # Direct browser PostgREST client & key guard
    │   ├── supabase-client.test.ts   # Unit tests for direct Supabase client
    │   ├── local-store.ts            # Standalone localStorage persistence adapter
    │   └── local-store.test.ts       # Unit tests for browser storage adapter
    ├── utils/
    │   ├── reports.ts                # Validation, filtering, sorting & metrics
    │   └── reports.test.ts           # Unit tests for report business logic
    ├── components/
    │   ├── Header.tsx                # 3-zone top bar with custom FindIt emblem
    │   ├── ReportsView.tsx           # Interactive KPI strip, toolbar, Grid & List views
    │   └── ReportFormModal.tsx       # Create & Edit item modal form
    └── server/                       # Optional server-side store & webhook primitives
        ├── store.ts
        ├── supabase-store.ts
        ├── supabase-store.test.ts
        ├── webhooks.ts
        └── webhooks.test.ts
```

---

## Database Schema & RLS Policies

Run [`supabase/schema.sql`](supabase/schema.sql) once in your Supabase **SQL Editor**:

| Column | Type | Constraints | Description |
| ------ | ---- | ----------- | ----------- |
| `id` | `uuid` | `PRIMARY KEY`, default `gen_random_uuid()` | Unique item report ID |
| `type` | `text` | `NOT NULL`, `'lost'` or `'found'` | Report type |
| `title` | `text` | `NOT NULL`, 2–60 chars | Item name |
| `category` | `text` | `NOT NULL`, 2–40 chars | Category (`Electronics`, `Bags`, `Keys`, etc.) |
| `location` | `text` | `NOT NULL`, 2–80 chars | Where the item was lost or found |
| `description` | `text` | `NOT NULL`, default `''`, max 300 chars | Colour, brand, or identifying marks |
| `contact` | `text` | `NOT NULL`, 3–80 chars | Reporter phone number or email |
| `date_reported` | `date` | `NOT NULL` | Date the item was lost or found (`YYYY-MM-DD`) |
| `status` | `text` | `NOT NULL`, `'open'` or `'returned'` | Current lifecycle status |
| `returned_at` | `timestamptz` | Nullable | Timestamp when marked returned |
| `created_at` | `timestamptz` | `NOT NULL`, default `now()` | Record creation time |
| `updated_at` | `timestamptz` | `NOT NULL`, default `now()` | Last modification time |

---

## GitHub Pages Deployment (No Backend Server Needed)

1. Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase project's **SQL Editor**.
2. Push this repository to the `main` branch on **GitHub**.
3. In GitHub, go to **Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL (e.g. `https://yqrhumxjrjbypwhlwugm.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY` = your Supabase **public anon / publishable key** (*never* use the `service_role` key)
4. Go to **Settings → Pages** and set **Source** to **GitHub Actions**.
5. Every push to `main` automatically builds `dist/` and deploys to `https://radhikabapure25.github.io/Findit/`.

> **Standalone mode:** If `VITE_SUPABASE_ANON_KEY` is not set, FindIt automatically stores reports in browser `localStorage` so every feature works with zero setup.

---

## Local Development

```bash
git clone https://github.com/radhikabapure25/Findit.git
cd Findit
npm install --legacy-peer-deps
cp .env.example .env
npm run dev
```

Available scripts:

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Start local development server on `http://localhost:3000` |
| `npm run build` | Build static production bundle (`dist/`, `.nojekyll`, `404.html`) |
| `npm run preview` | Preview the static production bundle locally |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |

---

## Testing & Quality Assurance

Run all 20 automated unit tests using Node's built-in test runner via `tsx`:

```bash
npx tsx --test src/utils/reports.test.ts src/lib/local-store.test.ts src/lib/supabase-client.test.ts src/server/supabase-store.test.ts src/server/webhooks.test.ts
```

Test coverage includes input validation rules, multi-axis filtering and sorting, dashboard metrics, direct Supabase PostgREST CRUD, privileged-key rejection, RLS error detection, browser `localStorage` persistence, and webhook security primitives.

---

## Security Overview

- **Zero secret keys in client builds:** `BrowserSupabaseClient` actively rejects `service_role` JWTs and `sb_secret_` keys if misconfigured in client variables.
- **Database-enforced integrity:** Column `CHECK` constraints and Row Level Security policies in PostgreSQL validate every write directly at the database layer.
- **Input & query safety:** Strict ID pattern validation prevents PostgREST filter injection; React auto-escapes all user text to prevent XSS.
- **Clean git hygiene:** `.env*` files and local runtime artifacts are excluded via `.gitignore`.
