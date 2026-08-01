import cn from '@/lib/cn';
import styles from './ui.module.css';

export default function Spinner({ size = 'md', center = false, label = 'Loading', className }) {
  const spinner = (
    <span
      className={cn(styles.spinner, size === 'sm' && styles.spinnerSm, size === 'lg' && styles.spinnerLg, className)}
      role="status"
      aria-label={label}
    />
  );
  if (!center) return spinner;
  return <div className={styles.spinnerCenter}>{spinner}</div>;
}
