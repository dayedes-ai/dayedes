import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { CloseIcon } from '@/icons'
import styles from './overlay.module.css'

const SIZES = { sm: styles.sm, md: '', lg: styles.lg, xl: styles.xl }

/** Accessible dialog: focus trap, Escape to close, backdrop click to close. */
export default function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  children,
  closeOnBackdrop = true,
  labelledBy,
}) {
  const panelRef = useRef(null)
  const lastFocused = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    lastFocused.current = document.activeElement
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose?.()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusables = panelRef.current.querySelectorAll(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      )
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    const raf = requestAnimationFrame(() => {
      const target = panelRef.current?.querySelector(
        '[data-autofocus], button:not([disabled]), input, textarea, select',
      )
      target?.focus()
    })

    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      cancelAnimationFrame(raf)
      document.body.style.overflow = overflow
      if (lastFocused.current instanceof HTMLElement) lastFocused.current.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.()
      }}
    >
      <div
        ref={panelRef}
        className={`${styles.modal} ${SIZES[size] || ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || (title ? 'dyd-modal-title' : undefined)}
      >
        {title ? (
          <header className={styles.header}>
            <div>
              <h2 className={styles.title} id="dyd-modal-title">
                {title}
              </h2>
              {description ? <p className={styles.description}>{description}</p> : null}
            </div>
            <button type="button" className={styles.close} onClick={onClose} aria-label="Close dialog">
              <CloseIcon size={16} />
            </button>
          </header>
        ) : null}
        <div className={styles.body}>{children}</div>
        {footer ? <footer className={styles.footer}>{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  )
}
