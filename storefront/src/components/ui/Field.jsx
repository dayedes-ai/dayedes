import { useId } from 'react';
import cn from '@/lib/cn';
import styles from './ui.module.css';

/** Shared label / hint / error scaffolding for every form control. */
export default function Field({
  id: providedId,
  label,
  hint,
  error,
  required,
  className,
  children,
  labelFor = true,
}) {
  const generatedId = useId();
  const id = providedId || generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={cn(styles.field, className)}>
      {label ? (
        labelFor ? (
          <label className={styles.label} htmlFor={id}>
            {label}
            {required ? <span className={styles.required} aria-hidden="true">*</span> : null}
          </label>
        ) : (
          <span className={styles.label}>
            {label}
            {required ? <span className={styles.required} aria-hidden="true">*</span> : null}
          </span>
        )
      ) : null}
      {children({ id, hintId, errorId, describedBy: cn(hintId, errorId) || undefined })}
      {hint && !error ? (
        <p className={styles.hint} id={hintId}>
          {hint}
        </p>
      ) : null}
      <p className={styles.error} id={errorId} role="alert" aria-live="polite">
        {error || ''}
      </p>
    </div>
  );
}
