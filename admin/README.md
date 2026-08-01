# Dayedes — Admin

The Dayedes staff console. React 18 + Vite 5, TanStack Query v5, CSS Modules on a token
stylesheet, axios, react-hook-form + zod, @dnd-kit, react-dropzone, recharts, date-fns and
react-hot-toast. No CSS framework, no component library.

```bash
cp .env.example .env      # VITE_API_URL=http://localhost:5000
npm install
npm run dev               # http://localhost:5174
npm run build             # production bundle in dist/
npm run lint
```

`vite.config.js` proxies `/api` and `/static` to `http://localhost:5000`, so leaving
`VITE_API_URL` empty also works in development.

---

## The one idea: everything is a module

The shell (`src/shell/`) knows **nothing** about products, orders or reports. It renders a
sidebar, a topbar, breadcrumbs and a canvas, and it derives all three of

* the **navigation**,
* the **router**, and
* the **dashboard widget slots**

from one array: `src/modules/registry.js`.

```
src/modules/<name>/
  index.js          # default-exports a ModuleManifest  (JSX allowed — see note below)
  api.js            # TanStack Query hooks for this module only
  pages/            # route components (lazy-loaded)
  components/       # module-private components & widgets
  <name>.module.css # module-private styles
```

### ModuleManifest

```js
import { lazy } from 'react'
import { TagIcon } from '@/icons'

const ProductList = lazy(() => import('./pages/ProductList'))
const ProductForm = lazy(() => import('./pages/ProductForm'))

export default {
  id: 'products',                               // unique key
  title: 'Products',                            // sidebar label / breadcrumb fallback
  icon: TagIcon,                                // any component taking { size }
  nav: { group: 'Catalog', order: 10 },         // see "nav" below
  permissions: ['products.read'],               // hidden in nav *and* route-blocked without these
  routes: [
    { path: 'products',     element: <ProductList />, label: 'Products' },
    { path: 'products/new', element: <ProductForm />, label: 'New product',
      permissions: ['products.write'], hidden: true },
    { path: 'products/:id', element: <ProductForm />, label: 'Product', hidden: true },
  ],
  widgets: [
    { id: 'low-stock', area: 'dashboard', order: 20, component: LowStockWidget },
  ],
}
```

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Unique module id. |
| `title` | `string` | Sidebar label when `nav.items` is omitted. |
| `icon` | `Component` | Rendered as `<Icon size={17} />`. |
| `nav` | `object \| false` | `false` hides the module from the sidebar entirely (routes still work). |
| `nav.group` | `'Catalog' \| 'Sales' \| 'Customers' \| 'Content' \| 'Insights' \| 'System' \| null` | `null` pins the item above the grouped sections (the dashboard does this). |
| `nav.order` | `number` | Sort order inside the group. |
| `nav.items` | `array?` | Optional multiple entries: `{ label, path, order?, badge?, end?, permissions? }`. Without it, one entry is derived from `title` + the first route. |
| `nav.items[].badge` | `'pendingApprovals' \| 'lowStock'` | Live counter key from `shell/BadgeContext`. |
| `permissions` | `string[]` | Module-level gate. Empty array = any signed-in staff member. |
| `routes` | `array` | `{ path, element, index?, label?, permissions?, hidden? }`. `path` is relative to `/`. `index: true` makes it the `/` route. `hidden: true` keeps it out of breadcrumb/command-palette suggestions. |
| `widgets` | `array` | `{ id, area, order, component, permissions? }` — rendered by `<WidgetSlot area="…" />`. |

The registry exposes the helpers the shell uses:

* `buildNavigation(can)` → grouped, permission-filtered sidebar model
* `buildRoutes(wrap)` → React Router route objects (`wrap` adds the permission guard, the
  `<Suspense>` boundary and the `<ErrorBoundary>`)
* `collectWidgets(area, can)` → sorted, permission-filtered widget list
* `routeIndex()` → flat route metadata for breadcrumbs and the ⌘K palette

> **Why `index.js` contains JSX** — the manifest holds `element: <ProductList />`, so
> `vite.config.js` configures `@vitejs/plugin-react` with `include: /\.(js|jsx)$/`.

### Worked example — adding a "Suppliers" module

1. Create the folder:

```
src/modules/suppliers/
  index.js
  api.js
  pages/SupplierList.jsx
```

2. `api.js` — only this module's server calls:

```js
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { cleanParams } from '@/lib/hooks'

export function useSuppliers(params) {
  return useQuery({
    queryKey: ['suppliers', 'list', params],
    queryFn: async () => {
      const { data, meta } = await api.get('/admin/suppliers', cleanParams(params))
      return { rows: data || [], meta: meta || {} }
    },
  })
}
```

3. `pages/SupplierList.jsx` — build it from the shared components:

```jsx
import { DataTable, PageHeader, Pagination } from '@/components'
import { useUrlFilters } from '@/lib/hooks'
import { useSuppliers } from '../api'

export default function SupplierList() {
  const [filters, setFilters] = useUrlFilters({ q: '', page: 1, limit: 20 })
  const query = useSuppliers(filters)
  return (
    <>
      <PageHeader eyebrow="Catalog" title="Suppliers" />
      <DataTable
        columns={[{ key: 'name', header: 'Supplier' }, { key: 'email', header: 'Email' }]}
        rows={query.data?.rows || []}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        footer={<Pagination {...query.data?.meta} onPageChange={(page) => setFilters({ page })} />}
      />
    </>
  )
}
```

