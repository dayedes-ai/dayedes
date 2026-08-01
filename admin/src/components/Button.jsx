import { forwardRef } from 'react'
import styles from './button.module.css'

const VARIANTS = {
  primary: styles.primary,
  secondary: styles.secondary,
  ghost: styles.ghost,
  subtle: styles.subtle,
  danger: styles.danger,
  'danger-ghost': styles.dangerGhost,
}

const Button = forwardRef(function Button(
  {
    variant = 'subtle',
    size = 'md',
    loading = false,
    iconOnly = false,
    block = false,
    disabled,
    className = '',
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  const classes = [
    styles.button,
    VARIANTS[variant] || styles.subtle,
    size === 'sm' ? styles.sm : '',
    size === 'lg' ? styles.lg : '',
    iconOnly ? styles.iconOnly : '',
    block ? styles.block : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} {...props}>
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : null}
      {children}
    </button>
  )
})

export default Button
