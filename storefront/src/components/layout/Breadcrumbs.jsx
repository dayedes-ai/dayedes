import { Link } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import styles from './layout.module.css';

/** items: [{ label, href }] — the last item is rendered as the current page. */
export default function Breadcrumbs({ items = [], className }) {
  if (!items.length) return null;

  return (
    <nav className={`${styles.breadcrumbs} ${className || ''}`} aria-label="Breadcrumb">
      <ol className={styles.crumbList}>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className={styles.crumbItem}>
              {isLast || !item.href ? (
                <span className={styles.crumbCurrent} aria-current={isLast ? 'page' : undefined}>
                  {item.label}
                </span>
              ) : (
                <>
                  <Link to={item.href} className={styles.crumbLink}>
                    {item.label}
                  </Link>
                  <Icon name="chevronRight" size={12} className={styles.crumbSep} />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
