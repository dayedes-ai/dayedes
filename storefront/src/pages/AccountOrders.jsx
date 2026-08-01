import { useState } from 'react';
import AccountShell from '@/components/account/AccountShell';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Pagination from '@/components/ui/Pagination';
import Skeleton from '@/components/ui/Skeleton';
import { useOrders } from '@/lib/queries';
import { formatINR } from '@/lib/money';
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from '@/lib/constants';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function AccountOrders() {
  useSeo({ title: 'Your orders', noIndex: true });
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useOrders({ page, limit: 10 });

  const orders = data?.items ?? [];
  const meta = data?.meta ?? null;

  return (
    <AccountShell
      title="Order history"
      lead="Every order you have placed with the atelier, with live status."
      breadcrumb="Orders"
    >
      {isLoading ? (
        [0, 1, 2].map((row) => (
          <div className={styles.orderRow} key={row}>
            <Skeleton height={70} />
          </div>
        ))
      ) : isError ? (
        <ErrorState title="We could not load your orders" error={error} onRetry={refetch} />
      ) : !orders.length ? (
        <EmptyState
          icon="package"
          title="No orders yet"
          description="Once you place an order it will appear here with tracking, invoices and returns."
          actions={<Button to="/shop">Browse the collection</Button>}
        />
      ) : (
        <>
          {orders.map((order) => (
            <article className={styles.orderRow} key={order.id}>
              <div>
                <p className={styles.orderNumber}>{order.orderNumber}</p>
                <div className={styles.orderMeta}>
                  <span>
                    {new Date(order.placedAt || order.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                  <span>
                    {order.items?.length ?? 0} {order.items?.length === 1 ? 'piece' : 'pieces'}
                  </span>
                  <strong>{formatINR(order.total)}</strong>
                  <Badge tone={ORDER_STATUS_TONE[order.status] || 'neutral'}>
                    {ORDER_STATUS_LABELS[order.status] || order.status}
                  </Badge>
                </div>
                {order.items?.length ? (
                  <div className={styles.orderThumbs}>
                    {order.items.slice(0, 4).map((item) => (
                      <span className={styles.orderThumb} key={`${order.id}-${item.variantId}`}>
                        {item.thumbnail ? <img src={item.thumbnail} alt="" loading="lazy" /> : null}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className={styles.orderActions}>
                <Button to={`/account/orders/${order.id}`} variant="secondary" size="sm">
                  View order
                </Button>
              </div>
            </article>
          ))}

          {meta?.pages > 1 ? (
            <div className={styles.loadMore}>
              <Pagination page={meta.page} pages={meta.pages} onChange={setPage} />
            </div>
          ) : null}
        </>
      )}
    </AccountShell>
  );
}