4. `index.js` — the manifest:

```jsx
import { lazy } from 'react'
import { BoxIcon } from '@/icons'

const SupplierList = lazy(() => import('./pages/SupplierList'))

export default {
  id: 'suppliers',
  title: 'Suppliers',
  icon: BoxIcon,
  nav: { group: 'Catalog', order: 50 },
  permissions: ['products.read'],
  routes: [{ path: 'suppliers', element: <SupplierList />, label: 'Suppliers' }],
  widgets: [],
}
```

5. Register it — **the only edit outside the folder**:

```js
// src/modules/registry.js
import suppliers from './suppliers'

export const modules = [ …, suppliers ]
```

The sidebar entry, the `/suppliers` route, the permission guard, the breadcrumb and the ⌘K
entry all appear automatically. Deleting the folder + the import removes every trace.

---

## Shipped modules

| Module | Routes | Permissions | Widget |
|---|---|---|---|
| `dashboard` | `/` | — | consumes `area: 'dashboard'` |
| `products` | `/products`, `/products/new`, `/products/:id` | `products.read` / `products.write` | — |
| `inventory` | `/inventory` | `products.read` / `inventory.write` | Low stock |
| `import` | `/import` | `import.write` | — |
| `media` | `/media` | `media.write` | — |
| `orders` | `/orders`, `/orders/:id`, `/orders/:id/invoice` | `orders.read` / `orders.write` | — |
| `discounts` | `/discounts` | `discounts.write` | Active discounts |
| `customers` | `/approvals`, `/customers`, `/customers/:id` | `customers.read` / `customers.approve` | Pending approvals |
| `content` | `/content`, `/content/legal`, `/content/:key`, `/faqs`, `/messages` | staff / `content.write` | New messages |
| `reports` | `/reports`, `/reports/:report` | `reports.read` | — |
| `users` | `/users` | `users.write` | — |
| `activity` | `/activity` | staff | — |
| `settings` | `/settings` | `settings.write` | — |

Permission keys mirror `server/src/config/constants.js`; `admin` and `superadmin` hold all of
them implicitly (`AuthContext.hasPermission`).

---

## Shared building blocks

`src/components/` (all exported from `@/components`):

`Badge` · `Button` · `Card` · `Checkbox` · `ConfirmDialog` · `DataTable` · `DateRangePicker` ·
`Drawer` · `Dropzone` (+ `UploadProgress`, `UploadErrors`) · `EmptyState` · `ErrorBoundary` ·
`ErrorState` · `FilterBar` · `Input` · `Modal` · `MoneyInput` · `PageHeader` · `Pagination` ·
`PermissionGate` · `Select` · `Skeleton` · `SortableList` · `StatCard` · `StatusPill` · `Switch` ·
`Tabs` / `TabPanel` · `Textarea` · `Toolbar`

`DataTable` is the table used by every module: column defs, sorting, row selection, sticky
header, loading skeleton, error retry, empty state, totals row and a footer slot for
`Pagination`.

`src/lib/`:

| File | Purpose |
|---|---|
| `api.js` | axios instance, JWT header, refresh-and-retry interceptor, `{success,data,meta}` unwrapping, `ApiError`, `downloadFile`, `assetUrl` |
| `format.js` | `formatINR`, `paiseToRupees`, `rupeesToPaise`, dates, names, bytes |
| `hooks.js` | `useUrlFilters` (URL-synced filters/pagination), `useDebounced`, `useSelection`, `useSortState`, `useHotkey`, `cleanParams` |
| `uploads.js` / `useUploader.js` | presigned-PUT upload with multipart fallback, validation, per-file progress |
| `csv.js` | CSV parse/serialise + download (import mapping, error reports) |
| `zodResolver.js` | 20-line zod ⇄ react-hook-form bridge |
| `useUnsavedChanges.js` | `useBlocker` + `beforeunload` guard for the editors |

## Conventions

* **Money** is integer **paise** everywhere on the wire. `MoneyInput` (input) and `formatINR`
  (output) are the only places that convert.
* **Tables** always URL-sync their filters, pagination and sort, and always render a loading
  skeleton, an error-with-retry state and an empty state.
* **Optimistic updates** with rollback are used for approvals, order status, inventory edits,
  FAQ reordering and message status.
* **Destructive actions** go through `ConfirmDialog`; the product and content editors block
  navigation while dirty.
* **Drag & drop** (product images, page sections, FAQs) always enables `KeyboardSensor` *and*
  renders explicit move up/down buttons, so it never requires a mouse.
* **No hard-coded colours or sizes** in components — only the CSS variables from
  `src/styles/tokens.css` (generated from `docs/BRAND.md`).

## Deployment

`vercel.json` sets the SPA rewrite (`/(.*) → /index.html`), `noindex` headers and the build
command. Set `VITE_API_URL` in the Vercel project to the deployed API origin.
