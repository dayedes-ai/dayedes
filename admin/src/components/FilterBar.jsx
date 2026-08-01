import styles from './surface.module.css'

export default function FilterBar({ children, className = '' }) {
  return (
    <div className={`${styles.filterBar} ${className}`} role="search">
      {children}
    </div>
  )
}

export function FilterSearch({ children }) {
  return <div className={styles.filterSearch}>{children}</div>
}

export function FilterItem({ children }) {
  return <div className={styles.filterItem}>{children}</div>
}
