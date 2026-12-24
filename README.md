<div align="center">

# NEXUS Commerce

**One workspace for catalogue, stock, orders, procurement and analytics.**

Multi-tenant commerce and inventory operations platform built with Django REST Framework and Next.js.

[Live app](https://nexus-commerce-two.vercel.app) · [API docs](https://backend-production-82ee3372.up.railway.app/api/docs/) · [API reference](./docs/API.md)

</div>

![NEXUS Commerce dashboard](./frontend/public/screenshots/dashboard.png)

---

## Live demo

| | |
| --- | --- |
| **Web app** | <https://nexus-commerce-two.vercel.app> |
| **API** | <https://backend-production-82ee3372.up.railway.app> |
| **Swagger UI** | <https://backend-production-82ee3372.up.railway.app/api/docs/> |

Demo workspace `nexus-demo` (Nexus Demo Retail) — password for all users: `NexusDemo123!`

| Email | Role | Can do |
| --- | --- | --- |
| `owner@nexus.demo` | Owner | Everything, including ownership transfer and workspace deactivation |
| `manager@nexus.demo` | Manager | Catalogue, stock, orders, suppliers, procurement, analytics |
| `staff@nexus.demo` | Staff | Read catalogue/customers/inventory, create and process orders |
| `owner@nexus-two.demo` | Owner | Second isolated tenant (`nexus-demo-two`) for testing isolation |

The demo data contains 3 warehouses, 5 categories, 20 products, 10 customers, 5 suppliers,
13 orders across all statuses, 4 purchase orders, 84 stock movements, notifications and audit rows.

> Payments are sandbox only. No money moves and no card data is collected.

---

## Why it is different

- **Tenant isolation on the server.** Every workspace request sends `X-Organization-Id`. The API
  resolves membership and role before it runs a query. Records from another workspace behave like
  missing records — no leaks through IDs.
- **Stock that cannot oversell.** Order creation locks balance rows inside a transaction. A
  threaded test against real Postgres races two checkouts for the last units and asserts exactly
  one succeeds.
- **An audit trail you can read.** Every stock change is an append-only movement with separate
  `on_hand_delta` and `reserved_delta`. Important actions land in the audit log with actor,
  resource and IP.
- **Idempotent money and receiving.** Payment confirm/fail and goods receipts require an
  `Idempotency-Key`. A replay returns the original result and repeats no side effect.
- **Safe exports.** CSV exports neutralise spreadsheet formula injection (`=`, `+`, `-`, `@`, tab,
  carriage return).
- **Role rules live in the API.** The UI hides actions for convenience; the server enforces them.

---

## Architecture

```mermaid
flowchart LR
    Browser[Browser] -->|HTTPS| Web[Next.js app<br/>Vercel]
    Web -->|/api/* /media/* rewrite| API[Django + gunicorn<br/>Railway]
    API --> DB[(PostgreSQL 16)]
    API --> Redis[(Redis)]
    Worker[Celery worker + beat<br/>Railway] --> Redis
    Worker --> DB
```

- The browser talks to one origin. Next.js rewrites `/api/*`, `/health/*` and `/media/*` to the
  backend, so auth cookies work without CORS.
- Access tokens live in memory for 15 minutes. The refresh token is an HttpOnly, `SameSite=Lax`
  cookie scoped to `/api/v1/auth/`, `Secure` outside debug. It rotates and is blacklisted on
  rotation and logout.
- Celery runs eagerly in dev/test. In production a worker service consumes Redis and runs the beat
  scheduler for purchase-order due reminders.

---

## Tech stack

| Layer | Tools |
| --- | --- |
| Backend | Python 3.12, Django 6.1, Django REST Framework, SimpleJWT, django-filter, drf-spectacular, Pillow, Celery, psycopg 3 |
| Data | PostgreSQL 16, Redis 7 |
| Frontend | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, shadcn/ui (Base UI), TanStack Query, React Hook Form + Zod, Recharts, Lucide, Sonner, Framer Motion |
| Quality | pytest, factory-boy, ruff, ESLint, Playwright |
| Delivery | Docker Compose, Railway, Vercel |

---

## Features

### Auth and workspaces
- Register, sign in/out, refresh rotation, create and switch workspaces.
- Invitations with one-time links and roles: owner, admin, manager, staff.
- Ownership transfer and workspace deactivation.

### Catalogue
- Categories and products with image upload (type, size ≤ 2 MB, decoded by Pillow).
- Archive and restore. SKU uniqueness per workspace. Server-side price validation.

### Inventory
- Balances per warehouse and product: `on_hand`, `reserved`, `available`.
- Append-only movement ledger with separate `on_hand_delta` and `reserved_delta`.
- Opening stock, adjustments (optional `Idempotency-Key`), low-stock alerts.
- Row locks inside transactions prevent concurrent oversell.

### Orders and sandbox payments
- Orders start at `PENDING_PAYMENT` and reserve stock atomically, storing price, SKU and name
  snapshots.
- Flow: `PENDING_PAYMENT → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`, plus `PAYMENT_FAILED`
  and `CANCELLED`.
- Cancel is allowed before shipment and releases reserved stock.
- Confirm or simulate payment failure with a required `Idempotency-Key`. Replays are safe.

### Procurement
- Suppliers, draft purchase orders, submit, edit drafts, cancel before receipts.
- Full or partial goods receipts (idempotent, required `Idempotency-Key`) add stock and write
  ledger movements.
- Statuses: `DRAFT → ORDERED → PARTIALLY_RECEIVED → RECEIVED` or `CANCELLED`.

### Analytics and exports
- Revenue = sum of `grand_total` for `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED` orders by
  `created_at` in the workspace timezone, half-open date range.
- Ranges: `today`, `7d`, `30d`, `90d`, `custom`. Each metric ships with its definition.
- CSV exports for orders, products, inventory and customers.

### Notifications and audit
- In-app notifications for low stock, order milestones and purchase orders due soon. Mark one or
  all as read.
- Owner/admin audit log with actor, action, resource, metadata and IP.

### Frontend
- Marketing landing page with hero, lifecycle, features, the real dashboard capture, role matrix,
  FAQ and closing call to action.
- Authenticated app: overview, products, categories, inventory, warehouses, orders, customers,
  suppliers, procurement, analytics, team, audit log, settings and profile.
- Loading, empty and error states, pagination, filters, dialogs, role-aware actions and toasts.

---

## Roles and permissions

| Action | Staff | Manager | Admin | Owner |
| --- | :---: | :---: | :---: | :---: |
| Read catalogue, customers, inventory | ✅ | ✅ | ✅ | ✅ |
| Create and process orders | ✅ | ✅ | ✅ | ✅ |
| Master-data writes, suppliers, procurement | — | ✅ | ✅ | ✅ |
| Inventory adjustments, analytics | — | ✅ | ✅ | ✅ |
| Team, invitations, workspace settings, audit log | — | — | ✅ | ✅ |
| Transfer ownership, deactivate workspace | — | — | — | ✅ |

---

## Repository layout

```text
.
├── backend/                 Django project
│   ├── apps/                accounts, organizations, catalog, warehouses, inventory, customers,
│   │                        orders, payments, suppliers, procurement, analytics, notifications, audit
│   ├── config/              settings (base/development/production/test), urls, celery
│   ├── requirements/        base.txt, dev.txt, prod.txt
│   ├── tests/               pytest suite (API, RBAC/tenancy, concurrency, analytics, seed)
│   ├── Dockerfile           production image (gunicorn)
│   └── manage.py
├── frontend/                Next.js app
│   ├── app/                 landing, auth, onboarding, workspaces, app/[orgSlug]/*
│   ├── components/          app shell, shared UI, forms, marketing, shadcn/ui
│   ├── lib/                 API client, auth and org contexts, formatting, types
│   ├── e2e/                 Playwright acceptance tests
│   ├── scripts/             capture-dashboard.mjs (real dashboard screenshot)
│   └── Dockerfile
├── docs/API.md              API conventions and endpoint reference
├── docker-compose.yml       db, redis, backend, worker, beat, frontend
├── .env.example             environment template
└── README.md
```

---

## Local development

Prerequisites: Python 3.12, Node.js 20.9+, pnpm 9, PostgreSQL 16. Redis is optional because Celery
runs eagerly by default. Docker is optional.

### 1. Database

```bash
createdb nexus && createuser nexus
```

Backend settings read `POSTGRES_DB` (default `nexus`), `POSTGRES_USER` (default `nexus`),
`POSTGRES_PASSWORD` (default empty), `POSTGRES_HOST` (default `127.0.0.1`) and `POSTGRES_PORT`
(default `5433`). Set `POSTGRES_PORT=5432` in `backend/.env` for a standard local install.

### 2. Backend

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements/dev.txt
cp ../.env.example .env          # adjust POSTGRES_* and secrets
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

API docs: <http://127.0.0.1:8000/api/docs/>

### 3. Frontend

```bash
cd frontend
pnpm install
pnpm dev                 # http://127.0.0.1:3000
```

Next.js rewrites `/api/*`, `/health/*` and `/media/*` to `BACKEND_URL` (default
`http://127.0.0.1:8000`). `skipTrailingSlashRedirect` keeps Django's trailing slashes intact.

### 4. Docker Compose (local all-in-one)

```bash
cp .env.example .env
docker compose up --build
docker compose exec backend python manage.py seed_demo
```

Web app: <http://localhost:3000> · API docs: <http://localhost:8000/api/docs/>

---

## Environment variables

| Variable | Default | Notes |
| --- | --- | --- |
| `DJANGO_SETTINGS_MODULE` | `config.settings.development` | Use `config.settings.production` in production |
| `DJANGO_SECRET_KEY` | dev placeholder | **Set a long random value** |
| `DJANGO_DEBUG` | `true` | `false` in production |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated; include `healthcheck.railway.app` on Railway |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `nexus`, `nexus`, empty | Database connection |
| `POSTGRES_HOST`, `POSTGRES_PORT` | `127.0.0.1`, `5433` | Use `5432` for standard installs or Docker Compose |
| `REDIS_URL` | `redis://127.0.0.1:6379/0` | Celery broker and result backend |
| `CELERY_TASK_ALWAYS_EAGER` | `true` | `false` when a worker and Redis run |
| `JWT_SIGNING_KEY` | `DJANGO_SECRET_KEY` | **Set a separate random value** |
| `ACCESS_TOKEN_MINUTES` / `REFRESH_TOKEN_DAYS` | `15` / `7` | Token lifetimes |
| `AUTH_COOKIE_SECURE` | `not DEBUG` | `true` over HTTPS |
| `FRONTEND_URL` | `http://localhost:3000` | Used for invitation links |
| `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | localhost origins | Comma-separated origins |
| `EMAIL_BACKEND` | console backend | Invitations do not send email in this version |
| `INVITATION_EXPIRY_DAYS` | `7` | Invite link lifetime |

Copy `.env.example` to `.env` for Docker Compose and to `backend/.env` for local Django. Never
commit real secrets.

---

## Continuous checks and tests

Backend (needs PostgreSQL from step 1; tests create their own database):

```bash
cd backend
.venv/bin/python -m pytest                 # API, tenancy/RBAC, concurrency, analytics, seed
.venv/bin/ruff check .
.venv/bin/ruff format --check .
.venv/bin/python manage.py makemigrations --check --dry-run
```

The suite includes a threaded real-Postgres test that races two orders for the last units of stock
and asserts exactly one succeeds. It also covers invitations, the role matrix, idempotency,
receipts and timezone boundaries.

Frontend:

```bash
cd frontend
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

Playwright acceptance tests need the backend and frontend running. The specs register their own
accounts, so they create real data in the dev database:

```bash
cd frontend
pnpm test:e2e                  # uses local Google Chrome by default (PW_CHANNEL=chrome)
# or: pnpm exec playwright install chromium && PW_CHANNEL=chromium pnpm test:e2e
```

| Spec | Covers |
| --- | --- |
| `landing.spec.ts` | Hero, platform section, real dashboard capture |
| `order-flow.spec.ts` | Register, workspace, product, stock, customer, order, payment, delivery, analytics, audit, re-login |
| `procurement.spec.ts` | Draft PO, submit, partial and final receipt, stock and ledger, draft cancel |
| `team-rbac.spec.ts` | Invite staff, accept, restricted URLs, order, payment, process, cancel and stock release |

### Screenshot script

`frontend/scripts/capture-dashboard.mjs` signs in to the seeded demo workspace and saves the real
dashboard to `frontend/public/screenshots/dashboard.png`. Run it after UI changes (both servers
running, demo seed loaded):

```bash
cd frontend
node scripts/capture-dashboard.mjs
```

---

## Deployment

The live stack runs on Railway (Django, Celery worker with embedded beat, Postgres, Redis) and
Vercel (Next.js).

| Service | Where | Notes |
| --- | --- | --- |
| `backend` | Railway, root directory `backend` | Production settings, gunicorn on `$PORT`, migrations at start, health check `/health/live/` |
| `worker` | Railway, root directory `backend` | Start command `/bin/sh -c "celery -A config worker -B -l info"` |
| `Postgres`, `Redis` | Railway | Variables referenced with `${{Postgres.PGHOST}}` etc. |
| `frontend` | Vercel | `BACKEND_URL` points at the Railway backend URL |

Redeploy after changes:

```bash
railway up --service backend --ci      # from repo root
railway up --service worker --ci
cd frontend && vercel deploy --prod --project nexus-commerce
```

Production settings (`config.settings.production`) set `DEBUG=False`, secure cookies, HTTPS proxy
headers and security headers. Set `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`
to the public frontend URL. Uploaded images live on the container filesystem unless a Railway
volume is mounted at `/app/media`.

---

## Design decisions

- **No draft order state.** Orders start at `PENDING_PAYMENT` and reserve stock immediately.
- **Cancellation.** Allowed from `PENDING_PAYMENT`, `PAYMENT_FAILED`, `CONFIRMED`, `PROCESSING`;
  never from `SHIPPED` or `DELIVERED`. Cancelling releases reserved stock and writes ledger entries.
- **No reservation expiry.** Failed payments keep stock reserved until retry or cancel.
- **Movement ledger.** One row per event with separate `on_hand_delta` and `reserved_delta`.
  Shipping converts reserved stock into an on-hand decrease.
- **Goods receipts.** First-class `GoodsReceipt` + `GoodsReceiptItem` per receiving event. Partial
  and full receipts both supported. Receipts require an idempotency key.
- **Idempotency.** Required for payment confirm/fail and goods receipts. Optional for stock
  adjustments.
- **Analytics.** Revenue counts `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED` orders by
  `created_at`. Range is `[start, end)` in the workspace timezone. Inventory valuation is current
  on-hand quantity × current product cost price.
- **Invitations.** No email is sent. The API returns a one-time `invite_url` to share. Accepting
  the invite signs the user in.

---

## Security notes

- Tenant scoping and role checks run server-side for every request.
- Refresh and logout verify the request `Origin`. Refresh tokens rotate and are blacklisted.
- Passwords use Django validators. Login, refresh and invitation endpoints are throttled.
- Uploaded images are validated for type, size and decoded with Pillow.
- CSV exports prefix cells that begin with `=`, `+`, `-`, `@`, tab or carriage return.
- Errors are generic for auth failures. `DJANGO_DEBUG=false` in production.
- Never commit `.env` files or real secrets. Rotate keys before a public launch.

---

## Known limitations

- **Sandbox payments only** — no real payment provider.
- **No email delivery** — invitation links and notifications are in-app only.
- **Single currency per workspace** — tax and discount totals are stored but always zero.
- **No stock transfers, returns or customer storefront** — out of MVP scope.
- **Token storage** — the access token lives in memory. A page reload refreshes via the HttpOnly
  cookie, so the browser must accept it.
- **Media storage** — uploaded images are local to the backend container unless a volume is
  attached.
- **Default local backend DB port is `5433`** — set `POSTGRES_PORT=5432` for standard installs.

---

## License

No license file is included in this repository. All rights reserved by the author.
