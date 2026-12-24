# NEXUS Commerce API

Base URL (local): `http://127.0.0.1:8000`. In development the Next.js app proxies `/api/*` on
`http://127.0.0.1:3000` so browsers use the same origin.

Interactive documentation: `/api/docs/` (Swagger UI) and the raw schema at `/api/schema/`.

## Conventions

- **Auth**: `Authorization: Bearer <access token>`. Access tokens live 15 minutes. Refresh tokens
  are delivered in an HttpOnly cookie (`nexus_refresh`, path `/api/v1/auth/`) and rotate on every
  refresh; old refresh tokens are blacklisted.
- **Workspace context**: every organization-scoped request sends `X-Organization-Id: <org uuid>`.
  The server checks the caller's active membership and role before running any query. Records that
  belong to another workspace are never returned (a foreign UUID behaves like a missing one).
- **Pagination**: list endpoints return `{ "count": n, "next": url|null, "previous": url|null,
  "results": [...] }`. Query parameters: `page`, `page_size` (max 100).
- **Filtering & search**: Django-filter parameters per endpoint plus `search=` and `ordering=`.
- **Money**: all amounts are decimal strings with 2 decimal places (e.g. `"1499.00"`), in the
  workspace currency.
- **Errors**: non-validation errors return `{"detail": "..."}`. Validation errors return
  `{"detail": "Validation failed.", "errors": {"field": ["message"]}}` with HTTP 400. Conflicts
  (duplicate SKU, insufficient stock, state conflicts, referenced records) return 409.
- **Idempotency**: `Idempotency-Key` header (UUID) required for payment confirm/fail and goods
  receipts, optional for stock adjustments. Replaying the same key returns the original result
  without repeating side effects.
- **Dates**: timestamps are ISO 8601 UTC. Analytics date ranges use the workspace timezone.

## Endpoints

### Auth (`/api/v1/auth/`)

| Method | Path | Description |
| --- | --- | --- |
| POST | `register/` | Create account. Returns `{access, user}` and sets refresh cookie. |
| POST | `token/` | Sign in (`email`, `password`). Returns `{access, user}` and sets refresh cookie. |
| POST | `token/refresh/` | Rotate refresh cookie. Requires same-origin `Origin`. |
| POST | `logout/` | Blacklist refresh token and clear cookie. |
| GET/PATCH | `me/` | Current user, memberships and `display_name` update. |

Throttles: auth endpoints `20/min` per scope, invitation accept `30/hour`.

### Organizations

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET/POST | `/organizations/` | any user | List my workspaces / create workspace (creator becomes owner). |
| GET | `/organizations/{id}/` | member | Workspace detail. |
| PATCH | `/organizations/{id}/` | admin, owner | Update name, business type, timezone, currency, logo. |
| DELETE | `/organizations/{id}/` | owner | Deactivate workspace (soft). |
| GET | `/organizations/{id}/onboarding/` | member | Setup checklist flags (`has_product`, etc.). |
| GET/POST | `/organizations/{id}/members/` | admin, owner | List members / create invitation (`email`, `role`) → returns `invite_url` once. |
| PATCH/DELETE | `/organizations/{id}/members/{member_id}/` | admin, owner | Change role / remove member. |
| GET/POST | `/organizations/{id}/invitations/` | admin, owner | List / create invitations. |
| DELETE | `/organizations/{id}/invitations/{invitation_id}/` | admin, owner | Revoke a pending invitation. |
| POST | `/organizations/{id}/transfer-ownership/` | owner | `{membership_id}`; current owner becomes admin. |
| POST | `/invitations/accept/` | public | `{token, display_name?, password?}`; issues session (access + refresh cookie). |

### Catalogue

| Method | Path | Roles | Notes |
| --- | --- | --- | --- |
| GET/POST | `/categories/` | read: all; write: management | Filter `is_active`, search `name`. |
| GET/PATCH/DELETE | `/categories/{id}/` | read: all; write: management | Delete returns 409 when products reference it. |
| GET/POST | `/products/` | read: all; write: management | Filter `category`, `is_active`; search `name`, `sku`. Multipart allowed for `image` (JPEG/PNG/WEBP ≤ 2 MB). |
| GET/PATCH/DELETE | `/products/{id}/` | read: all; write: management | |
| POST | `/products/{id}/archive/`, `/products/{id}/unarchive/` | management | Soft archive; archived products cannot be ordered. |

`management` = owner, admin, manager. `admin` = owner, admin. `all` = every active member.

### Warehouses

| Method | Path | Roles |
| --- | --- | --- |
| GET | `/warehouses/`, `/warehouses/{id}/` | all |
| POST/PATCH/DELETE | `/warehouses/`, `/warehouses/{id}/` | management (delete returns 409 if referenced) |

### Inventory

| Method | Path | Roles | Notes |
| --- | --- | --- | --- |
| GET | `/inventory/` | all | Balances. Filters: `warehouse`, `product`, `low_stock=true|false`; search product/warehouse. |
| GET | `/inventory/movements/` | all | Ledger. Filters: `warehouse`, `product`, `movement_type`, `reference_type`, `reference_id`, `created_after`, `created_before`. |
| POST | `/inventory/adjustments/` | management | `{warehouse, product, movement_type: OPENING|ADJUSTMENT_IN|ADJUSTMENT_OUT, quantity, reason}`; optional `Idempotency-Key`. |

