import { useEffect, useId, useState } from 'react'
import { paiseToRupees, rupeesToPaise } from '@/lib/format'
import styles from './form.module.css'

/**
 * Displays rupees, emits integer paise. The single place where the
 * rupee <-> paise conversion happens for user input.
 */
export default function MoneyInput({
  label,
  hint,
  error,
  value,
  onChange,
  required,
  disabled,
  placeholder = '0.00',
  id,
  ...props
}) {
  const autoId = useId()
  const fieldId = id || autoId
  const [text, setText] = useState(() =>
    value === null || value === undefined || value === '' ? '' : String(paiseToRupees(value)),
  )

  useEffect(() => {
    const asPaise = text === '' ? null : rupeesToPaise(text)
    if (asPaise !== value) {
      setText(value === null || value === undefined || value === '' ? '' : String(paiseToRupees(value)))
    }
    // Only re-sync when the external value changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  function handleChange(event) {
    const raw = event.target.value.replace(/[^0-9.]/g, '')
    setText(raw)
    onChange?.(raw === '' ? null : rupeesToPaise(raw))
  }

  return (
    <div className={styles.field}>
      {label ? (
        <label className={styles.label} htmlFor={fieldId}>
          {label}
          {required ? <span className={styles.required}>*</span> : null}
        </label>
      ) : null}
      <span className={styles.money}>
        <span className={styles.moneyPrefix} aria-hidden="true">
          ₹
        </span>
        <input
          id={fieldId}
          className={`${styles.control} ${styles.moneyInput} ${error ? styles.invalid : ''}`}
          inputMode="decimal"
          value={text}
          onChange={handleChange}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={error ? 'true' : undefined}
          {...props}
        />
      </span>
      {hint && !error ? <span className={styles.hint}>{hint}</span> : null}
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
}
