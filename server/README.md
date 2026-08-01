# Dayedes — Backend API

Node 20 · Express 4 · MongoDB (Mongoose 8) · ESM · zod · JWT

The API implements [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md) exactly: same routes,
same payloads, same object shapes. Storefront and admin consume it without adaptation.

---

## Quick start

```bash
cp server/.env.example server/.env      # fill in MONGODB_URI + the two JWT secrets
npm install                             # from the repo root (workspaces)
npm run seed -w server -- --fresh       # 24 products, 12 orders, all content pages
npm run dev -w server                   # http://localhost:5000
```

Health check: <http://localhost:5000/api/health>

Seed credentials (all created by `npm run seed`):

| Role | Email | Password |
|---|---|---|
| Superadmin | `SEED_ADMIN_EMAIL` (default `admin@dayedes.com`) | `SEED_ADMIN_PASSWORD` (default `Dayedes@2026`) |
| Staff — catalogue | `meera@dayedes.com` | `Dayedes@Staff1` |
| Staff — orders & clients | `rohan@dayedes.com` | `Dayedes@Staff2` |
| Customers (mixed pending/approved/rejected) | `ananya.krishnan@example.com` … | `Dayedes@2026` |

---

## Scripts

| Script | What it does |
|---|---|
| `npm run dev -w server` | nodemon, watches `src/` |
| `npm start -w server` | production start (`node src/server.js`) |
| `npm run seed -w server` | idempotent seed; add `-- --fresh` to wipe first |
| `npm run create-admin -w server` | `-- --email a@b.com --password '…' --role superadmin` |
| `npm test -w server` | vitest + supertest + mongodb-memory-server |
| `npm run lint -w server` | eslint (flat config) |

---

## Architecture

Medusa-inspired layering — routes stay thin, services hold the rules.

```
src/
  config/       env.js (zod-validated), db.js, logger.js, constants.js
  models/       User Product Category Collection Cart Order Discount ContentPage
                Faq ContactMessage Setting Media ImportJob ActivityLog Counter RefreshToken
  middleware/   auth.js  validate.js  error.js  rateLimit.js  upload.js  asyncHandler.js
  services/     auth product cart order inventory import export report s3 razorpay mail activity
  controllers/  one per resource (+ controllers/admin/*)
  routes/       index.js mounts auth, products, categories, collections, cart, checkout,
                orders, payments, content, uploads, admin/*, health
  utils/        apiResponse money pagination slug csv orderNumber sanitize apiError
  scripts/      seed.js  createAdmin.js
  app.js server.js
tests/          unit auth products cart-order import
```

### Response envelope

Every response is one of exactly two shapes:

```jsonc
{ "success": true, "data": {}, "meta": { "page": 1, "limit": 20, "total": 57, "pages": 3 } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [ { "field": "email", "message": "…" } ] } }
```

`middleware/error.js` maps zod issues, Mongoose `ValidationError`/`CastError`, duplicate-key
(11000), body-size and multer errors onto the contract codes: `VALIDATION_ERROR` ·
`UNAUTHENTICATED` · `PENDING_APPROVAL` · `REJECTED` · `SUSPENDED` · `FORBIDDEN` · `NOT_FOUND` ·
`CONFLICT` · `RATE_LIMITED` · `SERVER_ERROR`.

### Auth and the approval gate

* Access token — 15 min, JSON body (`accessToken`), sent as `Authorization: Bearer …`.
* Refresh token — 30 days, httpOnly cookie `dyd_rt` **and** in the body for non-browser clients.
* Rotation: every `POST /api/auth/refresh` issues a new pair and revokes the old one. Only the
  SHA-256 hash is stored (`RefreshToken`), so a database dump cannot be replayed. Re-using a
  revoked token revokes the entire family for that user.
* Passwords are bcrypt cost 12; auth routes are rate limited to 10 requests / 15 min.
* `requireApprovedCustomer` guards **every** catalogue, cart, checkout and order route and
  answers `PENDING_APPROVAL`, `REJECTED` or `SUSPENDED` so the storefront can route on it.
  Staff, admin and superadmin bypass the gate.
* `requirePermission('products.write')` gates admin writes; `admin`/`superadmin` implicitly hold
  every permission. `GET /api/admin/roles` lists the keys.

