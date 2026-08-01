import cn from '@/lib/cn';
import Icon from './Icon';
import styles from './ui.module.css';

export default function Pill({
  children,
  active = false,
  onClick,
  onRemove,
  removeLabel,
  className,
  ...rest
}) {
  const isInteractive = Boolean(onClick);
  const Component = isInteractive ? 'button' : 'span';

  return (
    <Component
      className={cn(styles.pill, active && styles.pillActive, !isInteractive && styles.pillStatic, className)}
      onClick={onClick}
      type={isInteractive ? 'button' : undefined}
      aria-pressed={isInteractive ? active : undefined}
      {...rest}
    >
      {children}
      {onRemove ? (
        <button
          type="button"
          className={styles.pillRemove}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          aria-label={removeLabel || 'Remove filter'}
        >
          <Icon name="close" size={13} />
        </button>
      ) : null}
    </Component>
  );
}
