import { useEffect, useRef } from 'react';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Traps Tab focus inside `ref`, restores focus on unmount and wires Escape.
 * Used by Modal, Drawer and the search overlay.
 */
export default function useFocusTrap({ active, onEscape }) {
  const ref = useRef(null);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    if (!active) return undefined;
    returnFocusRef.current = document.activeElement;

    const node = ref.current;
    const focusFirst = () => {
      if (!node) return;
      const target = node.querySelector('[data-autofocus]') || node.querySelector(FOCUSABLE) || node;
      target.focus?.({ preventScroll: true });
    };
    const timer = window.setTimeout(focusFirst, 30);

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onEscape?.();
        return;
      }
      if (event.key !== 'Tab' || !node) return;
      const items = Array.from(node.querySelectorAll(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (!items.length) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown, true);
      const toFocus = returnFocusRef.current;
      if (toFocus && typeof toFocus.focus === 'function') {
        toFocus.focus({ preventScroll: true });
      }
    };
  }, [active, onEscape]);

  return ref;
}
