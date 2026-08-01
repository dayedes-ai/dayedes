import { forwardRef, useId } from 'react'
import styles from './form.module.css'

const Input = forwardRef(function Input(
  { label, hint, error, required, className = '', id, wrapClassName = '', ...props },
  ref,
) {
  const autoId = useId()
  const inputId = id || autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className={`${styles.field} ${wrapClassName}`}>
      {label ? (
        <label className={styles.label} htmlFor={inputId}>
          {label}
          {required ? <span className={styles.required}>*</span> : null}
        </label>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        className={`${styles.control} ${error ? styles.invalid : ''} ${className}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        {...props}
      />
      {hint && !error ? (
        <span className={styles.hint} id={`${inputId}-hint`}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className={styles.error} id={`${inputId}-error`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
})

export default Input
