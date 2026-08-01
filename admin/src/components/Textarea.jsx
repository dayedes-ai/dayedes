import { forwardRef, useId } from 'react'
import styles from './form.module.css'

const Textarea = forwardRef(function Textarea(
  { label, hint, error, required, rows = 4, className = '', id, ...props },
  ref,
) {
  const autoId = useId()
  const fieldId = id || autoId
  return (
    <div className={styles.field}>
      {label ? (
        <label className={styles.label} htmlFor={fieldId}>
          {label}
          {required ? <span className={styles.required}>*</span> : null}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        className={`${styles.control} ${styles.textarea} ${error ? styles.invalid : ''} ${className}`}
        aria-invalid={error ? 'true' : undefined}
        {...props}
      />
      {hint && !error ? <span className={styles.hint}>{hint}</span> : null}
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
})

export default Textarea
