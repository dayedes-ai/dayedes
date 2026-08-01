import styles from './surface.module.css'

export default function Toolbar({ selectedCount = 0, children, className = '' }) {
  const active = selectedCount > 0
  return (
    <div className={`${styles.toolbar} ${active ? styles.toolbarSelected : ''} ${className}`}>
      {active ? (
        <span className={styles.toolbarCount} aria-live="polite">
          {selectedCount} selected
        </span>
      ) : null}
      {children}
    </div>
  )
}

export function ToolbarSpacer() {
  return <span className={styles.toolbarSpacer} />
}
