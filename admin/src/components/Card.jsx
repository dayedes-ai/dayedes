import styles from './surface.module.css'

export default function Card({
  title,
  subtitle,
  actions,
  footer,
  flush = false,
  className = '',
  bodyClassName = '',
  children,
  as: Tag = 'section',
  ...props
}) {
  return (
    <Tag className={`${styles.card} ${className}`} {...props}>
      {title || actions ? (
        <header className={styles.cardHeader}>
          <div>
            <div className={styles.cardTitle}>{title}</div>
            {subtitle ? <div className={styles.cardSubtitle}>{subtitle}</div> : null}
          </div>
          {actions ? <div className={styles.pageActions}>{actions}</div> : null}
        </header>
      ) : null}
      <div className={`${styles.cardBody} ${flush ? styles.cardFlush : ''} ${bodyClassName}`}>{children}</div>
      {footer ? <footer className={styles.cardFooter}>{footer}</footer> : null}
    </Tag>
  )
}
