import { useId, useState } from 'react';
import cn from '@/lib/cn';
import styles from './ui.module.css';

/** items: [{ id, label, content }] */
export default function Tabs({ items = [], defaultId, className, onChange }) {
  const baseId = useId();
  const [active, setActive] = useState(defaultId ?? items[0]?.id);
  const current = items.find((item) => item.id === active) ?? items[0];

  function select(id) {
    setActive(id);
    onChange?.(id);
  }

  function onKeyDown(event) {
    const index = items.findIndex((item) => item.id === active);
    if (event.key === 'ArrowRight') select(items[(index + 1) % items.length].id);
    if (event.key === 'ArrowLeft') select(items[(index - 1 + items.length) % items.length].id);
  }

  return (
    <div className={className}>
      <div className={styles.tabList} role="tablist" onKeyDown={onKeyDown}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${baseId}-${item.id}-tab`}
            aria-selected={item.id === current?.id}
            aria-controls={`${baseId}-${item.id}-panel`}
            tabIndex={item.id === current?.id ? 0 : -1}
            className={cn(styles.tab, item.id === current?.id && styles.tabActive)}
            onClick={() => select(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {current ? (
        <div
          className={styles.tabPanel}
          role="tabpanel"
          id={`${baseId}-${current.id}-panel`}
          aria-labelledby={`${baseId}-${current.id}-tab`}
        >
          {current.content}
        </div>
      ) : null}
    </div>
  );
}
