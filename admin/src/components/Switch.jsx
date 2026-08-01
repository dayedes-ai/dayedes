import { forwardRef, useId } from 'react'
import styles from './form.module.css'

const Switch = forwardRef(function Switch(
  { label, hint, checked, onChange, disabled, id, ...props },
  ref,
) {
  const autoId = useId()
  const fieldId = id || autoId
  return (
    <div className={styles.field}>
      <label className={styles.switch} htmlFor={fieldId}>
        <input
          ref={ref}
          id={fieldId}
          type="checkbox"
          role="switch"
          checked={!!checked}
          onChange={onChange}
          disabled={disabled}
          {...props}
        />
        <span className={styles.track} aria-hidden="true">
          <span className={styles.thumb} />
        </span>
        {label ? <span>{label}</span> : null}
      </label>
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </div>
  )
})

export default Switch
