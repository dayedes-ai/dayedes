/**
 * ---------------------------------------------------------------------------
 * MODULE REGISTRY
 * ---------------------------------------------------------------------------
 * The shell knows nothing about individual features. Every module is a folder
 * under `src/modules/<name>/` that default-exports a ModuleManifest, and the
 * *only* wiring needed to add one is a single import + one array entry below.
 *
 * The sidebar, the router and the dashboard widget slots are all derived from
 * this array — see `buildNavigation`, `buildRoutes` and `collectWidgets`.
 */
import activity from './activity'
import content from './content'
import customers from './customers'
import dashboard from './dashboard'
import discounts from './discounts'
import importModule from './import'
import inventory from './inventory'
import media from './media'
import orders from './orders'
import products from './products'
import reports from './reports'
import settings from './settings'
import users from './users'

/** Every module manifest in the admin. Order here is irrelevant — nav uses `nav.order`. */
export const modules = [
  dashboard,
  products,
  inventory,
  importModule,
  media,
  orders,
  discounts,
  customers,
  content,
  reports,
  users,
  activity,
  settings,
]

export const NAV_GROUP_ORDER = ['Catalog', 'Sales', 'Customers', 'Content', 'Insights', 'System']

function moduleAllowed(manifest, can) {
  return can(manifest.permissions || [])
}

/** Nav entries a module contributes: either `nav.items[]` or one derived entry. */
function navItemsFor(manifest) {
  if (manifest.nav?.items?.length) {
    return manifest.nav.items.map((item) => ({
      permissions: manifest.permissions || [],
      icon: manifest.icon,
      ...item,
      moduleId: manifest.id,
    }))
  }
  const primary = manifest.routes?.[0]
  return [
    {
      moduleId: manifest.id,
      label: manifest.title,
      path: primary?.index ? '/' : `/${primary?.path ?? ''}`,
      icon: manifest.icon,
      permissions: manifest.permissions || [],
      end: !!primary?.index,
    },
  ]
}

/**
 * Grouped sidebar model. `can(permissions[])` comes from AuthContext, so items
 * the user cannot access are never rendered.
 */
export function buildNavigation(can) {
  const ungrouped = []
  const groups = new Map()

  for (const manifest of modules) {
    if (manifest.nav === false || !moduleAllowed(manifest, can)) continue
    const order = manifest.nav?.order ?? 100
    const items = navItemsFor(manifest)
      .filter((item) => can(item.permissions || []))
      .map((item) => ({ ...item, order: item.order ?? order }))
    if (!items.length) continue

    const groupName = manifest.nav?.group
    if (!groupName) {
      ungrouped.push(...items)
      continue
    }
    if (!groups.has(groupName)) groups.set(groupName, [])
    groups.get(groupName).push(...items)
  }

  const ordered = [...groups.entries()]
    .sort((a, b) => {
      const ai = NAV_GROUP_ORDER.indexOf(a[0])
      const bi = NAV_GROUP_ORDER.indexOf(b[0])
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
    })
    .map(([group, items]) => ({ group, items: items.sort((a, b) => a.order - b.order) }))

  return [{ group: null, items: ungrouped.sort((a, b) => a.order - b.order) }, ...ordered].filter(
    (section) => section.items.length,
  )
}

/**
 * React Router route objects for every module route the user may open.
 * `wrap(element, { permissions })` lets the shell add the permission guard,
 * Suspense boundary and error boundary in one place.
 */
export function buildRoutes(wrap) {
  const routes = []
  for (const manifest of modules) {
    for (const route of manifest.routes || []) {
      const permissions = route.permissions || manifest.permissions || []
      const element = wrap(route.element, { permissions, manifest, route })
      routes.push(route.index ? { index: true, element } : { path: route.path, element })
    }
  }
  return routes
}

/** Flat list of route metadata — powers breadcrumbs and the command palette. */
export function routeIndex() {
  const entries = []
  for (const manifest of modules) {
    for (const route of manifest.routes || []) {
      entries.push({
        moduleId: manifest.id,
        moduleTitle: manifest.title,
        path: route.index ? '' : route.path,
        label: route.label || manifest.title,
        icon: manifest.icon,
        permissions: route.permissions || manifest.permissions || [],
        hidden: route.hidden ?? false,
      })
    }
  }
  return entries
}

/** Widgets contributed to a slot (e.g. the dashboard), permission-filtered. */
export function collectWidgets(area, can) {
  return modules
    .filter((manifest) => can(manifest.permissions || []))
    .flatMap((manifest) =>
      (manifest.widgets || [])
        .filter((widget) => widget.area === area)
        .map((widget) => ({ ...widget, moduleId: manifest.id })),
    )
    .filter((widget) => can(widget.permissions || []))
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
}

export function getModule(id) {
  return modules.find((manifest) => manifest.id === id) || null
}