`available_quantity = on_hand_quantity - reserved_quantity`. Low stock means
`available_quantity <= product.reorder_level`.

### Customers

| Method | Path | Roles |
| --- | --- | --- |
| GET | `/customers/`, `/customers/{id}/`, `/customers/{id}/orders/` | all |
| POST/PATCH/DELETE | `/customers/`, `/customers/{id}/` | management |

Customer payload: `{name, email?, phone?, notes?, addresses?: [{address_type, line1, line2?, city, state?, postal_code?, country, is_default}]}`.

### Orders & sandbox payments

| Method | Path | Roles | Notes |
| --- | --- | --- | --- |
| GET/POST | `/orders/` | all | Create: `{customer, warehouse, items: [{product, quantity}], notes?}`. Atomically reserves stock. |
| GET | `/orders/{id}/` | all | Includes `items`, `payments`, `allowed_transitions`, `is_cancellable`. |
| POST | `/orders/{id}/confirm-payment/` | all | Header `Idempotency-Key` **required**. Sandbox success → order `CONFIRMED`. |
| POST | `/orders/{id}/fail-payment/` | all | Header `Idempotency-Key` **required**; optional `{reason}`. Order → `PAYMENT_FAILED`. |
| POST | `/orders/{id}/start-processing/` | all | `CONFIRMED → PROCESSING`. |
| POST | `/orders/{id}/ship/` | all | `PROCESSING → SHIPPED`; on-hand stock leaves the warehouse. |
| POST | `/orders/{id}/deliver/` | all | `SHIPPED → DELIVERED`. |
| POST | `/orders/{id}/cancel/` | all | Allowed from `PENDING_PAYMENT`, `PAYMENT_FAILED`, `CONFIRMED`, `PROCESSING`; releases reserved stock. Not allowed once shipped. |

Order statuses: `PENDING_PAYMENT`, `PAYMENT_FAILED`, `CONFIRMED`, `PROCESSING`, `SHIPPED`,
`DELIVERED`, `CANCELLED`. Orders start in `PENDING_PAYMENT` (there is no draft order state).
Payments are sandbox only; no money moves.

### Suppliers & procurement

| Method | Path | Roles | Notes |
| --- | --- | --- | --- |
| GET/POST | `/suppliers/` | management | |
| GET/PATCH/DELETE | `/suppliers/{id}/` | management | Delete returns 409 if referenced. |
| GET/POST | `/purchase-orders/` | management | Create draft: `{supplier, warehouse, items: [{product, quantity, unit_cost?}], expected_delivery_date?, notes?}`. |
| GET/PATCH | `/purchase-orders/{id}/` | management | Update is allowed only while `DRAFT`. |
| POST | `/purchase-orders/{id}/submit/` | management | `DRAFT → ORDERED`. |
| POST | `/purchase-orders/{id}/receive/` | management | Header `Idempotency-Key` **required** (UUID). Body `{lines: [{item, quantity}], notes?}`; full or partial. |
| POST | `/purchase-orders/{id}/cancel/` | management | Allowed from `DRAFT` and `ORDERED` before any receipt. |
| GET | `/purchase-orders/{id}/receipts/` | management | Goods receipts for the purchase order. |

Purchase order statuses: `DRAFT`, `ORDERED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`.

### Analytics & exports

All analytics and export endpoints require owner, admin or manager.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/analytics/overview/` | Metrics, definitions, order status breakdown, recent orders, low stock. Params `range=today|7d|30d|90d|custom` + `date_from`, `date_to` (YYYY-MM-DD). |
| GET | `/analytics/revenue/` | Daily revenue points for the range. |
| GET | `/analytics/top-products/` | Products ranked by revenue from qualifying orders. |
| GET | `/analytics/inventory/` | Inventory valuation (on hand × current cost price) and low stock list. |
| GET | `/analytics/low-stock/` | Low-stock rows grouped by product with locations. |
| GET | `/exports/orders/?range=...` | Orders CSV for the range. |
| GET | `/exports/products/`, `/exports/inventory/`, `/exports/customers/` | Master-data CSVs. |

Revenue = sum of `grand_total` for orders in `CONFIRMED`, `PROCESSING`, `SHIPPED` or `DELIVERED`
whose `created_at` falls in the requested range, in the workspace timezone. CSV exports neutralise
spreadsheet formula injection.

### Notifications, audit & health

| Method | Path | Roles | Notes |
| --- | --- | --- | --- |
| GET | `/notifications/` | all | Filter `is_read`; paginated. |
| POST | `/notifications/{id}/read/`, `/notifications/read-all/` | all | Mark as read. |
| GET | `/audit-logs/` | admin, owner | Filters `action`, `resource_type`, `resource_id`, `actor`, `created_after`, `created_before`; search. |
| GET | `/health/live/`, `/health/ready/` | public | Liveness and database/readiness probes. |
