import cn from '@/lib/cn';
import styles from './ui.module.css';

export default function Rating({ value = 0, count, size = 14, showCount = true, className }) {
  const rounded = Math.round(value);
  return (
    <span className={cn(styles.rating, className)}>
      <span className={styles.stars} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <svg
            key={star}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={star <= rounded ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.25"
            className={star <= rounded ? undefined : styles.starMuted}
          >
            <path d="M12 4l2.3 5.2 5.7.5-4.3 3.8 1.3 5.5L12 16.1 7 19l1.3-5.5L4 9.7l5.7-.5L12 4Z" />
          </svg>
        ))}
      </span>
      <span className="dyd-visually-hidden">{`Rated ${value} out of 5`}</span>
      {showCount && count ? (
        <span className={styles.ratingCount}>
          {value.toFixed(1)} ({count})
        </span>
      ) : null}
    </span>
  );
}
