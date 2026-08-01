import { AlertIcon, RefreshIcon } from '@/icons'
import Button from './Button'
import styles from './surface.module.css'

export default function ErrorState({ error, onRetry, title = 'Could not load this data' }) {
  return (
    <div className={styles.errorState} role="alert">
      <AlertIcon size={24} />
      <div className={styles.emptyTitle}>{title}</div>
      <p className={styles.errorMessage}>{error?.message || 'Unexpected error.'}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshIcon size={14} />
          Retry
        </Button>
      ) : null}
    </div>
  )
}
