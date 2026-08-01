<div align="center">
  <img src="storefront/public/logo-dayedes.png" alt="Dayedes" width="260" />
  <p><strong>Contemporary womenswear — invitation-only storefront + modular admin.</strong></p>
</div>

---

A production-shaped MERN commerce platform in three deployable pieces:

| Workspace | What it is | Runs on | Deploys to |
|---|---|---|---|
| `server/` | Express 4 + Mongoose 8 REST API | `:5000` | Render |
| `storefront/` | React 18 + Vite customer storefront | `:5173` | Vercel |
| `admin/` | React 18 + Vite modular admin panel | `:5174` | Vercel |

Storefront and admin are **completely bifurcated** — separate apps, separate builds, separate
deployments, separate origins. They share nothing but the API contract.

---

## Quick start

```bash
git clone <your-repo> dayedes && cd dayedes
npm install                              # installs all three workspaces

cp server/.env.example      server/.env
cp storefront/.env.example  storefront/.env
cp admin/.env.example       admin/.env
# edit server/.env → set MONGODB_URI (MongoDB Atlas) and the two JWT secrets

npm run seed                             # 24 products, 8 customers, 12 orders, all CMS pages
npm run dev                              # api :5000 · storefront :5173 · admin :5174
```

Seeded credentials come from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `server/.env`
(default `admin@dayedes.com` / `Dayedes@2026`). The seed also creates approved, pending
and rejected customers so you can exercise the approval gate immediately.

### Everything you can run

```bash
npm run dev                # all three, colour-coded
npm run dev:server         # api only
npm run seed               # seed (append `-- --fresh` to wipe first)
npm run lint               # eslint across all workspaces
npm test                   # server test suite
npm run build              # production builds for storefront + admin
npm run check              # repository sanity check (see below)
npm run verify             # lint → check → test → build, the full gate
```

---

## The access model

**The storefront is invitation-only.** Nothing is browsable without an approved account.

```
register  →  status: pending  →  admin reviews in Approvals queue  →  approved  →  full access
                     │                                              └→ rejected → reason shown
                     └→ /register/pending waiting room
```

- `POST /api/auth/register` creates a `pending` customer and returns **no tokens**.
- Login always succeeds; the client routes on `user.status`.
- `requireApprovedCustomer` guards every catalog, cart, checkout and order route server-side —
  a `403 PENDING_APPROVAL` from any endpoint bounces the user to the waiting room.
- Admins approve, reject (reason required), suspend, reinstate or bulk-approve from
  **Admin → Customers → Approvals**. The gate can be switched off entirely with
  `registrationApprovalRequired` in store settings.

Public routes: `/login` `/register` `/register/pending` `/forgot-password` `/reset-password`
`/privacy-policy` `/terms-conditions`. Everything else is gated.

---

## What's in the box

### Storefront (25 pages)
Home (CMS-driven sections) · About · FAQ · Contact · Shipping Info · PLP with faceted filters
(category, size, colour, price, tags — all URL-synced) · PDP with gallery, variant matrix,
live inventory, size guide and JSON-LD · Search overlay (⌘K typeahead) + search page ·
Cart page and drawer · Single-page checkout · Order confirmation · Account (profile, orders
with status timeline, address book) · Wishlist · 6 auth screens · Privacy · Terms · 404.

Sticky header with mega-menu and mobile drawer; footer, announcement bar, copyright and legal
links all render from store settings — **no hardcoded legal or copyright text anywhere**.

### Admin (13 modules)
Dashboard · Products · Inventory · Import · Media · Orders · Customers + Approvals · Discounts ·
Content (pages, FAQs, messages, legal) · Reports · Settings · Users & roles · Activity log.

Highlights:

- **Drag & drop everywhere it matters** — `react-dropzone` for multi-file image and CSV drops
  with per-file progress; `@dnd-kit` for reordering product images, CMS sections and FAQs.
  Every drag interaction has a keyboard equivalent.
- **Bulk inventory upload** — a four-step wizard: drop CSV → column mapping → *dry-run
  validation preview* with per-row errors → commit, with a downloadable error CSV and full
  import history. `POST /import/preview` writes nothing; nothing is committed until you say so.
- **Reports** — a server-side `REPORT_DEFINITIONS` registry (sales, products, inventory,
  customers, discounts, taxes, abandoned carts, low stock, approvals) rendered by one generic
  UI from `columns[]` / `rows[]` / `series[]`. Date presets, groupBy, Recharts charts, CSV export.
  **Adding a report is one server-side registry entry and zero admin code.**