### Money

Integer **paise** everywhere in the API — never floats. Totals are always recomputed
server-side in `cart.service.computeCart()` from live variant prices; a client-supplied amount is
never read. Tax comes from `Setting.taxRatePercent` (applied to subtotal − discount); standard
delivery is free above `Setting.freeShippingThreshold`.

> CSV files are the one exception: `price` and `compare_at_price` are written in **rupees**
> (`12499.00`) because that is what merchants type. Import multiplies by 100, export divides —
> so an export can be edited in a spreadsheet and imported straight back.

### Inventory

`POST /api/checkout/complete` validates stock, then decrements it atomically. On a replica set the
whole operation runs in a transaction; on a standalone `mongod` the service falls back to guarded
`findOneAndUpdate({ inventoryQuantity: { $gte: qty } })` conditional decrements and compensates
(re-increments) if a later line fails. Cancellations and full refunds restock. Every decrement
returns the variants that have fallen to or below `lowStockThreshold`.

Order numbers (`DYD-100001`, `DYD-100002`, …) come from an atomic `$inc` on the `Counter`
collection, so concurrent checkouts can never collide.

### Uploads

`POST /api/admin/uploads/presign` returns `{ key, uploadUrl, publicUrl }`. With `S3_BUCKET` and
AWS credentials set it is a genuine S3 presigned `PUT`; without them the same call returns a
signed local `PUT /api/uploads/local/<key>` that writes to `server/uploads/` and is served from
`/static`. **The response shape is identical either way**, so the admin never branches, and
`GET /api/health` reports `s3: "configured" | "disabled"`. Every upload is recorded in `Media`.
Guardrails: `image/jpeg|png|webp|avif`, 10 MB per file, 20 files per request — enforced server side.

### Bulk import

Strictly two phase:

1. `POST /api/admin/import/preview` (multipart `file`, field `type=products|inventory`) parses and
   validates **row by row**, stores an `ImportJob` with `status: "preview"` and a 1-hour TTL, and
   returns `{ importId, totalRows, columns, mapping, sample, errors[], summary { create, update, skip, error } }`.
   Nothing is written to the catalogue.
2. `POST /api/admin/import/commit` `{ importId }` applies it and returns
   `{ created, updated, skipped, failed, errors[] }`.

Shopify-style: repeat a `handle` to add variants — the first row of a handle carries the
product-level fields. Inventory imports match on `sku`. One bad row never aborts the file.

### Reports

`report.service.js` holds a `REPORT_DEFINITIONS` registry mapping a key to
`{ label, description, groupBy, columns, builder(params) }`, where each builder is a Mongo
aggregation pipeline. `GET /api/admin/reports` serialises the registry (this drives the modular
reports UI); `GET /api/admin/reports/:report?from&to&groupBy&format=csv` runs one. Adding a report
means adding one registry entry — no routing, no controller changes.

Reports: `sales` · `products` · `inventory` · `customers` · `discounts` · `taxes` ·
`abandoned-carts` · `low-stock` · `approvals`.

### Razorpay

All logic lives behind `isRazorpayEnabled()` in `services/razorpay.service.js` and is called with
`fetch` against the Razorpay REST API — the `razorpay` npm package is deliberately **not** a
dependency. Without keys, `POST /api/payments/razorpay/order` returns `{ stub: true, message }`
and `GET /api/payments/methods` reports `razorpay: enabled=false`; cash on delivery works end to
end today. `verifySignature()` and `verifyWebhookSignature()` implement the real HMAC-SHA256
checks now (timing-safe), so enabling payments is purely a matter of setting
`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`.

The webhook route is mounted before the JSON body parser so it keeps its raw body — it is the
only route that does.

### Security

helmet · CORS restricted to `CORS_ORIGINS` with credentials · 1 MB body limit · Mongo-operator
stripping on every body, query and param · bcrypt 12 · hashed, revocable refresh tokens ·
generic authentication errors (never reveals whether an address exists) · secrets redacted from
logs · `trust proxy` for correct client IPs behind Render.

Every mutating admin action is written to `ActivityLog` via `activity.service.js` and is readable
at `GET /api/admin/activity`.

---

## Route map

