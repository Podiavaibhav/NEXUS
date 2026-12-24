# NEXUS Commerce --- MVP Product & Engineering Specification

**Document:** `MVP.md`\
**Product:** NEXUS Commerce\
**Status:** Build specification for an autonomous coding agent\
**Primary objective:** Deliver a working, demonstrable, multi-tenant
commerce and inventory operations platform that proves practical Django
and Django REST Framework capability.

------------------------------------------------------------------------

## 0. Instructions to the coding agent

Treat this document as the source of truth for the MVP. Read it
completely before changing files or generating code.

### Non-negotiable execution rules

1.  Inspect the existing repository and its conventions before making
    changes. Do not overwrite useful work.
2.  If the repository is empty, create the structure described below.
3.  Build a real application, not a static mockup. Every visible action
    must either work or be clearly disabled with an explanation.
4.  Use Django and Django REST Framework for the backend. Do not replace
    Django with FastAPI, Flask, Express, or a serverless backend.
5.  Use PostgreSQL as the source of truth. Do not use browser storage or
    hardcoded arrays as substitutes for persisted business data.
6.  Build a modular Django monolith. Do not introduce microservices or
    Kubernetes into this MVP.
7.  Keep business rules in backend service functions/classes. Views
    should orchestrate requests and responses, not contain complex
    domain logic.
8.  Implement tenant isolation and authorization on the server. Hiding
    UI controls is not security.
9.  Use database transactions and row locks for inventory, order,
    payment and goods-receipt operations.
10. Use `Decimal`/database decimal fields for monetary values. Never use
    binary floating-point for money.
11. Create migrations, seed/demo data, automated tests, API
    documentation and setup instructions.
12. Run tests and fix failures after each milestone. Do not claim a
    feature is complete merely because its screen exists.
13. Do not fabricate metrics, orders, revenue, inventory or customer
    records. Dashboard values must be derived from seeded or
    user-created database records.
14. Do not add external paid APIs or services that require credentials
    for the core MVP to run.
15. Keep secrets out of source control. Provide `.env.example` with safe
    placeholders.
16. When a requirement is ambiguous, choose the simplest secure
    implementation consistent with this specification and document the
    decision.
17. Before finishing, provide a concise implementation report: completed
    features, tests run, known limitations, setup commands and
    deployment notes.

### Required visual starter

Use the following Originkit component as the starting point for the
website's hero/statistics section:

``` bash
npx originkit@latest add stats-02
```

Run the command in the frontend project using the package manager and
workflow expected by Originkit. Inspect the generated files and
dependencies. Integrate the resulting `stats-02` component into the
NEXUS Commerce landing/hero experience; do not merely paste the command
into documentation and leave the component unused.

-   Preserve the component's intended visual quality and interaction.
-   Adapt its copy, labels, metrics and styling to NEXUS Commerce.
-   Do not present invented live business metrics as factual. If the
    component uses numeric stats, label them as product capabilities or
    use clearly marked demo data.
-   Reuse the design language established by `stats-02` for spacing,
    typography, borders, cards and responsive behaviour.
-   If the package command is unavailable or incompatible, inspect the
    error, use the closest supported Originkit installation path, and
    document the fallback. Do not silently substitute an unrelated hero.
-   The hero must remain responsive, accessible and performant.

------------------------------------------------------------------------

# 1. Product overview

## 1.1 Product name

**NEXUS Commerce**

## 1.2 Product summary

NEXUS Commerce is a multi-tenant enterprise commerce operations platform
for small and medium-sized retailers, wholesalers and commerce teams. It
centralizes product catalogue management, warehouse inventory,
customers, orders, suppliers, procurement and operational analytics in
one workspace.

The MVP is an internal business operations application. It is not a
public marketplace and does not need a consumer storefront in the first
release.

## 1.3 Problem statement

Growing businesses often operate product, inventory, order and
procurement workflows across disconnected spreadsheets and tools. This
creates:

-   Inconsistent stock figures across warehouses.
-   Poor visibility into order status.
-   Manual stock adjustments without traceability.
-   Delayed replenishment and procurement.
-   Incomplete customer and order histories.
-   Reports that require manual spreadsheet work.
-   Risk of one business user's data being exposed to another
    organization.

NEXUS Commerce provides a single, auditable operational system with
clear permissions and reliable transactional workflows.

## 1.4 Target users

-   Retail business owners.
-   Wholesale operators.
-   Operations managers.
-   Warehouse managers.
-   Sales/order-processing staff.
-   Procurement staff.
-   Business administrators.

## 1.5 Product positioning

NEXUS should feel like a credible B2B SaaS operations product: calm,
precise, information-dense but uncluttered, trustworthy, fast and
practical.

It should not look like a generic admin template or a consumer shopping
website.

## 1.6 MVP success criteria

The MVP is successful when a user can:

1.  Register and create an organization/workspace.
2.  Sign in and securely access that workspace.
3.  Invite or create team members and assign roles.
4.  Create categories, products and warehouses.
5.  Record opening stock and make audited adjustments.
6.  Create customers and orders.
7.  Reserve stock when an order is placed.
8.  Confirm a simulated payment and progress the order.
9.  Fulfil, deliver or cancel an order using valid state transitions.
10. Create supplier purchase orders and receive goods into stock.
11. See analytics calculated from real persisted data.
12. Export useful lists/reports.
13. View an audit trail for important actions.
14. Demonstrate that one tenant cannot access another tenant's data.
15. Run the complete system locally from documented instructions.

------------------------------------------------------------------------

# 2. Scope and prioritization

## 2.1 P0 --- Must ship