- **Content module** — Strapi-lite. Section-based page editor with a type palette, drag reorder,
  and a schema-driven field renderer. Includes a Legal & Copyright panel for `copyrightText`,
  legal entity, GSTIN/CIN, footer columns and the Privacy/Terms bodies.

### API
126 routes. Integer-paise money, server-recomputed totals, atomic inventory decrements,
rotating refresh tokens, RBAC with granular permissions, activity audit log, presigned S3
uploads with a local-disk fallback, and Razorpay endpoints behind a feature flag.

---

## Modularity — the admin is a shell, not an app

Each admin feature is a self-contained folder exporting a manifest:

```js
// admin/src/modules/products/index.js
export default {
  id: 'products',
  title: 'Products',
  icon: TagIcon,
  nav: { group: 'Catalog', order: 10 },
  permissions: ['products.read'],
  routes: [
    { path: 'products',     element: <ProductList />, index: true },
    { path: 'products/new', element: <ProductForm /> },
    { path: 'products/:id', element: <ProductForm /> },
  ],
  widgets: [{ id: 'low-stock', area: 'dashboard', order: 20, component: LowStockWidget }],
};
```

`modules/registry.js` is a single array. The sidebar, router, breadcrumbs, ⌘K palette and
dashboard widget slots are all *derived* from it — `AppShell` contains zero feature knowledge.
Adding a module is one folder plus one import; removing one is deleting a folder. Modules whose
`permissions` the signed-in user lacks are hidden from the nav **and** blocked at the route.

Full contract and a worked "add a Suppliers module" example: [`admin/README.md`](admin/README.md).

---

## Payments — Razorpay is stubbed, deliberately

Cash on delivery works end to end today. Razorpay endpoints exist and are wired but inert:

```
POST /api/payments/razorpay/order     POST /api/payments/razorpay/verify
POST /api/payments/razorpay/webhook   GET  /api/payments/methods
```

All of it sits behind `isRazorpayEnabled()` in `server/src/services/razorpay.service.js`, which
checks for `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`. HMAC-SHA256 signature verification for
both payments and webhooks is **already implemented and unit-tested** — it isn't a placeholder.
The webhook route is mounted before the JSON body parser so it sees the raw body.

**To go live:** add the three env vars, and flip the storefront's payment step (it already reads
`GET /api/payments/methods` and renders Razorpay as disabled until the server reports otherwise).
No other code changes. The `razorpay` npm package is intentionally not a dependency — the service
talks to the REST API over `fetch`.

---

## Media storage

`POST /api/admin/uploads/presign` returns `{ key, uploadUrl, publicUrl }` and the client PUTs
straight to S3. With no `S3_BUCKET` configured the same endpoint returns a signed *local* upload
URL with an identical response shape, writing to `server/uploads/` and serving at `/static` — so
the admin never branches on storage backend, and `GET /api/health` reports `s3: "disabled"`.

Guardrails: 10 MB per file, 20 files per request, `image/jpeg|png|webp|avif` only, validated
server-side. Every upload is recorded in the `Media` collection and browsable in the media library.

