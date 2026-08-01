import { useId } from 'react'
import styles from './tabs.module.css'

/**
 * Roving-tabindex tab strip. `tabs` = `[{ id, label, count, icon }]`.
 * Controlled via `value` / `onChange` so panels can live anywhere.
 */
export default function Tabs({ tabs = [], value, onChange, className = '' }) {
  const baseId = useId()

  function onKeyDown(event) {
    const index = tabs.findIndex((t) => t.id === value)
    if (index < 0) return
    let next = null
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = tabs.length - 1
    if (next === null) return
    event.preventDefault()
    onChange?.(tabs[next].id)
  }

  return (
    <div className={`${styles.tabs} ${className}`} role="tablist" onKeyDown={onKeyDown}>
      {tabs.map((tab) => {
        const active = tab.id === value
        return (
          <button
            key={tab.id}
            id={`${baseId}-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${baseId}-${tab.id}-panel`}
            tabIndex={active ? 0 : -1}
            className={`${styles.tab} ${active ? styles.active : ''}`}
            onClick={() => onChange?.(tab.id)}
          >
            {tab.icon}
            {tab.label}
            {tab.count !== undefined && tab.count !== null ? (
              <span className={styles.count}>{tab.count}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function TabPanel({ id, value, children }) {
  if (id !== value) return null
  return (
    <div role="tabpanel" className={styles.panel} tabIndex={0}>
      {children}
    </div>
  )
}
