import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Modal } from '@/components'
import { SearchIcon } from '@/icons'
import { api, assetUrl } from '@/lib/api'
import { formatINR, fullName, truncate } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { routeIndex } from '@/modules/registry'
import styles from './shell.module.css'

async function searchAll(term, can) {
  const jobs = []
  if (can(['products.read'])) {
    jobs.push(
      api
        .get('/admin/products', { q: term, limit: 5 })
        .then(({ data }) =>
          (data || []).map((product) => ({
            id: `product-${product.id}`,
            group: 'Products',
            label: product.title,
            meta: product.priceRange ? formatINR(product.priceRange.min) : product.status,
            thumbnail: product.thumbnail,
            to: `/products/${product.id}`,
          })),
        )
        .catch(() => []),
    )
  }
  if (can(['orders.read'])) {
    jobs.push(
      api
        .get('/admin/orders', { q: term, limit: 5 })
        .then(({ data }) =>
          (data || []).map((order) => ({
            id: `order-${order.id}`,
            group: 'Orders',
            label: order.orderNumber,
            meta: `${order.email} · ${formatINR(order.total)}`,
            to: `/orders/${order.id}`,
          })),
        )
        .catch(() => []),
    )
  }
  if (can(['customers.read'])) {
    jobs.push(
      api
        .get('/admin/customers', { q: term, limit: 5 })
        .then(({ data }) =>
          (data || []).map((customer) => ({
            id: `customer-${customer.id}`,
            group: 'Customers',
            label: fullName(customer),
            meta: customer.email,
            to: `/customers/${customer.id}`,
          })),
        )
        .catch(() => []),
    )
  }
  const settled = await Promise.all(jobs)
  return settled.flat()
}

export default function CommandPalette({ open, onClose }) {
  const [term, setTerm] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const debounced = useDebounced(term.trim(), 250)
  const navigate = useNavigate()
  const { hasEveryPermission } = useAuth()

  useEffect(() => {
    if (open) {
      setTerm('')
      setActiveIndex(0)
    }
  }, [open])

  const { data: remote = [], isFetching } = useQuery({
    queryKey: ['command-palette', debounced],
    queryFn: () => searchAll(debounced, hasEveryPermission),
    enabled: open && debounced.length >= 2,
    staleTime: 15_000,
  })

  const navResults = useMemo(() => {
    const needle = debounced.toLowerCase()
    return routeIndex()
      .filter((route) => !route.path.includes(':') && !route.hidden)
      .filter((route) => hasEveryPermission(route.permissions))
      .filter((route) => !needle || route.label.toLowerCase().includes(needle))
      .map((route) => ({
        id: `nav-${route.path || 'home'}`,
        group: 'Go to',
        label: route.label,
        meta: `/${route.path}`,
        to: `/${route.path}`,
      }))
      .slice(0, 6)
  }, [debounced, hasEveryPermission])

  const results = useMemo(() => [...remote, ...navResults], [remote, navResults])

  useEffect(() => {
    setActiveIndex(0)
  }, [results.length])

  function go(item) {
    if (!item) return
    onClose()
    navigate(item.to)
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((i) => (i + 1) % Math.max(results.length, 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((i) => (i - 1 + results.length) % Math.max(results.length, 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      go(results[activeIndex])
    }
  }

  let lastGroup = null

  return (
    <Modal open={open} onClose={onClose} size="md" labelledBy="palette-label">
      <span id="palette-label" className="dyd-visually-hidden">
        Global search
      </span>
      <div className={styles.paletteInputRow}>
        <SearchIcon size={18} />
        <input
          className={styles.paletteInput}
          placeholder="Search orders, products, customers…"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Search orders, products and customers"
          data-autofocus
        />
        {isFetching ? <span className={styles.paletteMeta}>Searching…</span> : null}
      </div>
      {results.length ? (
        <ul className={styles.paletteResults}>
          {results.map((item, index) => {
            const showGroup = item.group !== lastGroup
            lastGroup = item.group
            return (
              <li key={item.id}>
                {showGroup ? <div className={styles.paletteGroup}>{item.group}</div> : null}
                <button
                  type="button"
                  className={`${styles.paletteItem} ${index === activeIndex ? styles.paletteItemActive : ''}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => go(item)}
                >
                  {item.thumbnail ? (
                    <img src={assetUrl(item.thumbnail)} alt="" className={styles.paletteThumb} />
                  ) : null}
                  <span>{truncate(item.label, 52)}</span>
                  {item.meta ? <span className={styles.paletteMeta}>{truncate(item.meta, 34)}</span> : null}
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className={styles.paletteEmpty}>
          {debounced.length >= 2 ? 'No matches found.' : 'Type at least 2 characters to search.'}
        </div>
      )}
    </Modal>
  )
}
