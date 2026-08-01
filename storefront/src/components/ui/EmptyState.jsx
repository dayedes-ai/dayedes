import cn from '@/lib/cn';
import Icon from './Icon';
import styles from './ui.module.css';

export default function EmptyState({ icon = 'package', title, description, actions, className }) {
  return (
    <div className={cn(styles.empty, className)}>
      {icon ? <Icon name={icon} size={32} className={styles.emptyIcon} /> : null}
      <h2 className={styles.emptyTitle}>{title}</h2>
      {description ? <p className={styles.emptyBody}>{description}</p> : null}
      {actions ? <div className={styles.emptyActions}>{actions}</div> : null}
    </div>
  );
}