-   Authentication and session/token handling.
-   Organization/workspace creation and membership.
-   Tenant isolation.
-   Role-based permissions.
-   Dashboard backed by real data.
-   Product and category CRUD.
-   Warehouse CRUD.
-   Inventory balances and movement ledger.
-   Customer CRUD.
-   Order creation and lifecycle.
-   Stock reservation and release.
-   Simulated payment confirmation/failure.
-   Supplier and purchase-order workflows.
-   Goods receiving.
-   Basic analytics and date filters.
-   Notifications/in-app alerts for low stock and key order events.
-   Audit log.
-   Responsive frontend.
-   OpenAPI documentation.
-   Automated tests.
-   Docker-based local development.
-   Seed/demo data.

## 2.2 P1 --- Include if time allows after P0 is stable

-   CSV product import/export.
-   CSV customer export.
-   Invoice PDF generation.
-   Email notifications using a configurable email backend.
-   Advanced product variants.
-   Stock transfers between warehouses.
-   Saved report filters.
-   Global search.
-   Activity feed.
-   More extensive audit-log filtering.

## 2.3 Explicitly out of scope

Do not build these in the MVP:

-   Public multi-vendor marketplace.
-   Consumer-facing shopping storefront.
-   Real payment gateway or card handling.
-   Real accounting/general ledger.
-   GST/tax filing or jurisdiction-specific tax compliance.
-   Multi-currency conversion.
-   Complex returns/refunds orchestration.
-   Shipping-carrier integrations.
-   Shopify, Amazon or other marketplace integrations.
-   AI agent or natural-language SQL assistant.
-   Forecasting/ML demand prediction.
-   Microservices.
-   Kubernetes.
-   Event streaming platform.
-   Native mobile applications.
-   Complex subscription billing.
-   Full enterprise resource planning suite.

These may be future roadmap items, but they must not delay a reliable
core MVP.

------------------------------------------------------------------------

# 3. Product roles and permissions

Use organization membership to determine access. A user may belong to
more than one organization and may have a different role in each.

## 3.1 Roles

### Owner

-   Full access to the organization.
-   Manage organization settings.
-   Invite, remove and change roles of members.
-   Manage products, inventory, orders, customers, suppliers and
    procurement.
-   View all analytics and audit records.
-   Cannot remove the last owner.

### Admin

-   Manage operational resources.
-   Manage members, subject to owner-only restrictions where
    appropriate.
-   View analytics and audit records.
-   Cannot transfer ownership or delete the organization.

### Manager

-   Manage products, customers, orders, warehouses and inventory.
-   Manage suppliers and purchase orders.
-   View operational analytics.
-   Cannot change organization ownership or manage owner/admin
    privileges.

### Staff

-   View permitted products and inventory.
-   Create and process orders.
-   View customers and update operational order fields.
-   Cannot manage members, organization settings or high-risk inventory
    configuration.
-   Cannot view sensitive audit/security settings.

### Read-only (optional P1)

-   Read access to permitted business modules.
-   No create, update, delete or state-transition actions.

## 3.2 Permission implementation

-   Define explicit DRF permission classes.
-   Resolve the active organization from a validated membership/context.
-   Never trust an organization ID supplied by the browser without
    checking membership.
-   Apply tenant scoping in querysets and service methods.
-   Check object ownership before every read/update/delete/action.
-   Use server-side role checks for each state-changing action.
-   Add tests for every role against critical endpoints.
-   Return consistent `403` or `404` responses without leaking another
    tenant's records.

------------------------------------------------------------------------

# 4. User journeys and end-to-end flows

Implement each journey from UI through API to database. Do not leave
disconnected screens.

## 4.1 Registration and workspace onboarding

1.  Visitor opens the landing page.
2.  Visitor selects **Get started**.
3.  Registration form collects name, email and password.
4.  Backend validates the input and creates the user.
5.  User creates an organization with name, business type and optional
    logo.
6.  Backend creates the organization and Owner membership in one
    transaction.
7.  User is redirected to the new workspace dashboard.
8.  On first login, show an onboarding checklist:
    -   Add a product.
    -   Create a warehouse.
    -   Add opening inventory.
    -   Add a customer.
    -   Create an order.

Acceptance criteria: - Duplicate email is rejected with a clear
message. - Organization and owner membership are atomic. - A failed
organization creation does not leave an unusable partial workspace. -
User cannot access any other organization's data.

## 4.2 Login and workspace switching

1.  User submits credentials.
2.  Backend authenticates and returns access/refresh tokens.
3.  Frontend loads the user's organizations/memberships.
4.  User enters the last active workspace or chooses one.
5.  API requests include the selected organization context in the
    documented way.
6.  Backend verifies the user is a member of that organization on every
    request.
7.  Switching workspace refreshes relevant query data and clears
    tenant-specific cached UI state.

Acceptance criteria: - Expired access token is refreshed safely. -
Logout clears credentials and tenant-specific client cache. - A forged
organization ID is rejected. - Switching workspace cannot show stale
records from the previous tenant.

## 4.3 Team member invitation

MVP implementation may use an owner/admin-created invitation link or an
invitation record with a token. Email delivery may use console email
locally.

1.  Owner/Admin enters email and selects role.
2.  Backend creates a time-limited invitation.
3.  Invitation is sent through configured email backend or shown in
    development output.
4.  Invitee accepts and creates/signs into an account.
5.  Membership is created.
6.  Invitation is marked accepted and cannot be reused.

Acceptance criteria: - Invitation token is random, hashed at rest where
practical, expiring and single-use. - Only authorized roles can
invite. - The invitee receives only the role granted by the inviter. - A
user cannot elevate their own role.

## 4.4 Product creation

1.  User opens Products.
2.  User selects Add product.
3.  Form collects name, SKU, category, description, cost price, selling
    price, reorder threshold, optional image and status.
4.  Frontend validates required fields and formats.
5.  Backend validates SKU uniqueness within the organization.
6.  Product is persisted.
7.  Product appears in the catalogue and can be selected in
    inventory/order forms.

Acceptance criteria: - SKU uniqueness is tenant-scoped. - Prices are
non-negative decimal values. - Category must belong to the same
organization. - Archived products cannot be added to new orders. -
Product deletion should be restricted if historical transactions
reference it; prefer archive.

