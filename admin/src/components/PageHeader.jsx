import styles from './surface.module.css'

export default function PageHeader({ eyebrow, title, description, actions, children }) {
  return (
    <header className={styles.pageHeader}>
      <div className={styles.pageTitleGroup}>
        {eyebrow ? <div className={styles.pageEyebrow}>{eyebrow}</div> : null}
        <h1 className={styles.pageTitle}>{title}</h1>
        {description ? <p className={styles.pageDescription}>{description}</p> : null}
        {children}
      </div>
      {actions ? <div className={styles.pageActions}>{actions}</div> : null}
    </header>
  )
}