| Area | Routes |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /register` `/login` `/refresh` `/logout` `/forgot-password` `/reset-password` `/change-password` · `GET|PATCH /me` · `GET|POST /addresses` `PATCH|DELETE /addresses/:id` `POST /addresses/:id/default` |
| Catalogue *(approved)* | `GET /api/products` `/api/products/:idOrSlug` `/:idOrSlug/related` `/search/suggest` · `GET /api/categories` · `GET /api/collections` `/:slug` |
| Cart *(approved)* | `GET|DELETE /api/cart` · `POST /items` `PATCH|DELETE /items/:itemId` · `POST|DELETE /discount` · `POST /shipping-address` · `GET /shipping-options` · `POST /shipping-method` |
| Checkout *(approved)* | `POST /api/checkout/session` `/complete` |
| Orders *(approved)* | `GET /api/orders` `/:id` · `POST /:id/cancel` · `GET /api/orders/track/:orderNumber?email=` |
| Payments | `GET /api/payments/methods` · `POST /razorpay/order` `/razorpay/verify` `/razorpay/webhook` |
| Content | `GET /api/content/pages/:key` `/settings` `/faqs` · `POST /contact` · `PUT /pages/:key` `/settings` · `POST|PATCH|DELETE /faqs/:id` · `GET|PATCH /contact-messages` |
| Admin | `/api/admin/dashboard` `/products` `/categories` `/collections` `/inventory` `/import/*` `/export` `/uploads/*` `/orders` `/customers` `/discounts` `/users` `/roles` `/reports` `/activity` |

Full request/response shapes: `docs/API_CONTRACT.md`.

---

## Environment

See `.env.example` for the complete list. Only these are required:

| Var | Notes |
|---|---|
| `MONGODB_URI` | Atlas or local |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | ≥ 16 random characters each |
| `CORS_ORIGINS` | comma separated; must include the storefront and admin origins |

Optional groups degrade gracefully: no S3 → local disk; no Razorpay → COD only; no SMTP → mail is
printed by the console transport. `config/env.js` validates everything with zod at boot and exits
with a readable message if something is wrong.

---

## Testing

```bash
npm test -w server
```

* `tests/unit.test.js` — money, slugs, CSV, pricing rules, report registry, Razorpay HMAC,
  schema validation and the error envelope. No database required.
* `tests/auth.test.js` — registration, login, refresh rotation and re-use detection, the approval
  gate in all four states, RBAC.
* `tests/products.test.js` — listing, filtering, facets, sorting, pagination, detail, admin CRUD.
* `tests/cart-order.test.js` — cart maths, discounts, shipping thresholds, checkout, inventory
  decrement, cancellation restock, refunds, reports and dashboard.
* `tests/import.test.js` — CSV preview/commit (products and inventory), export round-trip, uploads.

The database-backed suites use `mongodb-memory-server`, which downloads a `mongod` binary on
first run and caches it in `~/.cache/mongodb-binaries`. On a machine that cannot reach
`fastdl.mongodb.org`, point the suite at any MongoDB instead:

```bash
MONGO_TEST_URI=mongodb://127.0.0.1:27017/dayedes-test npm test -w server
```

---

## Deployment — Render

`render.yaml` at the repo root defines the service. Manual setup is equally simple:

| Setting | Value |
|---|---|
| Environment | Node |
| Root directory | *(repo root — the server is an npm workspace)* |
| Build command | `npm ci --omit=dev --workspace server` |
| Start command | `npm start --workspace server` |
| Health check path | `/api/health` |
| Node version | 20 (`.nvmrc`) |

Then set the environment variables from `.env.example` in the Render dashboard —
at minimum `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` and `CORS_ORIGINS`
(the deployed storefront and admin origins). Render sets `PORT` itself; the server listens on
`process.env.PORT` and shuts down gracefully on `SIGTERM`, finishing in-flight requests first.

If you use S3 for media, add `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`,
`S3_BUCKET` and (optionally) `S3_PUBLIC_BASE_URL` for a CDN domain. Without them uploads are
written to the container's disk, which is ephemeral on Render — fine for a demo, not for
production.

Seed a fresh production database once with:

```bash
MONGODB_URI='…' npm run seed -w server -- --fresh
```