## 4.5 Warehouse creation

1.  User opens Warehouses.
2.  User creates a warehouse with name, code, address and active status.
3.  Backend enforces unique code per organization.
4.  Warehouse becomes selectable in inventory and procurement screens.
5.  Inactive warehouses cannot receive new stock or fulfil new orders.

## 4.6 Opening stock and stock adjustment

1.  User selects a warehouse and product.
2.  User enters quantity and a reason/reference.
3.  Backend starts a database transaction.
4.  Backend locks or safely creates the inventory balance row.
5.  Backend validates the resulting quantity is non-negative.
6.  Backend updates the balance.
7.  Backend creates an immutable InventoryMovement record.
8.  Backend creates an audit record.
9.  Frontend refreshes the inventory balance and movement history.

Movement types should include: - OPENING - ADJUSTMENT_IN -
ADJUSTMENT_OUT - RESERVATION - RESERVATION_RELEASE - SALE -
PURCHASE_RECEIPT - TRANSFER_OUT - TRANSFER_IN

Never allow direct editing of the movement ledger. Corrections must be
new compensating movements.

## 4.7 Order creation and stock reservation

1.  Staff opens Orders and selects Create order.
2.  User selects a customer, warehouse and one or more products.
3.  Backend validates customer, products and warehouse belong to the
    active organization.
4.  Backend loads current product prices and creates immutable
    order-line price snapshots.
5.  Backend calculates subtotal, discounts (if supported), tax (simple
    configurable/zero default only) and total using Decimal.
6.  Backend locks the relevant inventory rows.
7.  Backend verifies available stock: `on_hand - reserved`.
8.  Backend reserves stock for each line.
9.  Backend creates the order and order lines.
10. Backend records reservation movements and audit events.
11. Order enters `PENDING_PAYMENT`.
12. Frontend opens the order detail page.

All steps must be atomic. If any line cannot be reserved, roll back the
entire order creation.

## 4.8 Simulated payment

Provide a clearly labelled **Sandbox payment** action. Do not collect
card numbers or sensitive payment information.

1.  User opens an order in `PENDING_PAYMENT`.
2.  User selects Confirm sandbox payment or Simulate payment failure.
3.  Backend checks order state and idempotency key.
4.  On success:
    -   Create a payment record with provider `SANDBOX`.
    -   Mark payment `SUCCEEDED`.
    -   Mark order `CONFIRMED`.
    -   Keep the stock reservation active until fulfilment.
5.  On failure:
    -   Create a failed payment attempt.
    -   Keep the order in a recoverable pending/failed-payment state
        according to the state machine.
    -   Allow retry until the reservation expiry policy applies.
6.  Repeated confirmation requests must not create duplicate successful
    payments.

The UI must explicitly state that this is a simulated payment
environment.

## 4.9 Fulfilment and delivery

1.  Authorized staff opens a confirmed order.
2.  Staff selects Start processing.
3.  Order transitions to `PROCESSING`.
4.  Staff selects Mark shipped.
5.  Backend validates transition and consumes reserved stock:
    -   Reduce `on_hand`.
    -   Reduce `reserved`.
    -   Create SALE movement.
6.  Order transitions to `SHIPPED`.
7.  Staff selects Mark delivered.
8.  Order transitions to `DELIVERED`.
9.  Timeline and audit history are updated.

Use atomic state transitions. A user must not be able to skip directly
from pending payment to delivered.

## 4.10 Cancellation and reservation release

1.  Authorized user requests cancellation.
2.  Backend checks whether the order is cancellable.
3.  If stock is reserved but not consumed, release reservation exactly
    once.
4.  If stock has already been consumed, do not silently add it back;
    require an explicit restock/return workflow or reject cancellation
    in the MVP.
5.  Mark order `CANCELLED`.
6.  Create audit record and notification.
7.  Repeated cancellation must be idempotent.

## 4.11 Procurement and purchase order

1.  Manager/Admin opens Procurement.
2.  User selects supplier and warehouse.
3.  User adds product lines and quantities/cost snapshots.
4.  Backend validates supplier, products and warehouse belong to the
    organization.
5.  Purchase order is created as `DRAFT`.
6.  User submits it, changing state to `ORDERED`.
7.  User can view expected delivery date and outstanding quantities.

## 4.12 Goods receiving

1.  User opens an ordered purchase order.
2.  User selects Receive goods.
3.  User enters quantities received per line.
4.  Backend locks purchase order and inventory rows.
5.  Backend ensures received quantity does not exceed outstanding
    quantity unless an explicit over-receipt policy is implemented.
6.  Backend increments on-hand stock.
7.  Backend creates PURCHASE_RECEIPT movements.
8.  Backend updates received quantities and purchase-order status
    (`PARTIALLY_RECEIVED` or `RECEIVED`).
9.  Duplicate submission is blocked using idempotency.
10. Audit record is written.

## 4.13 Analytics

1.  User opens Analytics.
2.  User chooses a date range.
3.  Frontend requests analytics for the active organization.
4.  Backend aggregates persisted orders, order lines, payments and
    inventory.
5.  UI displays revenue, orders, average order value, top products and
    low-stock counts.
6.  User can export a CSV where supported.

Document metric definitions. For example, revenue should be based on
successful payments or delivered/confirmed orders according to one
clearly stated rule; do not mix definitions across cards and charts.

------------------------------------------------------------------------

# 5. Order and procurement state machines

## 5.1 Order states

Use explicit backend transition functions. Do not allow arbitrary status
updates through a generic PATCH request.

Suggested states:

-   `DRAFT`
-   `PENDING_PAYMENT`
-   `PAYMENT_FAILED`
-   `CONFIRMED`
-   `PROCESSING`
-   `SHIPPED`
-   `DELIVERED`
-   `CANCELLED`

