# Dayedes — Storefront

The customer-facing storefront for **Dayedes**, a contemporary womenswear house.
React 18 + Vite 5, TanStack Query for server state, CSS Modules over a global token sheet.

> The storefront is **fully gated**. Only `/login`, `/register`, `/register/pending`,
> `/forgot-password`, `/reset-password`, `/privacy-policy` and `/terms-conditions` are public.
> Everything else sits behind `<RequireApproved>`.

---

## Getting started

```bash
cp .env.example .env      # VITE_API_URL=http://localhost:5000
npm install
npm run dev               # http://localhost:5173
```

`/api` and `/static` are proxied to the API server in dev, so the app also works with a
relative `VITE_API_URL`.

| Script | Purpose |
|---|---|
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint (flat config, React + hooks rules) |

---

## The approval gate

`GET /api/auth/me` returns `user.status`. `RequireApproved` routes on it:

| Status | Behaviour |
|---|---|
| not signed in | `→ /login?next=<path>` |
| `pending` | `→ /register/pending` — a waiting-room page: what happens next, turnaround, support email, sign out |
| `rejected` / `suspended` | `→ /account-unavailable` — the reason plus a route to a human |
| `approved` | renders |

A `403 PENDING_APPROVAL` from *any* endpoint is caught by the axios interceptor, which emits
`dyd:pending-approval`; `AuthContext` listens and routes to the pending screen. `REJECTED` /
`SUSPENDED` behave the same way for `/account-unavailable`.

Registration is a two-step form (account details → business/interest details, including a
"why do you want access" textarea). The success screen explains that an administrator reviews
every request.

---

## Demo mode

A build-time flag that runs the whole storefront **without a backend**, for a static review
deploy. Off by default and fully dead-code-eliminated from normal builds.

```bash
VITE_DEMO=true npm run build   # demo build — no API needed
npm run build                  # normal build — zero demo code in dist/
VITE_DEMO=true npm run dev     # same thing against the dev server
```

**How it works.** `src/main.jsx` is the only file in the app that reads the flag. When it is
`"true"` it dynamically imports `src/lib/demo/` and swaps a single thing — `http.defaults.adapter`
on the axios instance in `src/lib/api.js`. Every interceptor keeps working untouched: Bearer
injection, the `{ success, data, meta }` unwrap, `ApiError` mapping, the 401 refresh queue. From
their point of view the network simply answered. Vite replaces the flag with a string literal at
build time, so a plain `npm run build` drops the branch *and* the dynamic import.

```
src/lib/demo/
  index.js        installDemo() — installs the adapter, seeds the store, signs the user in
  adapter.js      axios adapter: { method, url, params, data } → a handler, with 120–320ms latency
  routes.js       the route table, paths exactly as in docs/API_CONTRACT.md
  store.js        mutable in-memory state: catalogue, cart pricing engine, checkout, orders
  data.js         fixtures — 24 products, 6 categories, 4 collections, 12 orders, all 9 CMS pages
  DemoBanner.jsx  the bar, with the persona switcher
```

**What actually works.** Not stubs — the store computes for real:

- `GET /products` honours `q, category, collection, size, color, minPrice, maxPrice, tags, sort,
  page, limit` and returns `meta.facets` computed over the filtered set, so the filter rail
  narrows as you click. A parent category rolls up its children.
- `/products/search/suggest` does real substring matching across products, categories and
  collections.
- The bag adds, updates against variant stock, removes and clears. `WELCOME10` and `SHIPFREE`
  apply; `ATELIER1500` fails below its ₹20,000 minimum and `RESORT25` fails as expired, each with
  the message the server would send. Shipping options and the free-shipping threshold are live.
- Checkout runs end to end: `POST /checkout/session` → `/checkout/complete` creates a real order,
  decrements inventory and empties the bag. The order appears at `/checkout/success/:orderNumber`
  and under `/account/orders` with a status timeline. Cancelling restocks.
- `GET /payments/methods` returns COD enabled and Razorpay disabled, matching the current build.
- The address book is full CRUD and persists for the session.

Mutations really mutate and are visible on the next read. State is memory-only and resets on
reload — the banner says so. An unmatched endpoint rejects with a 404 that names the method and
path rather than resolving to `undefined`.

**The persona switcher.** The approval gate is the most distinctive thing about this storefront and
a reviewer cannot see it if they are permanently approved. The demo bar carries three one-click
personas:

