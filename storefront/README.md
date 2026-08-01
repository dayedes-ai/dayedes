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
