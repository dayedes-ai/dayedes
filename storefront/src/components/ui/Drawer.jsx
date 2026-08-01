import { useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import cn from '@/lib/cn';
import Icon from './Icon';
import useFocusTrap from './useFocusTrap';
import styles from './ui.module.css';

const SIDES = {
  right: styles.drawerRight,
  left: styles.drawerLeft,
  bottom: styles.drawerBottom,
};

export default function Drawer({
  open,
  onClose,
  title,
  side = 'right',
  footer,
  children,
  className,
  bodyClassName,
  labelledBy,
}) {
  const titleId = useId();
  const handleEscape = useCallback(() => onClose?.(), [onClose]);
  const trapRef = useFocusTrap({ active: open, onEscape: handleEscape });

  if (!open) return null;

  return createPortal(
    <>
      <div className={styles.drawerOverlay} onMouseDown={onClose} aria-hidden="true" />
      <aside
        ref={trapRef}
        className={cn(styles.drawer, SIDES[side] ?? SIDES.right, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || titleId}
      >
        <header className={styles.drawerHeader}>
          <h2 className={styles.drawerTitle} id={titleId}>
            {title}
          </h2>
          <button type="button" className={styles.closeButton} onClick={onClose} aria-label={`Close ${title || 'panel'}`}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className={cn(styles.drawerBody, bodyClassName)}>{children}</div>
        {footer ? <div className={styles.drawerFooter}>{footer}</div> : null}
      </aside>
    </>,
    document.body,
  );
}