Allowed transitions:

-   DRAFT -\> PENDING_PAYMENT
-   PENDING_PAYMENT -\> CONFIRMED
-   PENDING_PAYMENT -\> PAYMENT_FAILED
-   PAYMENT_FAILED -\> PENDING_PAYMENT (retry)
-   DRAFT -\> CANCELLED
-   PENDING_PAYMENT -\> CANCELLED
-   PAYMENT_FAILED -\> CANCELLED
-   CONFIRMED -\> PROCESSING
-   CONFIRMED -\> CANCELLED (release reservation)
-   PROCESSING -\> SHIPPED
-   PROCESSING -\> CANCELLED only if stock has not been consumed
-   SHIPPED -\> DELIVERED

No other transitions are allowed. If an edge case requires a new
transition, add a test and document it.

## 5.2 Purchase order states

-   `DRAFT`
-   `ORDERED`
-   `PARTIALLY_RECEIVED`
-   `RECEIVED`
-   `CANCELLED`

Allowed transitions: - DRAFT -\> ORDERED - DRAFT -\> CANCELLED - ORDERED
-\> PARTIALLY_RECEIVED - ORDERED -\> RECEIVED - PARTIALLY_RECEIVED -\>
RECEIVED - ORDERED -\> CANCELLED only if no goods have been received -
PARTIALLY_RECEIVED -\> cancellation is out of MVP unless remaining
quantities are explicitly cancelled and audited.

------------------------------------------------------------------------

# 6. Backend technology and implementation

## 6.1 Required stack

-   Python: supported stable version compatible with selected Django
    release.
-   Django: supported stable release.
-   Django REST Framework.
-   PostgreSQL.
-   `psycopg` driver.
-   SimpleJWT.
-   `django-filter`.
-   `drf-spectacular`.
-   Celery.
-   Redis.
-   Pillow for image handling.
-   pytest.
-   pytest-django.
-   factory-boy or equivalent test-data factory.
-   Ruff or an equivalent formatter/linter.

Pin compatible versions in a lockfile or requirements files after
verifying compatibility. Avoid blindly using an outdated version number
from a prompt.

## 6.2 Suggested backend structure

``` text
backend/
├── config/
│   ├── settings/
│   │   ├── base.py
│   │   ├── development.py
│   │   └── production.py
│   ├── urls.py
│   ├── asgi.py
│   ├── wsgi.py
│   └── celery.py
├── apps/
│   ├── common/
│   ├── accounts/
│   ├── organizations/
│   ├── memberships/
│   ├── catalog/
│   ├── warehouses/
│   ├── inventory/
│   ├── customers/
│   ├── orders/
│   ├── payments/
│   ├── suppliers/
│   ├── procurement/
│   ├── analytics/
│   ├── notifications/
│   └── audit/
├── tests/
├── manage.py
├── requirements/
├── Dockerfile
└── .env.example
```

The exact split may be adjusted if a smaller number of apps improves
cohesion. Do not create empty apps solely to match the tree.

## 6.3 Layering rules

-   **Models:** persistence, relationships, database constraints and
    simple model-level invariants.
-   **Serializers:** input/output validation and representation.
-   **Views/ViewSets:** HTTP orchestration, authentication and response
    mapping.
-   **Services:** transactional business operations and state
    transitions.
-   **Selectors/query services:** reusable read/query logic and
    optimized ORM queries.
-   **Permissions:** role and object authorization.
-   **Tasks:** asynchronous work only.
-   **Tests:** domain rules, API contracts, tenant boundaries and
    workflows.

Avoid: - Fat views. - Business logic in frontend. - Unbounded nested
serializers. - Duplicate calculations in multiple layers. - Signals for
critical financial/inventory workflows when an explicit service call is
clearer. - `Model.objects.all()` in tenant-owned endpoints without
tenant scoping.

## 6.4 Database and tenant model

Use shared-schema multi-tenancy for the MVP.

Every tenant-owned model must have a non-null `organization` foreign
key, directly or through a clearly enforced parent relationship.

Rules: - Every queryset must be scoped to the active organization. -
Every create operation must assign organization from trusted request
context, not from arbitrary client payload. - Every relationship must be
validated to belong to the same organization. - Add tenant-scoped
uniqueness constraints (e.g. organization + SKU). - Add indexes for
common tenant and date filters. - Avoid exposing sequential IDs where
they create unnecessary enumeration risk; UUID primary keys are
recommended for externally exposed resources. - Add tests proving tenant
A cannot retrieve, modify, delete or reference tenant B's records.

Do not claim database-level RLS unless actual PostgreSQL RLS policies
are implemented, configured and tested. Application-level tenant scoping
is mandatory; PostgreSQL RLS can be a later hardening phase.

## 6.5 Core data entities

### User

Use Django's custom user model from the beginning. Email should be the
login identifier if practical. Include display name and timestamps.

### Organization

-   id (UUID)
-   name
-   slug
-   business_type
-   logo (optional)
-   timezone
-   currency_code (default configurable; use INR for demo)
-   is_active
-   created_at
-   updated_at

### Membership

-   id
-   organization
-   user
-   role
-   status
-   joined_at
-   unique organization/user pair

### Invitation

-   organization
-   email
-   role
-   token_hash
-   expires_at
-   accepted_at
-   invited_by

### Category

-   organization
-   name
-   slug
-   description
-   is_active

### Product

-   organization
-   category
-   name
-   SKU
-   description
-   cost_price (Decimal)
-   selling_price (Decimal)
-   reorder_level
-   image (optional)
-   is_active
-   created_at
-   updated_at

### Warehouse

-   organization
-   name
-   code
-   address fields
-   is_active

### InventoryBalance

-   organization
-   warehouse
-   product
-   on_hand_quantity
-   reserved_quantity
-   updated_at
-   unique warehouse/product pair within organization
-   available quantity is derived as on_hand minus reserved; do not
    allow it to be negative.

