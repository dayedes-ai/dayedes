import styles from './surface.module.css'

export default function EmptyState({ icon, title = 'Nothing here yet', description, action }) {
  return (
    <div className={styles.empty}>
      {icon ? <div className={styles.emptyIcon}>{icon}</div> : null}
      <div className={styles.emptyTitle}>{title}</div>
      {description ? <p className={styles.emptyBody}>{description}</p> : null}
      {action}
    </div>
  )
}
