import { forwardRef } from 'react';
import cn from '@/lib/cn';
import Field from './Field';
import styles from './ui.module.css';

const Textarea = forwardRef(function Textarea(
  { label, hint, error, required, className, fieldClassName, id, maxLength, value, ...rest },
  ref,
) {
  return (
    <Field
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={fieldClassName}
    >
      {({ id: fieldId, describedBy }) => (
        <>
          <textarea
            ref={ref}
            id={fieldId}
            className={cn(styles.textarea, error && styles.invalid, className)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            required={required}
            maxLength={maxLength}
            value={value}
            {...rest}
          />
          {maxLength && value !== undefined ? (
            <span className={styles.counter}>
              {String(value).length} / {maxLength}
            </span>
          ) : null}
        </>
      )}
    </Field>
  );
});

export default Textarea;