### InventoryMovement

-   organization
-   warehouse
-   product
-   movement_type
-   quantity_delta
-   reference_type
-   reference_id
-   reason
-   performed_by
-   created_at
-   immutable after creation

Record the actual delta and movement semantics consistently. For
reservation events, decide whether the ledger records a reserved delta
separately from on-hand stock and model it unambiguously. Do not mix
reservation and physical stock movements.

### Customer

-   organization
-   name
-   email
-   phone
-   notes
-   created_at

### Address

-   organization
-   customer
-   address_type
-   line1/line2
-   city
-   state
-   postal_code
-   country
-   is_default

### Order

-   organization
-   order_number
-   customer
-   warehouse
-   status
-   currency_code
-   subtotal
-   discount_total
-   tax_total
-   grand_total
-   notes
-   created_by
-   created_at
-   updated_at

### OrderItem

-   organization
-   order
-   product
-   SKU snapshot
-   product-name snapshot
-   unit-price snapshot
-   quantity
-   line subtotal
-   discount/tax fields if implemented

Historical order items must preserve the price/name/SKU at the time of
purchase even if the product later changes.

### Payment

-   organization
-   order
-   provider (SANDBOX)
-   status
-   amount
-   currency_code
-   provider_reference
-   idempotency_key
-   failure_reason (optional)
-   created_at
-   updated_at

Do not store card data.

### Supplier

-   organization
-   name
-   contact_name
-   email
-   phone
-   address
-   notes
-   is_active

### PurchaseOrder

-   organization
-   supplier
-   warehouse
-   purchase_order_number
-   status
-   expected_delivery_date
-   subtotal
-   notes
-   created_by
-   created_at

### PurchaseOrderItem

-   organization
-   purchase_order
-   product
-   quantity_ordered
-   quantity_received
-   unit_cost_snapshot

### Notification

-   organization
-   recipient (optional user)
-   type
-   title
-   message
-   read_at
-   created_at
-   related_resource_type/id (optional)

### AuditLog

-   organization
-   actor
-   action
-   resource_type
-   resource_id
-   metadata (JSON, exclude secrets)
-   ip address where appropriate
-   created_at

Do not allow normal users to edit/delete audit records.

## 6.6 Inventory correctness

This is a critical domain area.

-   Use `transaction.atomic()` for every operation that changes
    balances.
-   Use `select_for_update()` to lock existing inventory rows before
    modifying them.
-   For initial row creation, handle concurrent creation safely with a
    unique constraint and retry/re-fetch pattern.
-   Validate `on_hand_quantity >= 0`.
-   Validate `reserved_quantity >= 0`.
-   Validate `reserved_quantity <= on_hand_quantity`.
-   Available stock = on-hand minus reserved.
-   Reserve stock when an order is submitted for payment.
-   Release reservation on failed/cancelled/expired order as defined.
-   Consume reservation when the order is shipped/fulfilled.
-   Do not reduce on-hand at reservation time.
-   Use immutable movement records for each inventory or reservation
    event.
-   Use idempotency keys or unique references to prevent duplicate
    application of the same business event.
-   Add concurrency tests for two orders attempting to reserve the last
    available units.

## 6.7 Money and calculations

-   Use `DecimalField` in Django models.
-   Use `Decimal` in Python calculations.
-   Never calculate currency with `float`.
-   Define currency precision and rounding rules.
-   Store order-line price snapshots.
-   Calculate totals on the backend.
-   Ignore client-submitted totals.
-   Validate quantities as positive integers.
-   Clearly document the MVP tax treatment. Default to zero tax unless a
    simple configurable rate is implemented and consistently applied.

## 6.8 API design

Base URL: `/api/v1/`

Use REST conventions and consistent pagination.

Suggested routes:

``` text
/auth/register/
/auth/token/
/auth/token/refresh/
/auth/logout/
/auth/me/

/organizations/
/organizations/{id}/
/organizations/{id}/members/
/organizations/{id}/invitations/

/categories/
/products/
/products/{id}/
/products/{id}/archive/

/warehouses/
/warehouses/{id}/

/inventory/
/inventory/adjustments/
/inventory/movements/
/inventory/transfers/              # P1

/customers/
/customers/{id}/
/customers/{id}/orders/

/orders/
/orders/{id}/
/orders/{id}/submit/
/orders/{id}/confirm-payment/
/orders/{id}/fail-payment/
/orders/{id}/start-processing/
/orders/{id}/ship/
/orders/{id}/deliver/
/orders/{id}/cancel/

/suppliers/
/suppliers/{id}/

/purchase-orders/
/purchase-orders/{id}/
/purchase-orders/{id}/submit/
/purchase-orders/{id}/receive/

/analytics/overview/
/analytics/revenue/
/analytics/top-products/
/analytics/inventory/

/notifications/
/notifications/{id}/read/

/audit-logs/
```

Use action endpoints for state transitions rather than accepting
arbitrary status updates.

API requirements: - OpenAPI schema and Swagger UI. - Consistent
validation errors. - Pagination on list endpoints. - Filtering and
search. - Ordering only on approved fields. - Appropriate HTTP status
codes. - No stack traces or internal exception details in production. -
Rate limiting for authentication and invitation endpoints. - API tests
for permissions and tenant isolation.

## 6.9 Authentication strategy

Use SimpleJWT.

-   Short-lived access token.
-   Refresh token rotation and blacklist support where appropriate.
-   Store tokens using a secure approach. Prefer secure, HttpOnly
    cookies if the chosen frontend/backend deployment architecture
    supports them correctly; otherwise document the chosen storage and
    XSS protections.
-   Never put secrets in local storage without considering the risk.
-   Configure CORS and CSRF deliberately.
-   Implement logout/refresh behaviour and handle expired sessions.
-   Do not log passwords, tokens or invitation secrets.

------------------------------------------------------------------------

