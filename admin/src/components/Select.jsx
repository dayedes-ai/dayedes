import { forwardRef, useId } from 'react'
import { ChevronDownIcon } from '@/icons'
import styles from './form.module.css'

/** `options` accepts strings or `{ value, label }` objects. */
const Select = forwardRef(function Select(
  { label, hint, error, options = [], placeholder, required, id, children, ...props },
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
      <span className={styles.selectWrap}>
        <select
          ref={ref}
          id={fieldId}
          className={`${styles.control} ${styles.select} ${error ? styles.invalid : ''}`}
          aria-invalid={error ? 'true' : undefined}
          {...props}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((option) => {
            const value = typeof option === 'string' ? option : option.value
            const text = typeof option === 'string' ? option : option.label
            return (
              <option key={value} value={value}>
                {text}
              </option>
            )
          })}
          {children}
        </select>
        <ChevronDownIcon size={14} className={styles.selectIcon} />
      </span>
      {hint && !error ? <span className={styles.hint}>{hint}</span> : null}
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
})

export default Select
