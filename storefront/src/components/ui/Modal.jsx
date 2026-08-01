import { useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import cn from '@/lib/cn';
import Icon from './Icon';
import useFocusTrap from './useFocusTrap';
import styles from './ui.module.css';

const SIZES = { sm: styles.modalSm, md: '', lg: styles.modalLg };

export default function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  children,
  className,
}) {
  const titleId = useId();
  const handleEscape = useCallback(() => onClose?.(), [onClose]);
  const trapRef = useFocusTrap({ active: open, onEscape: handleEscape });

  if (!open) return null;

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        ref={trapRef}
        className={cn(styles.modal, SIZES[size], className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle} id={titleId}>
              {title}
            </h2>
            {description ? (
              <p className="dyd-small dyd-muted" style={{ marginTop: 'var(--space-2)' }}>
                {description}
              </p>
            ) : null}
          </div>
          <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className={styles.modalBody}>{children}</div>
        {footer ? <div className={styles.modalFooter}>{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
