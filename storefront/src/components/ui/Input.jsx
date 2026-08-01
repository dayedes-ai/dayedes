import { forwardRef } from 'react';
import cn from '@/lib/cn';
import Field from './Field';
import styles from './ui.module.css';

const Input = forwardRef(function Input(
  { label, hint, error, required, className, fieldClassName, id, ...rest },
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
        <input
          ref={ref}
          id={fieldId}
          className={cn(styles.input, error && styles.invalid, className)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          required={required}
          {...rest}
        />
      )}
    </Field>
  );
});

export default Input;
