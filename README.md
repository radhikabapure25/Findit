# FindIt — Lost & Found Management System

FindIt is a full-stack Lost & Found web application that replaces paper registers and scattered notice boards with a single searchable platform. Users can report lost or found items, search and filter active listings, update details, mark items as returned, and remove outdated reports—without needing an account.

Under the hood, FindIt uses a modular three-tier architecture with a React + TypeScript frontend, an Express REST/JSON backend, Supabase PostgreSQL persistence (with automatic local fallback before the database table is provisioned), and server-side signed webhook event delivery.

---

## Table of Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Tech Stack](#tech-stack)
4. [Project Structure](#project-structure)
5. [Getting Started](#getting-started)
6. [Supabase PostgreSQL Setup](#supabase-postgresql-setup)
7. [Environment Variables](#environment-variables)
8. [REST API Reference](#rest-api-reference)
9. [Webhooks & Event Security](#webhooks--event-security)
10. [Testing & Scripts](#testing--scripts)
11. [Deployment](#deployment)
12. [Security Overview](#security-overview)

---

## Features

- **Report Lost or Found Items**: Guided modal form with inline client and server validation for item type, name, category, location, date, contact details, and optional description.
- **Dashboard Summary Statistics**: Live counters for Total Reports, Lost Items, Found Items, and Returned Items.
- **Browse, Search & Filter**: Instant keyword search across title, category, location, description, and contact info, paired with status tabs (`All`, `Lost`, `Found`, `Returned`), category filter, and sorting (`Newest first`, `Oldest first`, `Name A–Z`).
- **Full Item Lifecycle**:
  - **Edit** any report inline and persist changes immediately.
  - **Mark Returned** in one click to close an active listing and update dashboard totals.
  - **Delete** with inline confirmation to prevent accidental removal.
- **Resilient Persistence**: Connects directly to Supabase PostgreSQL via HTTPS REST when configured, and falls back smoothly to local JSON storage (`.data/findit-items-store.json`) until `public.items` is created in Supabase.
- **Signed Outbound Webhooks**: Emits `report.created`, `report.updated`, `report.returned`, and `report.deleted` JSON events with HMAC-SHA256 signatures, idempotency IDs, and SSRF protection.
- **Responsive Interface**: Clean, accessible UI built with Tailwind CSS for both desktop and mobile screens.

---

## Architecture

```text
+-------------------+      HTTPS REST / JSON       +------------------------+
|  React Frontend   | <--------------------------> |   Express API Server   |
|  (Vite + TS)      |                              |   (server.ts)          |
+-------------------+                              +-----------+------------+
                                                               |
                          +------------------------------------+------------------------------------+
                          |                                                                         |
                          v HTTPS REST / JSON (Service Role)                                        v HTTP POST + HMAC-SHA256
             +-------------------------+                                               +-------------------------+
             |   Supabase PostgreSQL   |                                               |   Webhook Receivers &   |
             |   (public.items + RLS)  |                                               |   External Services     |
             +-------------------------+                                               +-------------------------+
```

### Communication Contracts

| Layer | Protocol | Purpose |
| ----- | -------- | ------- |
| Browser → Server | HTTPS REST + JSON | CRUD operations (`/api/items`) and search |
| Server → Database | HTTPS PostgREST / PostgreSQL | Validated persistence into `public.items` |
| Server → Webhooks | HTTP POST + JSON + HMAC-SHA256 | Event notifications on item creation, edits, returns, and deletions |

---

## Tech Stack

| Layer | Technology |
| ----- | ---------- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons |
| Backend | Node.js, Express, `tsx` |
| Database | Supabase PostgreSQL (REST API + Row Level Security) |
| Testing | Node built-in test runner (`node:test`) with `tsx` |
| Version Control | Git & GitHub |

---

## Project Structure

```text
.
├── index.html                        # HTML entry point & Google Fonts
├── server.ts                         # Express server, REST endpoints & Vite dev middleware
├── package.json                      # Dependencies & npm scripts
├── .env.example                      # Environment variable template (no secrets)
├── supabase/
│   └── schema.sql                    # PostgreSQL items table, index & RLS policies
└── src/
    ├── main.tsx                      # React bootstrap
    ├── App.tsx                       # Root application state & toast notifications
    ├── index.css                     # Tailwind CSS v4 & typography tokens
    ├── types/
    │   └── findit.ts                 # Shared TypeScript interfaces & enums
    ├── lib/
    │   └── api.ts                    # Typed fetch client for /api/items
    ├── utils/
    │   ├── reports.ts                # Input validation, filtering & metric calculations
    │   └── reports.test.ts           # Unit tests for validation & filtering
    ├── components/
    │   ├── Header.tsx                # Top navigation bar & Report Item CTA
    │   ├── ReportsView.tsx           # Dashboard metrics, search/filters & item cards
    │   └── ReportFormModal.tsx       # Create & Edit item modal form
    └── server/
        ├── store.ts                  # Unified persistence layer (Supabase + local fallback)
        ├── supabase-store.ts         # Server-side Supabase PostgREST client
        ├── supabase-store.test.ts    # Unit tests for Supabase mapping & ID guards
        ├── webhooks.ts               # SSRF URL validator, HMAC-SHA256 signer & idempotency ledger
        └── webhooks.test.ts          # Unit tests for webhook security primitives
```

---

## Getting Started

### Prerequisites

- **Node.js** v20+ (v22 recommended)
- **npm** v10+
- Optional: a [Supabase](https://supabase.com) project for cloud PostgreSQL persistence

### Installation & Local Run

1. **Clone the repository**
   ```bash
   git clone <your-github-repo-url>
   cd <your-repo-folder>
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env` (see [Environment Variables](#environment-variables)).

4. **Start the development server**
   ```bash
   npm run dev
   ```
   The app and REST API run together on `http://localhost:3000`.

---

## Supabase PostgreSQL Setup

1. Open your Supabase dashboard and navigate to **SQL Editor**.
2. Copy the contents of [`supabase/schema.sql`](supabase/schema.sql) and run it.
3. This creates the `public.items` table with length/enum constraints, an index on `(status, type, created_at desc)`, and Row Level Security policies:

| Column | Type | Constraints | Description |
| ------ | ---- | ----------- | ----------- |
| `id` | `uuid` | `PRIMARY KEY`, default `gen_random_uuid()` | Unique item report ID |
| `type` | `text` | `NOT NULL`, `'lost'` or `'found'` | Report type |
| `title` | `text` | `NOT NULL`, 2–60 chars | Item name |
| `category` | `text` | `NOT NULL`, 2–40 chars | Item category (`Electronics`, `Bags`, `Keys`, etc.) |
| `location` | `text` | `NOT NULL`, 2–80 chars | Where the item was lost or found |
| `description` | `text` | `NOT NULL`, default `''`, max 300 chars | Colour, brand, or identifying details |
| `contact` | `text` | `NOT NULL`, 3–80 chars | Reporter phone number or email |
| `date_reported` | `date` | `NOT NULL` | Date the item was lost or found (`YYYY-MM-DD`) |
| `status` | `text` | `NOT NULL`, `'open'` or `'returned'` | Current lifecycle status |
| `returned_at` | `timestamptz` | Nullable | Timestamp when marked returned |
| `created_at` | `timestamptz` | `NOT NULL`, default `now()` | Record creation time |
| `updated_at` | `timestamptz` | `NOT NULL`, default `now()` | Last modification time |

> **Note:** Until `public.items` exists in Supabase (or if no Supabase key is set), FindIt automatically falls back to local server storage in `.data/findit-items-store.json` so the app remains usable without crashing. Once the table is created, FindIt switches to Supabase automatically.

---

## Environment Variables

Define these in `.env` locally or in your hosting platform's secret manager (never commit `.env` to Git):

| Variable | Required | Description |
| -------- | -------- | ----------- |
| `SUPABASE_URL` | Recommended | Your Supabase project URL (e.g. `https://<project-ref>.supabase.co`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Recommended | Server-side Supabase secret key used by Express for validated reads, inserts, updates, and deletes. Never expose to the client. |
| `SUPABASE_ANON_KEY` | Optional | Fallback public key if `SUPABASE_SERVICE_ROLE_KEY` is not set (subject to RLS policies). |
| `WEBHOOK_SIGNING_SECRET` | Optional | Server-side secret for HMAC-SHA256 webhook signatures. Generate with `openssl rand -hex 32`. If omitted, a random in-memory secret is generated at startup. |
| `NODE_ENV` | Production | Set to `production` to serve the compiled `dist/` frontend bundle from Express. |

---

## REST API Reference

All endpoints accept and return `application/json`. Validation errors return HTTP `400` with field-level messages; missing records return `404`; unexpected errors return sanitized `500` responses.

### `GET /api/health`
Returns service health and current item count.

### `GET /api/items`
Lists all item reports and dashboard totals.

- **Query Parameters**:
  - `search` — Optional keyword matched against title, category, location, description, and contact
  - `type` — `all` | `lost` | `found` | `returned`
  - `category` — Category name or `All`
  - `sort` — `newest` | `oldest` | `title`

- **Response (`200 OK`)**:
  ```json
  {
    "items": [
      {
        "id": "item_101",
        "type": "found",
        "title": "Silver 14-inch Laptop",
        "category": "Electronics",
        "location": "Central Library, 2nd Floor North Desk",
        "description": "Matte silver aluminum laptop left closed beside a black pen.",
        "contact": "library-desk@campus.edu",
        "dateReported": "2026-12-10",
        "status": "open",
        "createdAt": "2026-12-10T09:40:00.000Z",
        "updatedAt": "2026-12-10T09:40:00.000Z"
      }
    ],
    "metrics": {
      "total": 6,
      "lostOpen": 2,
      "foundOpen": 2,
      "returned": 2
    }
  }
  ```

### `POST /api/items`
Creates a new lost or found report and triggers `report.created` webhooks.

- **Request Body**:
  ```json
  {
    "type": "lost",
    "title": "Black Casio Scientific Calculator",
    "category": "Electronics",
    "location": "Exam Hall B",
    "description": "FX-991EX with white name label on back cover.",
    "contact": "student@campus.edu",
    "dateReported": "2026-12-10"
  }
  ```
- **Response (`201 Created`)**: `{ "item": { ... } }`

### `PUT /api/items/:id`
Updates an existing item report and triggers `report.updated` webhooks.

- **Response (`200 OK`)**: `{ "item": { ... } }`

### `PATCH /api/items/:id/return`
Marks an item as `returned`, records `returnedAt`, and triggers `report.returned` webhooks.

- **Response (`200 OK`)**: `{ "item": { ... } }`

### `DELETE /api/items/:id`
Deletes an item report and triggers `report.deleted` webhooks.

- **Response (`200 OK`)**: `{ "deletedId": "..." }`

---

## Webhooks & Event Security

FindIt supports server-side event webhooks (`GET /api/webhooks`, `POST /api/webhooks`) for `report.created`, `report.updated`, `report.returned`, and `report.deleted`:

- **Outbound Headers**:
  - `X-FindIt-Event`: Event name (e.g., `report.returned`)
  - `X-FindIt-Delivery-Id`: Unique idempotency key for duplicate-event detection
  - `X-FindIt-Signature`: `t=<unix_seconds>,v1=<hex_hmac_sha256>`
- **Signature Verification**:
  Compute `HMAC-SHA256(secret, "${t}.${rawBody}")` as hex and compare against `v1` using a constant-time comparison (`crypto.timingSafeEqual`), rejecting timestamps outside a 5-minute window.
- **SSRF Protection**: Outbound webhook URLs must use `https://` and are validated against loopback, RFC1918 private IPv4/IPv6, link-local, and cloud metadata hostnames (`127.0.0.1`, `localhost`, `169.254.169.254`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`).

---

## Testing & Scripts

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Start full-stack Express + Vite development server on port 3000 |
| `npm run build` | Build optimized frontend assets into `dist/` |
| `npm start` | Start Express production server serving `dist/` and `/api/*` |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |

### Running Unit Tests

```bash
npx tsx --test src/utils/reports.test.ts src/server/webhooks.test.ts src/server/supabase-store.test.ts
```

Covers report validation rules, search/filter/metric calculations, SSRF URL blocking, HMAC-SHA256 signing & verification, duplicate-event idempotency, and Supabase row/ID validation.

---

## Deployment

### Option 1: GitHub Pages + Supabase (Recommended — No Backend Server Needed)

Because Supabase already provides an auto-generated HTTPS REST API over PostgreSQL (PostgREST) plus Database Webhooks, you do **not** need to host an Express/Node backend server at all:

1. Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase project's **SQL Editor** (creates `public.items`, column validation constraints, and Row Level Security policies).
2. Push this repository to the `main` branch on **GitHub**.
3. In your GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_SUPABASE_URL` = `https://yqrhumxjrjbypwhlwugm.supabase.co` (your Supabase Project URL)
   - `VITE_SUPABASE_ANON_KEY` = your Supabase **public anon / publishable key** (*never* use the `service_role` secret key)
4. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
5. Every push to `main` automatically deploys `dist/` to GitHub Pages, talking directly to Supabase PostgreSQL over HTTPS. For webhooks without a backend server, enable **Database → Webhooks** right inside the Supabase dashboard.

> **Zero-database standalone mode:** If you deploy to GitHub Pages *without* setting `VITE_SUPABASE_ANON_KEY`, FindIt automatically persists reports in browser `localStorage` so every feature works with zero external setup.

### Option 2: Full-Stack Node.js + Supabase Hosting (Optional Express API)

1. Push the repository to **GitHub** (`.env*` and `.data/` are excluded via `.gitignore`).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase project's SQL Editor.
3. Deploy the Node.js app (Render, Cloud Run, Railway, or similar) with:
   - **Build command**: `npm install && npm run build`
   - **Start command**: `NODE_ENV=production npm start`
   - **Environment variables**: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and optionally `WEBHOOK_SIGNING_SECRET`.

---

## Security Overview

- **No secrets in client code**: Database and webhook signing secrets live strictly in server-side environment variables.
- **Input & filter validation**: Every API payload is validated for type, allowed enum values, and column length limits; item IDs are strictly validated before PostgREST queries.
- **Safe rendering**: React escapes all user-entered text by default without raw HTML injection.
- **Sanitized errors**: Internal database or network errors are logged server-side and never leaked to clients.