# 7. Frontend specification

## 7.1 Stack

-   Next.js with App Router.
-   React.
-   TypeScript strict mode.
-   Tailwind CSS.
-   shadcn/ui.
-   Originkit components where useful.
-   TanStack Query for server state.
-   React Hook Form.
-   Zod.
-   Recharts for charts.
-   Lucide icons.
-   Playwright for end-to-end tests.

Use compatible stable package versions and follow the installed
component library's conventions.

## 7.2 Visual direction

NEXUS should look like a polished, modern B2B SaaS product.

Desired qualities: - Premium but restrained. - Clear information
hierarchy. - Strong typography. - Spacious layout without wasting screen
space. - Neutral base palette with one controlled accent colour. -
Consistent card, border, radius and shadow system. - Dense operational
tables that remain readable. - Useful empty states. - Subtle
transitions, not excessive animation. - Responsive navigation and data
tables.

Avoid: - Excessive gradients. - Glassmorphism everywhere. - Decorative
elements that reduce readability. - Oversized headings inside
operational screens. - Random colours for every module. - Fake charts
and fake data. - Emoji as primary interface icons. - Unnecessary
animation. - Inconsistent component styles.

## 7.3 Hero and landing page

Use this exact Originkit starter command:

``` bash
npx originkit@latest add stats-02
```

Integrate the generated `stats-02` component into the marketing/landing
page hero or hero-adjacent statistics section.

The landing page should contain:

1.  Top navigation with NEXUS wordmark.
2.  Product navigation: Platform, Features, Security, Documentation.
3.  Sign in and Get started actions.
4.  Hero headline communicating unified commerce operations.
5.  Supporting copy describing products, inventory, orders and
    procurement in one workspace.
6.  Primary CTA: Get started.
7.  Secondary CTA: Explore dashboard / View demo.
8.  The Originkit `stats-02` section adapted to the product.
9.  A product screenshot or dashboard preview created from the actual
    application UI.
10. Feature sections for inventory, order management, procurement and
    analytics.
11. Security/tenant-isolation explanation.
12. Footer with product and documentation links.

Do not make the marketing page the majority of the project effort. The
authenticated application is the primary deliverable.

### Suggested hero copy

Eyebrow: `COMMERCE OPERATIONS, CONNECTED`

Headline:
`Run every part of your commerce operation from one workspace.`

Supporting text:
`Manage products, inventory, orders and procurement with a reliable operational platform built for growing businesses.`

Primary CTA: `Get started`

Secondary CTA: `Explore the platform`

Stats component: - Use capability-oriented labels where possible, such
as `Unified operations`, `Multi-warehouse`, `Role-based access`,
`Auditable inventory`. - If numeric demo stats are shown, visibly mark
them as sample/demo values. Never imply they represent real customers or
actual platform performance.

## 7.4 Authenticated application shell

Required layout: - Collapsible left sidebar. - Top bar. - Organization
switcher. - Search/command entry if implemented. - Notification menu. -
User profile menu. - Main content area. - Breadcrumbs on nested
screens. - Responsive mobile navigation.

Suggested sidebar:

``` text
Workspace
  Overview

Commerce
  Products
  Orders
  Customers

Operations
  Inventory
  Warehouses
  Suppliers
  Procurement

Insights
  Analytics
  Reports

Administration
  Team members
  Audit log
  Settings
```

Navigation items must be permission-aware. Backend authorization remains
authoritative.

## 7.5 Required screens

### Public

-   Landing page.
-   Login.
-   Registration.
-   Invitation acceptance.
-   Password reset screens (if implemented).

### Onboarding

-   Create organization.
-   Workspace selection.
-   First-run checklist.

### Dashboard

-   KPI cards.
-   Revenue trend.
-   Order status distribution.
-   Top products.
-   Low-stock list.
-   Recent orders.
-   Recent activity.

### Products

-   Product list with pagination.
-   Search and filters.
-   Create/edit form.
-   Product detail.
-   Archive confirmation.
-   Category management.

### Inventory

-   Stock overview.
-   Warehouse filter.
-   Product filter.
-   Available/on-hand/reserved quantities.
-   Adjustment form.
-   Movement history.
-   Low-stock view.

### Warehouses

-   Warehouse list.
-   Create/edit form.
-   Warehouse detail with inventory summary.

### Orders

-   Order list.
-   Status filters.
-   Create order flow.
-   Order details.
-   Item and payment summary.
-   Status timeline.
-   Valid action buttons based on state and role.
-   Cancellation confirmation.

### Customers

-   Customer list.
-   Create/edit form.
-   Customer detail.
-   Order history.

### Suppliers and procurement

-   Supplier list/detail/form.
-   Purchase-order list.
-   Create purchase order.
-   Purchase-order detail.
-   Submit order.
-   Receive goods form.
-   Receipt history.

### Analytics

-   Date range selector.
-   Revenue summary.
-   Order count.
-   Average order value.
-   Top products.
-   Inventory valuation.
-   Low-stock products.
-   CSV export where supported.

### Administration

-   Team list.
-   Invitation form.
-   Role changes.
-   Organization settings.
-   Audit log.
-   User profile.

## 7.6 Frontend implementation rules

-   Define TypeScript types for API contracts.
-   Centralize API client and authentication handling.
-   Use TanStack Query for fetching, caching and invalidation.
-   Invalidate the correct queries after mutations.
-   Do not store authoritative business data only in component state.
-   Use Zod for form schemas.
-   Display server validation messages near relevant fields.
-   Add loading, empty, error and success states to every data-driven
    screen.
-   Use confirmation dialogs for destructive or irreversible actions.
-   Prevent duplicate submissions while requests are in flight.
-   Use optimistic updates only when rollback behaviour is safe.
-   Use accessible labels, keyboard navigation and visible focus states.
-   Make tables usable on small screens through responsive layout or
    horizontal scrolling.
