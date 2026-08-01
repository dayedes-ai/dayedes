import { useId, useState } from 'react';
import cn from '@/lib/cn';
import Icon from './Icon';
import styles from './ui.module.css';

/**
 * items: [{ id, title, content }]
 * `allowMultiple` keeps several panels open at once (used on the FAQ page).
 */
export default function Accordion({
  items = [],
  defaultOpenIds = [],
  allowMultiple = true,
  className,
}) {
  const baseId = useId();
  const [openIds, setOpenIds] = useState(() => new Set(defaultOpenIds));

  function toggle(id) {
    setOpenIds((current) => {
      const next = new Set(allowMultiple ? current : []);
      if (current.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className={cn(styles.accordion, className)}>
      {items.map((item, index) => {
        const id = item.id ?? `${baseId}-${index}`;
        const isOpen = openIds.has(id);
        return (
          <div className={styles.accItem} key={id}>
            <h3>
              <button
                type="button"
                className={styles.accTrigger}
                aria-expanded={isOpen}
                aria-controls={`${id}-panel`}
                id={`${id}-trigger`}
                onClick={() => toggle(id)}
              >
                <span>{item.title}</span>
                <Icon
                  name="chevronDown"
                  size={18}
                  className={cn(styles.accIcon, isOpen && styles.accIconOpen)}
                />
              </button>
            </h3>
            <div
              className={styles.accPanel}
              id={`${id}-panel`}
              role="region"
              aria-labelledby={`${id}-trigger`}
              hidden={!isOpen}
            >
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}