**Production:** create an `ap-south-1` bucket, block public ACLs, serve through CloudFront, and set
`AWS_REGION` / `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `S3_BUCKET` / `S3_PUBLIC_BASE_URL`.

---

## Scheduled code parsing & sanity checks

`npm run check` runs `scripts/sanity-check.mjs`, which parses all 316 source files with esbuild
and then runs ten structural checks that lint cannot express:

| Check | Catches |
|---|---|
| `parse` | Syntax errors in every `.js/.jsx/.mjs` file |
| `imports` | Unresolvable relative imports and missing asset references |
| `contract` | **API drift** — client calls with no matching server route, documented routes that don't exist |
| `design-tokens` | Literal hex colours and px font sizes outside `tokens.css` |
| `money` | Float literals and fractional maths on price/total fields |
| `env` | `process.env.X` used but missing from `.env.example` |
| `stubs` | Leftover TODO/FIXME/lorem ipsum |
| `secrets` | AWS keys, Razorpay keys, Mongo URIs with credentials, committed `.env` |
| `shape` | Required files, workspace consistency |
| `modularity` | Admin module folders absent from `registry.js` or missing a manifest |

```bash
npm run check              # exits 1 on any error
npm run check -- --report  # writes reports/sanity-<timestamp>.md + sanity-latest.json
npm run check -- --json    # machine-readable
npm run check:strict       # warnings fail too
```

`.github/workflows/ci.yml` runs lint → sanity check → tests (against a real `mongo:7` service
container) → both production builds, on every push and PR **and on a weekday 06:30 IST cron**,
uploading the sanity report as an artifact.

Current status: **0 errors, 0 warnings** across 33,653 lines; 126 API routes reconciled against
107 client call sites.

---

## Testing

```bash
npm test -w @dayedes/server
```

47 offline unit tests (money, CSV, reports registry, Razorpay HMAC, schema validation, error
envelope, seed dataset) plus 76 integration tests covering the auth/approval gate, catalog
filtering and facets, cart → checkout → order with inventory decrement, and CSV import
preview/commit. Integration tests use `mongodb-memory-server`; point them at a real instance with:

```bash
MONGO_TEST_URI=mongodb://127.0.0.1:27017/dayedes-test npm test -w @dayedes/server
```

If no mongod is reachable, the DB-backed files skip with one actionable message rather than failing.

---

## Deployment

### Backend → Render
`render.yaml` at the repo root is a complete blueprint (New → Blueprint → point at the repo).
Or manually: root directory `.`, build `npm ci --workspace server --include-workspace-root`,
start `npm start --workspace server`, health check `/api/health`, then set the `sync: false`
variables in the dashboard. Seed once from a Render shell: `npm run seed -w @dayedes/server -- --fresh`.

### Frontends → Vercel
Two projects from the same repo.

| | Storefront | Admin |
|---|---|---|
| Root directory | `storefront` | `admin` |
| Build command | `npm run build` | `npm run build` |
| Output | `dist` | `dist` |
| Env | `VITE_API_URL=https://<api>.onrender.com` | same |

Both ship a `vercel.json` with the SPA rewrite. The admin also sends `X-Robots-Tag: noindex`.

### After deploying
Set `CORS_ORIGINS` on Render to both Vercel URLs (comma-separated) and redeploy the API.

### Database → MongoDB Atlas
M0 is fine to start. Allow Render's egress IPs (or `0.0.0.0/0` with a strong password), create a
dedicated app user, and use an SRV connection string. Transactions need a replica set — Atlas
gives you one; the server detects standalone connections and falls back to guarded conditional
updates automatically.

---

## Repository map

```
dayedes/
├── docs/
│   ├── API_CONTRACT.md      ← the source of truth: every route, payload and object shape
│   ├── BRAND.md             ← design system: palette, type scale, spacing, a11y rules
│   └── brand-template.png
├── server/                  → server/README.md
├── storefront/              → storefront/README.md
├── admin/                   → admin/README.md
├── scripts/sanity-check.mjs
├── .github/workflows/ci.yml
├── render.yaml
└── package.json             npm workspaces root
```

`docs/API_CONTRACT.md` is authoritative. Change it first, then the server, then the clients —
`npm run check` will tell you when the three have drifted apart.

---

## Design system

Palette (from the supplied brand template): Indigo `#1F2A44` · Sage `#A3B18A` ·
Warm Gray `#E6E4E1` · Charcoal `#555857`.

Typography is the **native system stack**, which resolves to San Francisco on Apple devices —
SF is not licensed for web redistribution, so `-apple-system, BlinkMacSystemFont, "SF Pro Display",
"Segoe UI", …` is the correct way to honour the brief. Headings are light-weight with tight
tracking; nav, buttons and labels are uppercase with wide tracking; radii stay at 2–4px.

Components reference semantic CSS variables only — the sanity check fails the build on literal
colours. WCAG 2.1 AA throughout; sage is never used for text on white (2.1:1) and is restricted
to surfaces, borders and text on indigo.

Full spec: [`docs/BRAND.md`](docs/BRAND.md).

---

## Known limitations

- **Wishlist is client-side** (`sessionStorage`). There is no `/api/wishlist` in the contract yet;
  `WishlistContext` is a drop-in swap when it ships.
- **Razorpay is inert** until keys are set — by design, see above.
- **Email uses a console transport** until SMTP vars are configured.
- **Local media storage is ephemeral on Render.** Fine for a demo; configure S3 for production.