-   Do not expose secrets or internal stack traces in the browser.

------------------------------------------------------------------------

# 8. Dashboard data definitions

Every dashboard metric must be calculated from actual database data
scoped to the active organization.

Suggested metrics:

-   **Gross sales:** sum of qualifying order totals for the selected
    date range, using one documented order/payment rule.
-   **Successful payments:** sum of successful sandbox payment records.
-   **Orders:** count of orders created in the selected range, with
    status breakdown.
-   **Average order value:** qualifying order value divided by
    qualifying order count; handle zero safely.
-   **Low-stock products:** count of active products with available
    stock at or below their configured reorder level in the selected
    warehouse/scope.
-   **Inventory valuation:** sum of on-hand quantity multiplied by
    product cost price. Clearly label this as an estimate based on
    current cost price.
-   **Top products:** aggregate order-line quantities or revenue, with
    the chosen ranking basis labelled.
-   **Recent orders:** latest organization-scoped orders.

Date filters: - Today. - Last 7 days. - Last 30 days. - Last 90 days. -
Custom range.

Use the organization's configured timezone for date boundaries. Document
whether dates are inclusive/exclusive and test boundary conditions.

------------------------------------------------------------------------

# 9. Notifications and asynchronous tasks

Use Celery + Redis for tasks that do not need to block an HTTP response.

MVP tasks: - Low-stock alert generation. - Order confirmation
notification. - Order shipped/delivered notification. - Purchase-order
expected-date reminder (optional). - Invoice PDF generation (P1). -
Daily summary (P1).

Rules: - Core database transaction must commit before dispatching a
task; use `transaction.on_commit()` where appropriate. - Tasks must be
idempotent where retries are possible. - A task failure must not corrupt
order or inventory state. - Add retry/backoff for transient errors. -
Log task failures without exposing secrets. - Provide a development mode
where tasks can be executed synchronously or by a local worker.

------------------------------------------------------------------------

# 10. Security, privacy and operational requirements

-   Use Django password hashing.
-   Validate all input on the server.
-   Enforce tenant scope in every tenant-owned endpoint.
-   Use least-privilege role permissions.
-   Use CSRF protection where cookie authentication is used.
-   Configure CORS narrowly.
-   Use secure cookies in production.
-   Set `DEBUG=False` in production.
-   Store secrets in environment variables.
-   Restrict upload size and validate file type/content.
-   Do not trust file extensions alone.
-   Avoid exposing sequential IDs if UUIDs are feasible.
-   Add login/invitation throttling.
-   Avoid leaking whether another tenant's resource exists.
-   Do not log passwords, access tokens, refresh tokens or invitation
    tokens.
-   Use audit logs for role changes, inventory adjustments, order state
    transitions and procurement receipts.
-   Ensure logs do not contain unnecessary personal data.
-   Provide a privacy-conscious demo dataset.

------------------------------------------------------------------------

# 11. Testing and acceptance criteria

## 11.1 Backend tests

### Authentication

-   Registration succeeds with valid input.
-   Duplicate email is rejected.
-   Invalid credentials are rejected.
-   Refresh token works according to configuration.
-   Logout/revocation works if implemented.

### Tenancy

-   Member can access own organization records.
-   Non-member cannot access organization.
-   Tenant A cannot list tenant B records.
-   Tenant A cannot retrieve tenant B record by UUID.
-   Tenant A cannot attach tenant B product/customer/warehouse to an
    order.
-   Changing organization ID in request payload cannot bypass scope.

### Roles

-   Owner can manage members.
-   Admin has permitted management access.
-   Manager can operate commerce workflows.
-   Staff cannot change privileged settings.
-   Unauthorized state transitions are rejected.

### Products

-   SKU unique within organization.
-   Same SKU may exist in a different organization.
-   Negative prices rejected.
-   Archived products cannot be ordered.

### Inventory

-   Opening stock creates balance and movement.
-   Adjustment creates immutable movement.
-   Negative resulting stock is rejected.
-   Reservation reduces available stock but not on-hand stock.
-   Release restores availability exactly once.
-   Shipment consumes reservation and on-hand stock exactly once.
-   Concurrent reservations cannot oversell stock.

### Orders and payments

-   Order totals are computed on the backend.
-   Client cannot override price/total.
-   Order creation and reservation are atomic.
-   Payment confirmation is idempotent.
-   Failed payment follows documented state policy.
-   Invalid order transition is rejected.
-   Cancellation releases reservation once.
-   Delivered order cannot be cancelled through ordinary cancellation
    endpoint.

### Procurement

-   Purchase order belongs to organization.
-   Goods receipt increases stock.
-   Partial receipt works.
-   Over-receipt is rejected unless explicitly supported.
-   Duplicate receipt request cannot double stock.

### Analytics

-   Metrics are organization-scoped.
-   Date range filters work.
-   Empty datasets return valid zero/empty values.
-   Timezone boundaries are tested.

## 11.2 Frontend tests

-   Login and registration forms validate.
-   Workspace switcher changes active organization.
-   Protected pages require authentication.
-   Product create/edit/archive works.
-   Inventory adjustment works.
-   Order creation and payment flow works.
-   Order state buttons reflect valid transitions.
-   Purchase receipt flow works.
-   Loading, empty and error states render.
-   Permission-restricted actions are hidden or disabled appropriately.
-   Responsive navigation works.

## 11.3 End-to-end acceptance scenario

Seed a demo organization and execute:

1.  Log in as Owner.
2.  Create a warehouse.
3.  Create a category.
4.  Create two products.
5.  Add opening stock.
6.  Create a customer.
7.  Create an order for available products.
8.  Verify stock is reserved.
9.  Confirm sandbox payment.
10. Start processing and ship the order.
11. Verify on-hand and reserved quantities.
12. Mark the order delivered.
13. Create a supplier.
14. Create and submit a purchase order.
15. Receive goods.
16. Verify inventory increased.
17. Open analytics and verify the relevant totals.
18. Log in as a different tenant and verify that none of the first
    tenant's records are visible.

