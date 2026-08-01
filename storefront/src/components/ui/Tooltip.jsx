import { useId, useState } from 'react';
import cn from '@/lib/cn';
import styles from './ui.module.css';

export default function Tooltip({ label, children, className }) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <span
      className={cn(styles.tooltipWrap, className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span aria-describedby={open ? id : undefined}>{children}</span>
      {open ? (
        <span className={styles.tooltip} role="tooltip" id={id}>
          {label}
        </span>
      ) : null}
    </span>
  );
}
