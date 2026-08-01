import { forwardRef, useId } from 'react';
import Icon from './Icon';
import styles from './ui.module.css';

const Checkbox = forwardRef(function Checkbox(
  { label, error, className, id: providedId, ...rest },
  ref,
) {
  const generatedId = useId();
  const id = providedId || generatedId;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={className}>
      <label className={styles.checkbox} htmlFor={id}>
        <input
          ref={ref}
          id={id}
          type="checkbox"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={errorId}
          {...rest}
        />
        <span className={styles.checkboxBox} aria-hidden="true">
          <Icon name="check" size={12} strokeWidth={2} className={styles.checkboxMark} />
        </span>
        <span>{label}</span>
      </label>
      {error ? (
        <p className={styles.error} id={errorId} role="alert" aria-live="polite">
          {error}
        </p>
      ) : null}
    </div>
  );
});

export default Checkbox;
