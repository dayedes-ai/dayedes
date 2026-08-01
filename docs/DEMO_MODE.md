# Demo mode — contract

A build-time flag that makes the storefront and admin run **entirely without a backend**, so a
reviewer can click through the whole product on a static Vercel deploy. Off by default and fully
dead-code-eliminated from normal production builds.

```bash
VITE_DEMO=true npm run build   # demo build
npm run build                  # normal build — zero demo code in the bundle
```

---

## 1. How it hooks in

Every request in both apps goes through a single axios instance (`http` in `src/lib/api.js`).
Demo mode replaces **`http.defaults.adapter`** — nothing else. All existing interceptors, the
`{ success, data, meta }` unwrap, `ApiError` mapping, token handling and refresh logic keep working
untouched, because from their point of view the network simply answered.

In `src/main.jsx`, before the first render:

```js
if (import.meta.env.VITE_DEMO === 'true') {
  const { installDemo } = await import('./lib/demo');
  await installDemo();
}
```

Vite replaces `import.meta.env.VITE_DEMO` with a string literal at build time, so in a normal build
this collapses to `if ('undefined' === 'true')` and Rollup drops the branch *and* the dynamic
import — the fixtures never enter the bundle. **Verify this**: the demo chunk must not appear in the
output of a plain `npm run build`.

Do not gate on `NODE_ENV`, and do not check the flag anywhere except `main.jsx` and inside
`src/lib/demo/`. No component should ever contain `if (demo)`.

---

## 2. The adapter

```
src/lib/demo/
  index.js     installDemo() — installs the adapter, seeds the store, signs the user in
  adapter.js   axios adapter: routes { method, url, params, data } → a handler
  routes.js    the route table
  store.js     mutable in-memory state, seeded from data.js
  data.js      fixtures
  DemoBanner.jsx
```

### Adapter shape

```js
export function demoAdapter(config) {
  // config.url is relative to baseURL, e.g. '/products' or '/admin/orders/64f…'
  // config.params  — query object (storefront also passes params via config.params)
  // config.data    — JSON string or object, depending on the caller
  return new Promise((resolve, reject) => { … });
}
```

Resolve with an axios-shaped response:

```js
{ data: { success: true, data: <payload>, meta: <meta|undefined> },
  status: 200, statusText: 'OK', headers: {}, config }
```

Reject with an axios-shaped error so `toApiError` maps it correctly:

```js
Object.assign(new Error(message), {
  isAxiosError: true, config,
  response: { status, data: { success: false, error: { code, message, details } }, headers: {}, config },
})
```

### Requirements

- **Latency.** Resolve after a random 120–320 ms so loading skeletons and optimistic updates are
  actually visible. Instant responses make the UI look broken-fast and hide real states.
- **Route matching** on method + path pattern with `:param` capture, matching the paths in
  `docs/API_CONTRACT.md` exactly. Unmatched routes must reject with a 404 `NOT_FOUND` whose message
  names the method and path — silent `undefined` is the worst possible failure here.
- **Pagination, filtering, sorting and faceting are computed for real** against the in-memory store,
  honouring the same query params the server supports. Reviewers will use the filters.
- **Mutations mutate the store** and are visible on subsequent reads. State lives in memory only and
  resets on reload; say so in the banner.
- **CSV downloads** must produce a real Blob so the download actually works.

---

## 3. Auth in demo mode

No login wall. `installDemo()` seeds a signed-in session before React mounts: write a fake token to
the same storage key the app already uses, and have `GET /auth/me` (storefront) /
`GET /auth/me` + login (admin) return the demo user.

- **Admin** — signed in as `Aarav Shah`, role `superadmin`, all permissions. `/login` stays reachable
  and works with any credentials.
- **Storefront** — signed in as an **approved** customer.

### Storefront persona switcher (important)

The approval gate is this product's most distinctive feature and a reviewer cannot see it if they are
permanently approved. Put a persona switcher in the demo banner with three options — **Approved**,
**Pending**, **Rejected** — that swaps the current user and re-renders. Pending must land on the
waiting room, rejected on the blocked screen, approved on the catalog. This is the single most
valuable thing in the demo build; make it obvious and one click.

---

## 4. Demo banner

A slim fixed bar, present in both apps, that does not overlap content (offset the app shell by its
height). Content: "Demo — sample data, no backend. Changes reset on reload." Plus the persona
switcher on the storefront. Dismissible for the session. Style it from existing design tokens; it
must look deliberate, not like a debug tool.

---

## 5. Fixtures

Mirror `server/src/scripts/seed.js` closely enough that the demo is representative:

- **24 products**, contemporary Indian womenswear, ₹4,500–₹38,000 in **integer paise**, 3–6 variants
  each (Size XS–XL × brand colours), unique SKUs, some low-stock and some sold-out variants,
  a few with `compareAtPrice`, several `isFeatured` / `isNewArrival`.
- **6 categories** (one nested), **4 collections**.
- **Images**: Unsplash URLs with sizing params. Every product needs 3–4 images so the gallery and the
  admin's drag-reorder grid are worth looking at. Verify the URLs resolve.
- **All 9 content pages** with real Dayedes editorial copy, **14 FAQs** across 4 categories,
  **store settings** including footer columns, copyright and legal text.
- **12 orders** spanning every status/paymentStatus/fulfilmentStatus, with timelines and realistic
  dates across the last 90 days.
- **8 customers** — approved, pending (with an application reason) and rejected. The pending ones
  populate the approvals queue, so give them convincing reasons.
- **3 discounts**, and enough order history that the **reports produce non-trivial charts** — daily
  points across 90 days with believable variance, not a flat line.

Money stays integer paise everywhere. Dates are ISO strings, generated relative to `Date.now()` so
the demo never looks stale.

---

## 6. Also do

- Add `VITE_DEMO=` (commented, with an explanation) to the app's `.env.example`.
- Document demo mode in the app's `README.md`.
- `npx eslint src` and **both** builds (`npm run build` and `VITE_DEMO=true npm run build`) must be
  clean, with no new warnings.
