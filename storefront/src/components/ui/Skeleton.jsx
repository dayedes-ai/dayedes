import cn from '@/lib/cn';
import styles from './ui.module.css';

export default function Skeleton({ width = '100%', height = 16, radius, className, style, ...rest }) {
  return (
    <span
      className={cn(styles.skeleton, className)}
      style={{
        width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: radius,
        ...style,
      }}
      aria-hidden="true"
      {...rest}
    />
  );
}
