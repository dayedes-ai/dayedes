import { useId } from 'react';
import cn from '@/lib/cn';
import styles from './ui.module.css';

/**
 * Card-style radio group.
 * options: [{ value, label, description, meta, disabled }]
 */
export default function RadioGroup({
  name,
  legend,
  value,
  onChange,
  options = [],
  error,
  className,
}) {
  const groupId = useId();
  const errorId = error ? `${groupId}-error` : undefined;

  return (
    <fieldset className={cn(styles.field, className)} aria-describedby={errorId}>
      {legend ? <legend className={styles.label}>{legend}</legend> : null}
      <div className={styles.radioGroup} role="radiogroup" aria-label={legend}>
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <label
              key={option.value}
              className={cn(
                styles.radioCard,
                checked && styles.radioCardChecked,
                option.disabled && styles.radioCardDisabled,
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                disabled={option.disabled}
                onChange={() => onChange?.(option.value)}
              />
              <span className={styles.radioDot} aria-hidden="true" />
              <span className={styles.radioBody}>
                <span className={styles.radioLabel}>{option.label}</span>
                {option.description ? (
                  <span className={styles.radioDescription}>{option.description}</span>
                ) : null}
              </span>
              {option.meta ? <span className={styles.radioMeta}>{option.meta}</span> : null}
            </label>
          );
        })}
      </div>
      {error ? (
        <p className={styles.error} id={errorId} role="alert" aria-live="polite">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
