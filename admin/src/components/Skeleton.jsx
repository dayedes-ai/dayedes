import styles from './surface.module.css'

export default function Skeleton({ width = '100%', height = 14, radius, className = '', style }) {
  return (
    <span
      className={`${styles.skeleton} ${className}`}
      style={{ display: 'block', width, height, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  )
}
