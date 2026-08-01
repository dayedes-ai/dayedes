import cn from '@/lib/cn';
import styles from './ui.module.css';

export default function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = 'start',
  as: Component = 'h2',
  className,
}) {
  return (
    <div className={cn(styles.sectionHeading, align === 'center' && styles.shCenter, className)}>
      <div className={styles.shText}>
        {eyebrow ? <p className={cn('dyd-eyebrow', styles.shEyebrow)}>{eyebrow}</p> : null}
        {title ? <Component className={styles.shTitle}>{title}</Component> : null}
        {description ? <p className={styles.shBody}>{description}</p> : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}
