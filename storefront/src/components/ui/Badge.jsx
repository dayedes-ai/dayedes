import cn from '@/lib/cn';
import styles from './ui.module.css';

const TONES = {
  neutral: styles.toneNeutral,
  accent: styles.toneAccent,
  success: styles.toneSuccess,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
  inverse: styles.toneInverse,
  outline: styles.toneOutline,
};

export default function Badge({ tone = 'neutral', children, className, ...rest }) {
  return (
    <span className={cn(styles.badge, TONES[tone] ?? TONES.neutral, className)} {...rest}>
      {children}
    </span>
  );
}
