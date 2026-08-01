import { forwardRef, useEffect, useRef } from 'react'
import { CheckIcon } from '@/icons'
import styles from './form.module.css'

const Checkbox = forwardRef(function Checkbox(
  { label, indeterminate = false, className = '', ...props },
  ref,
) {
  const innerRef = useRef(null)

  useEffect(() => {
    if (innerRef.current) innerRef.current.indeterminate = indeterminate
  }, [indeterminate])

  return (
    <label className={`${styles.checkbox} ${className}`}>
      <input
        type="checkbox"
        ref={(node) => {
          innerRef.current = node
          if (typeof ref === 'function') ref(node)
          else if (ref) ref.current = node
        }}
        {...props}
      />
      <span className={styles.box} aria-hidden="true">
        {indeterminate ? <span className={styles.dash} /> : <CheckIcon size={12} strokeWidth={2.4} />}
      </span>
      {label ? <span>{label}</span> : null}
    </label>
  )
})

export default Checkbox
