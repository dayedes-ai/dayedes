import styles from './surface.module.css'

const TONES = {
  neutral: styles.neutral,
  success: styles.success,
  warning: styles.warning,
  danger: styles.danger,
  info: styles.info,
  accent: styles.accent,
}

export default function Badge({ tone = 'neutral', children, className = '', ...props }) {
  return (
    <span className={`${styles.badge} ${TONES[tone] || TONES.neutral} ${className}`} {...props}>
      {children}
    </span>
  )
}
