import Button from './Button';
import EmptyState from './EmptyState';

/** Consistent "something went wrong + retry" block for every data view. */
export default function ErrorState({
  title = 'We could not load this',
  description,
  error,
  onRetry,
  className,
}) {
  const message =
    description ||
    error?.message ||
    'Something interrupted the request. Please try again in a moment.';

  return (
    <EmptyState
      icon="alert"
      title={title}
      description={message}
      className={className}
      actions={
        onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        ) : null
      }
    />
  );
}
