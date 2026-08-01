import { useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { titleCase } from '@/lib/format'
import { routeIndex } from '@/modules/registry'
import styles from './shell.module.css'

const OBJECT_ID = /^[0-9a-f]{24}$/i

export default function Breadcrumbs() {
  const { pathname } = useLocation()
  const routes = useMemo(() => routeIndex(), [])

  const crumbs = useMemo(() => {
    const segments = pathname.split('/').filter(Boolean)
    const items = [{ label: 'Home', to: '/' }]
    let accumulated = ''
    segments.forEach((segment, index) => {
      accumulated += `/${segment}`
      const literal = routes.find((route) => `/${route.path}` === accumulated)
      const dynamic = routes.find((route) => {
        const parts = `/${route.path}`.split('/')
        const current = accumulated.split('/')
        if (parts.length !== current.length) return false
        return parts.every((part, i) => part.startsWith(':') || part === current[i])
      })
      let label
      if (literal) label = literal.label
      else if (OBJECT_ID.test(segment)) label = dynamic ? `${dynamic.label}` : 'Detail'
      else if (segment === 'new') label = 'New'
      else label = titleCase(segment)
      items.push({ label, to: accumulated, current: index === segments.length - 1 })
    })
    return items
  }, [pathname, routes])

  if (crumbs.length <= 1) return null

  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      {crumbs.map((crumb, index) => (
        <span key={crumb.to}>
          {index > 0 ? (
            <span className={styles.crumbSeparator} aria-hidden="true">
              /{' '}
            </span>
          ) : null}
          {crumb.current ? (
            <span className={styles.crumbCurrent} aria-current="page">
              {crumb.label}
            </span>
          ) : (
            <Link to={crumb.to}>{crumb.label}</Link>
          )}
        </span>
      ))}
    </nav>
  )
}
