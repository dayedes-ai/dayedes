import { useEffect, useRef, useState } from 'react';
import cn from '@/lib/cn';
import styles from './ui.module.css';

/** Fade + 8px rise as the element scrolls into view (BRAND.md § Motion). */
export default function ScrollReveal({
  as: Component = 'div',
  delay = 0,
  threshold = 0.15,
  className,
  children,
  ...rest
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold, rootMargin: '0px 0px -40px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return (
    <Component
      ref={ref}
      className={cn(styles.reveal, visible && styles.revealIn, className)}
      style={{ transitionDelay: delay ? `${delay}ms` : undefined }}
      {...rest}
    >
      {children}
    </Component>
  );
}
