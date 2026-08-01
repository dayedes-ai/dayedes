import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Debounces a value (used by every search box). */
export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

/**
 * URL-synced filter/pagination state. Every table in the admin uses this so
 * that filters survive refresh, back/forward and deep links.
 */
export function useUrlFilters(defaults) {
  const [searchParams, setSearchParams] = useSearchParams()
  const defaultsRef = useRef(defaults)
  defaultsRef.current = defaults

  const values = useMemo(() => {
    const out = { ...defaultsRef.current }
    for (const key of Object.keys(defaultsRef.current)) {
      const raw = searchParams.get(key)
      if (raw === null) continue
      out[key] = typeof defaultsRef.current[key] === 'number' ? Number(raw) || 0 : raw
    }
    return out
  }, [searchParams])

  const setValues = useCallback(
    (patch, { resetPage = true } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(patch)) {
            const isDefault = value === defaultsRef.current[key]
            if (value === '' || value === null || value === undefined || isDefault) next.delete(key)
            else next.set(key, String(value))
          }
          if (resetPage && !('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const reset = useCallback(() => setSearchParams({}, { replace: true }), [setSearchParams])

  return [values, setValues, reset]
}

/** Strips empty values before sending query params to the API. */
export function cleanParams(params) {
  const out = {}
  for (const [k, v] of Object.entries(params || {})) {
    if (v === '' || v === null || v === undefined) continue
    out[k] = v
  }
  return out
}

/** Row-selection state for DataTable bulk toolbars. */
export function useSelection(ids = []) {
  const [selected, setSelected] = useState([])
  const idsKey = ids.join('|')

  useEffect(() => {
    setSelected((prev) => prev.filter((id) => ids.includes(id)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey])

  const toggle = useCallback((id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  const toggleAll = useCallback(() => {
    setSelected((prev) => (prev.length === ids.length ? [] : [...ids]))
  }, [ids])

  const clear = useCallback(() => setSelected([]), [])

  return { selected, setSelected, toggle, toggleAll, clear }
}

/** Global keyboard shortcut (used for the ⌘K palette). */
export function useHotkey(key, handler, { meta = false } = {}) {
  const handlerRef = useRef(handler)
  handlerRef.current = handler
  useEffect(() => {
    function onKeyDown(event) {
      const modifier = event.metaKey || event.ctrlKey
      if (meta && !modifier) return
      if (event.key.toLowerCase() !== key.toLowerCase()) return
      event.preventDefault()
      handlerRef.current(event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [key, meta])
}

export function useOnClickOutside(ref, handler) {
  const handlerRef = useRef(handler)
  handlerRef.current = handler
  useEffect(() => {
    function onPointerDown(event) {
      if (!ref.current || ref.current.contains(event.target)) return
      handlerRef.current(event)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [ref])
}

/** Local sort state helper: `[{key,dir}, toggle]`. */
export function useSortState(initial = null) {
  const [sort, setSort] = useState(initial)
  const toggle = useCallback((key) => {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }, [])
  return [sort, toggle, setSort]
}

export function sortRows(rows, sort) {
  if (!sort?.key) return rows
  const dir = sort.dir === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => {
    const av = a?.[sort.key]
    const bv = b?.[sort.key]
    if (av === bv) return 0
    if (av === null || av === undefined) return 1
    if (bv === null || bv === undefined) return -1
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
    return String(av).localeCompare(String(bv), 'en', { numeric: true }) * dir
  })
}
