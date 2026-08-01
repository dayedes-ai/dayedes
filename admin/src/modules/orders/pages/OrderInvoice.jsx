import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, ErrorState, Skeleton } from '@/components'
import { PrintIcon } from '@/icons'
import { formatDate, formatINR, formatNumber } from '@/lib/format'
import { useSettings } from '@/modules/settings/api'
import { useInvoice, useOrder } from '../api'
import styles from '../orders.module.css'

/** Print-friendly invoice. Chrome (sidebar/topbar) is hidden via `dyd-no-print`. */
export default function OrderInvoice() {
  const { id } = useParams()
  const navigate = useNavigate()
  const orderQuery = useOrder(id)
  const invoiceQuery = useInvoice(id)
  const { data: settings } = useSettings()

  const order = invoiceQuery.data?.order || invoiceQuery.data || orderQuery.data

  useEffect(() => {
    document.title = order?.orderNumber ? `Invoice ${order.orderNumber} — Dayedes` : 'Invoice — Dayedes'
    return () => {
      document.title = 'Dayedes — Admin'
    }
  }, [order?.orderNumber])

  if (orderQuery.isPending) return <Skeleton height={480} />
  if (orderQuery.error) return <ErrorState error={orderQuery.error} onRetry={orderQuery.refetch} />
  if (!order) return null

  const address = order.billingAddress || order.shippingAddress

  return (
    <>
      <div className="dyd-no-print" style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
        <Button variant="ghost" onClick={() => navigate(`/orders/${id}`)}>
          Back to order
        </Button>
        <Button variant="primary" onClick={() => window.print()}>
          <PrintIcon size={14} />
          Print invoice
        </Button>
      </div>

      <div className={styles.invoice}>
        <div className={styles.invoiceHead}>
          <div>
            <img src="/logo-dayedes.png" alt="Dayedes" className={styles.invoiceLogo} />
            <div className={styles.timelineMeta} style={{ marginTop: 'var(--space-3)' }}>
              {settings?.legalEntityName || settings?.storeName || 'Dayedes'}
              {(settings?.addressLines || []).map((line) => (
                <div key={line}>{line}</div>
              ))}
              {settings?.gstin ? <div>GSTIN: {settings.gstin}</div> : null}
              {settings?.cin ? <div>CIN: {settings.cin}</div> : null}
            </div>
          </div>
          <div>
            <div className={styles.invoiceTitle}>Invoice</div>
            <div className={styles.invoiceMeta}>
              {order.orderNumber}
              <br />
              {formatDate(order.placedAt || order.createdAt)}
            </div>
          </div>
        </div>

        <div className={styles.invoiceGrid}>
          <div>
            <div className={styles.timelineMeta}>Billed to</div>
            <address className={styles.address}>
              {address?.firstName} {address?.lastName}
              <br />
              {address?.line1}
              {address?.line2 ? (
                <>
                  <br />
                  {address.line2}
                </>
              ) : null}
              <br />
              {address?.city}, {address?.state} {address?.postalCode}
              <br />
              {address?.country}
              <br />
              {order.email}
            </address>
          </div>
          <div>
            <div className={styles.timelineMeta}>Payment</div>
            <div className={styles.address}>
              {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay'}
              <br />
              Status: {order.paymentStatus}
              {order.payment?.paymentId ? (
                <>
                  <br />
                  Ref: {order.payment.paymentId}
                </>
              ) : null}
            </div>
          </div>
        </div>

        <table className={styles.invoiceTable}>
          <thead>
            <tr>
              <th>Description</th>
              <th className={styles.right}>Qty</th>
              <th className={styles.right}>Unit</th>
              <th className={styles.right}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {(order.items || []).map((item, index) => (
              <tr key={item.variantId || index}>
                <td>
                  {item.title}
                  {item.variantTitle ? ` — ${item.variantTitle}` : ''}
                  <br />
                  <span className={styles.timelineMeta}>{item.sku}</span>
                </td>
                <td className={styles.right}>{formatNumber(item.quantity)}</td>
                <td className={styles.right}>{formatINR(item.unitPrice)}</td>
                <td className={styles.right}>{formatINR(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className={styles.totals} style={{ maxWidth: 320, marginLeft: 'auto' }}>
          <div className={styles.totalRow}>
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          <div className={styles.totalRow}>
            <span>Discount</span>
            <span>-{formatINR(order.discountTotal)}</span>
          </div>
          <div className={styles.totalRow}>
            <span>Shipping</span>
            <span>{formatINR(order.shippingTotal)}</span>
          </div>
          <div className={styles.totalRow}>
            <span>Tax ({settings?.taxRatePercent ?? 18}%)</span>
            <span>{formatINR(order.taxTotal)}</span>
          </div>
          <div className={`${styles.totalRow} ${styles.grandTotal}`}>
            <span>Total</span>
            <span>{formatINR(order.total)}</span>
          </div>
        </div>

        <div className={styles.invoiceFooter}>
          {settings?.copyrightText || '© Dayedes. All rights reserved.'}
          {settings?.supportEmail ? ` · ${settings.supportEmail}` : ''}
        </div>
      </div>
    </>
  )
}
