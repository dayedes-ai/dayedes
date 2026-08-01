import { forwardRef } from 'react';
import cn from '@/lib/cn';
import Field from './Field';
import Icon from './Icon';
import styles from './ui.module.css';

const Select = forwardRef(function Select(
  { label, hint, error, required, className, fieldClassName, id, options = [], placeholder, children, ...rest },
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
        <span className={styles.selectWrap}>
          <select
            ref={ref}
            id={fieldId}
            className={cn(styles.select, error && styles.invalid, className)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            required={required}
            {...rest}
          >
            {placeholder ? (
              <option value="">{placeholder}</option>
            ) : null}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
            {children}
          </select>
          <Icon name="chevronDown" size={16} className={styles.selectIcon} />
        </span>
      )}
    </Field>
  );
});

export default Select;
