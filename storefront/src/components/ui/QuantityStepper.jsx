import cn from '@/lib/cn';
import Icon from './Icon';
import styles from './ui.module.css';

export default function QuantityStepper({
  value = 1,
  min = 1,
  max = 99,
  onChange,
  disabled = false,
  size = 'md',
  label = 'Quantity',
  className,
}) {
  const safeMax = Math.max(min, max);

  function commit(next) {
    const clamped = Math.min(safeMax, Math.max(min, next));
    if (clamped !== value) onChange?.(clamped);
  }

  return (
    <div className={cn(styles.qty, size === 'sm' && styles.qtySm, className)}>
      <button
        type="button"
        className={styles.qtyBtn}
        onClick={() => commit(value - 1)}
        disabled={disabled || value <= min}
        aria-label={`Decrease ${label.toLowerCase()}`}
      >
        <Icon name="minus" size={14} />
      </button>
      <input
        className={styles.qtyValue}
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={safeMax}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) commit(next);
        }}
      />
      <button
        type="button"
        className={styles.qtyBtn}
        onClick={() => commit(value + 1)}
        disabled={disabled || value >= safeMax}
        aria-label={`Increase ${label.toLowerCase()}`}
      >
        <Icon name="plus" size={14} />
      </button>
    </div>
  );
}