The application is not MVP-complete until this scenario passes.

------------------------------------------------------------------------

# 12. Seed data and demo experience

Create a deterministic seed command, for example:

``` bash
python manage.py seed_demo
```

Seed: - One demo organization. - One owner account. - One manager
account. - One staff account. - Three warehouses. - At least five
categories. - At least 20 products. - At least 10 customers. - At least
five suppliers. - Inventory balances and movement history. - A
representative set of orders in different valid states. - Purchase
orders with draft, ordered and partially received examples. -
Notifications and audit records.

Credentials must be documented as local demo-only credentials and must
not be reused in production.

Seed command must be safe to rerun or clearly detect existing demo data.
Do not duplicate records on every run.

------------------------------------------------------------------------

# 13. Deployment and developer experience

## 13.1 Local services

Use Docker Compose for: - PostgreSQL. - Redis. - Django API. - Celery
worker. - Next.js frontend.

A separate Celery beat service is only needed if scheduled tasks are
implemented.

## 13.2 Required files

``` text
/
├── MVP.md
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── manage.py
│   └── ...
└── frontend/
    ├── Dockerfile
    ├── package.json
    └── ...
```

## 13.3 Developer commands

Document exact commands for: - Installing dependencies. - Starting local
services. - Running migrations. - Creating a superuser. - Seeding demo
data. - Running backend tests. - Running frontend tests. - Running
lint/format checks. - Starting the frontend and backend independently.

## 13.4 Production readiness

-   Separate development and production settings.
-   Configure allowed hosts and CORS.
-   Use managed PostgreSQL and Redis where possible.
-   Persist uploaded media in object storage in production.
-   Configure static files correctly.
-   Add health/readiness endpoints.
-   Add structured logs.
-   Run migrations as a controlled deployment step.
-   Never run demo seed data automatically in production.
-   Document backup and restore considerations.

------------------------------------------------------------------------

# 14. Suggested 10-day build sequence

The schedule is a prioritization guide, not permission to skip tests.

### Day 1 --- Repository and backend foundation

-   Inspect repository.
-   Set up Django, DRF and PostgreSQL.
-   Configure custom user.
-   Add environment settings.
-   Create common response/error conventions.
-   Add health endpoint and API schema.

### Day 2 --- Tenancy and authorization

-   Organization and membership models.
-   Workspace onboarding.
-   JWT authentication.
-   Role permissions.
-   Tenant-scoped queryset/service helpers.
-   Cross-tenant tests.

### Day 3 --- Catalogue and warehouses

-   Categories.
-   Products.
-   Product CRUD.
-   Warehouses.
-   Search, filtering and pagination.
-   Frontend app shell and navigation.

### Day 4 --- Inventory

-   Inventory balances.
-   Movement ledger.
-   Opening stock and adjustments.
-   Low-stock rules.
-   Transaction and concurrency tests.
-   Inventory UI.

### Day 5 --- Customers and orders

-   Customer CRUD.
-   Order and order-item models.
-   Order creation.
-   Price snapshots and backend totals.
-   Stock reservation.
-   Order list/detail/create UI.

### Day 6 --- Payments and fulfilment

-   Sandbox payments.
-   Idempotency.
-   Order state machine.
-   Processing, shipping and delivery.
-   Cancellation and stock release.
-   End-to-end order tests.

### Day 7 --- Suppliers and procurement

-   Supplier CRUD.
-   Purchase orders.
-   Partial/full goods receipt.
-   Inventory receipt movements.
-   Procurement UI.

### Day 8 --- Dashboard and analytics

-   Aggregation queries.
-   Date filters.
-   KPI cards and charts.
-   Notifications.
-   CSV exports where feasible.

### Day 9 --- Quality and hardening

-   Full test suite.
-   Tenant/role security tests.
-   API documentation.
-   Loading/error/empty states.
-   Accessibility and responsive checks.
-   Performance review of obvious N+1 queries.

### Day 10 --- Deployment and handoff

-   Docker Compose validation.
-   Seed data.
-   README.
-   Production environment template.
-   Deploy frontend/backend if credentials and hosting are available.
-   Run end-to-end acceptance scenario.
-   Provide completion report.

------------------------------------------------------------------------

# 15. Definition of done

A feature is complete only when all applicable points are true:

-   Database model and migration exist.
-   Backend validation exists.
-   Tenant isolation is enforced.
-   Role/permission checks exist.
-   Business logic is in a service layer.
-   API endpoint is documented.
-   Frontend screen is connected to the real API.
-   Loading, empty, success and error states exist.
-   Automated tests cover the core behaviour.
-   No known critical data-integrity issue remains.
-   README/setup instructions are updated.

The project is complete when: - The core end-to-end acceptance scenario
passes. - Backend and frontend tests pass. - Docker Compose starts the
application. - Demo data can be seeded. - API docs are available. - No
critical tenant-isolation or inventory-integrity defect remains. - A new
developer can follow the README and run the project.

------------------------------------------------------------------------

# 16. Final agent handoff requirements

At the end of implementation, report:

1.  Repository structure created/modified.
2.  Features completed by module.
3.  Database entities and migrations.
4.  API endpoints implemented.
5.  Frontend routes/screens implemented.
6.  Originkit `stats-02` installation and integration details.
7.  Tests executed and pass/fail counts.
8.  Exact local run commands.
9.  Demo credentials.
10. Deployment URL(s), if deployed.
11. Known limitations and incomplete P1 features.
12. Any security or data-integrity concerns still open.

Do not report a feature as complete if it is only represented by a
frontend mock, placeholder response or untested code path.

**Primary engineering priority:** a small, coherent and secure commerce
operations system with correct Django architecture and transactional
inventory behaviour is more valuable than a large collection of
incomplete features.
