import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import cn from '@/lib/cn';
import styles from './ui.module.css';

const VARIANTS = {
  primary: styles.primary,
  secondary: styles.secondary,
  ghost: styles.ghost,
  danger: styles.danger,
  inverse: styles.inverse,
  link: styles.link,
};

const SIZES = { sm: styles.sm, md: '', lg: styles.lg };

const Button = forwardRef(function Button(
  {
    as,
    to,
    href,
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    loading = false,
    disabled = false,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  const classes = cn(
    styles.btn,
    VARIANTS[variant] ?? VARIANTS.primary,
    SIZES[size],
    fullWidth && styles.full,
    className,
  );

  const content = (
    <>
      {loading ? <span className={styles.btnSpinner} aria-hidden="true" /> : null}
      {children}
    </>
  );

  if (to) {
    const Component = as || Link;
    return (
      <Component
        ref={ref}
        to={to}
        className={classes}
        aria-disabled={disabled || undefined}
        {...rest}
      >
        {content}
      </Component>
    );
  }

  if (href) {
    return (
      <a ref={ref} href={href} className={classes} {...rest}>
        {content}
      </a>
    );
  }

  const Component = as || 'button';
  return (
    <Component
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </Component>
  );
});

export default Button;