| Persona | Lands on | What it demonstrates |
|---|---|---|
| **Approved** | `/` | The full catalogue, bag and checkout |
| **Pending** | `/register/pending` | The waiting room, with the application reason on file |
| **Rejected** | `/account-unavailable` | The blocked screen, with the reason we gave |

Switching swaps the user behind `GET /auth/me`, clears the query cache and routes. The choice is
kept in `sessionStorage`, so signing out from the waiting room and back in does not silently drop
you back to the approved customer.

The bar is mounted unconditionally from `main.jsx` and renders `null` unless demo mode installed
itself, so no component in the app contains an `if (demo)`. Its CSS is injected at runtime from the
same design tokens as the rest of the storefront, and it offsets the app shell by its own measured
height so it never covers the header. It is dismissible for the session.

---

## Architecture

```
src/
  lib/        api.js        axios instance — Bearer injection, 401 refresh-once-then-logout,
                            403 PENDING_APPROVAL handling, unwraps { success, data, meta }
              queries.js    every TanStack query/mutation hook, one per endpoint
              money.js      formatINR(paise) — money is always integer paise
              seo.js        useSeo, useJsonLd, Product + Breadcrumb JSON-LD builders
              cn.js         classname joiner
              constants.js  sort options, statuses, Indian states, colour swatches, size guide
              fallbackContent.js  editorial fallbacks for every CMS-driven page
              demo/         backend-free demo mode (see above) — never in a normal build
  context/    AuthContext · CartContext · UIContext · WishlistContext
  components/ layout · ui · product · cart · search · home · account · auth
  pages/      25 route components, all lazily imported in routes.jsx
  styles/     reset.css · tokens.css · global.css
```

### Data contract

Everything follows `docs/API_CONTRACT.md`. The axios response interceptor unwraps the envelope,
so every call resolves to `{ data, meta }`. Errors are normalised into `ApiError`
(`code`, `status`, `details`, `fieldErrors`) which the forms feed straight into
`react-hook-form`'s `setError`.

### Content-driven pages

Home and About render from `GET /api/content/pages/:key` via `SectionRenderer`, which maps a
section `type` onto a component: `hero`, `banner`, `featured-products`, `editorial`, `split`,
`quote`, `logos`, `newsletter`, `richtext`. FAQ, Contact, Shipping, Privacy and Terms read
their own CMS documents. **Every one of them ships real Dayedes fallback copy**
(`lib/fallbackContent.js`) so the storefront looks complete before anything is seeded.

The footer — link columns, socials, legal line, announcement bar, free-shipping threshold —
comes entirely from `GET /api/content/settings`. Nothing there is hardcoded in components.

### URL state

The PLP keeps filters, sort and page in the query string (`?size=M,L&color=Indigo&sort=price_asc&page=2`),
so results are shareable and the back button behaves. Facets come from `meta.facets`.

---

## Design system

`styles/tokens.css` implements `docs/BRAND.md` verbatim — palette, semantic aliases, the
system-font stack (SF on Apple hardware), the clamp-based type scale, space, near-square radii
and motion. **Components only ever reference semantic CSS variables** (`--color-primary`,
`--fs-h2`, `--space-5`); no raw hex or px font sizes.

- Off-white page, white cards, 1px warm-grey hairlines, no heavy shadows
- Product imagery 3:4, `scale(1.03)` on hover over 600ms
- Header sticky, turns white on scroll; drawer nav under 1024px
- Breakpoints 480 / 768 / 1024 / 1280 / 1600, mobile-first
- `prefers-reduced-motion` collapses every transition

## Accessibility

WCAG 2.1 AA. Skip-to-content link, semantic landmarks, `2px` focus ring with offset, focus trap
plus Escape on every modal/drawer/overlay, `aria-live="polite"` form errors, `aria-current` on
nav and pagination, alt text on all imagery, and keyboard operation for the gallery
(arrow keys), search overlay (⌘K, arrows, Enter) and tabs.

## Storage policy

`localStorage` holds only the access token. Recent searches and the wishlist live in
`sessionStorage` (the wishlist moves server-side when `/api/wishlist` ships). **The cart is
always server state** — `GET /api/cart` is the single source of truth.

## Deploying

`vercel.json` rewrites every path to `/index.html` for the SPA router and sets immutable
caching on hashed assets. Set `VITE_API_URL` in the project environment.

For a **review deploy with no backend**, set `VITE_DEMO=true` in the Vercel project environment
instead (leave `VITE_API_URL` blank — nothing reaches the network). Keep it unset on any
environment that talks to a real API; the demo module is dropped from the bundle entirely when the
flag is absent.
