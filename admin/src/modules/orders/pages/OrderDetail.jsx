import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Card,
  DataTable,
  ErrorState,
  Modal,
  MoneyInput,
  PageHeader,
  Select,
  Skeleton,
  StatusPill,
  Textarea,
} from '@/components'
import { CARRIERS, FULFILLMENT_STATUSES, ORDER_STATUS_FLOW } from '@/lib/constants'
import { PrintIcon } from '@/icons'
import { assetUrl } from '@/lib/api'
import { formatDateTime, formatINR, formatNumber } from '@/lib/format'
import {
  useAddOrderNote,
  useOrder,
  useRefundOrder,
  useUpdateFulfillment,
  useUpdateOrderStatus,
} from '../api'
import StatusTimeline from '../components/StatusTimeline'
import styles from '../orders.module.css'

function Address({ address, title }) {
  if (!address) return null
  return (
    <div>
      <div className={styles.timelineMeta}>{title}</div>
      <address className={styles.address}>
        {address.firstName} {address.lastName}
        <br />
        {address.line1}
        {address.line2 ? (
          <>
            <br />
            {address.line2}
          </>
        ) : null}
        <br />
        {address.city}, {address.state} {address.postalCode}
        <br />
        {address.country}
        {address.phone ? (
          <>
            <br />
            {address.phone}
          </>
        ) : null}
      </address>
    </div>
  )
}

export default function OrderDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('orders.write')

  const { data: order, isPending, error, refetch } = useOrder(id)
  const updateStatus = useUpdateOrderStatus(id)
  const updateFulfillment = useUpdateFulfillment(id)
  const refund = useRefundOrder(id)
  const addNote = useAddOrderNote(id)

  const [statusDialog, setStatusDialog] = useState(false)
  const [nextStatus, setNextStatus] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [trackingDialog, setTrackingDialog] = useState(false)
  const [tracking, setTracking] = useState({
    fulfillmentStatus: 'fulfilled',
    trackingNumber: '',
    carrier: '',
    trackingUrl: '',
  })
  const [refundDialog, setRefundDialog] = useState(false)
  const [refundAmount, setRefundAmount] = useState(null)
  const [refundReason, setRefundReason] = useState('')
  const [noteDialog, setNoteDialog] = useState(false)
  const [note, setNote] = useState('')

  if (isPending) {
    return (
      <>
        <Skeleton width={240} height={30} />
        <div style={{ height: 'var(--space-4)' }} />
        <Skeleton height={420} />
      </>
    )
  }
  if (error) return <ErrorState error={error} onRetry={refetch} />
  if (!order) return null

  const nextStatuses = ORDER_STATUS_FLOW[order.status] || []

  const itemColumns = [
    {
      key: 'title',
      header: 'Item',
      render: (item) => (
        <span className={styles.itemRow}>
          {item.thumbnail ? (
            <img src={assetUrl(item.thumbnail)} alt="" className={styles.itemThumb} />
          ) : (
            <span className={styles.itemThumb} />
          )}
          <span>
            <div>{item.title}</div>
            <div className={styles.timelineMeta}>
              {item.variantTitle} · {item.sku}
            </div>
          </span>
        </span>
      ),
    },
    {
      key: 'unitPrice',
      header: 'Unit',
      align: 'numeric',
      width: 110,
      render: (item) => formatINR(item.unitPrice),
    },
    {
      key: 'quantity',
      header: 'Qty',
      align: 'numeric',
      width: 70,
      render: (item) => formatNumber(item.quantity),
    },
    {
      key: 'lineTotal',
      header: 'Total',
      align: 'numeric',
      width: 120,
      render: (item) => formatINR(item.lineTotal),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title={order.orderNumber}
        description={`Placed ${formatDateTime(order.placedAt || order.createdAt)} · ${order.email}`}
        actions={
          <>
            <Button onClick={() => navigate(`/orders/${id}/invoice`)}>
              <PrintIcon size={14} />
              Invoice
            </Button>
            {canWrite && nextStatuses.length ? (
              <Button
                variant="primary"
                onClick={() => {
                  setNextStatus(nextStatuses[0])
                  setStatusDialog(true)
                }}
              >
                Advance status
              </Button>
            ) : null}
          </>
        }
      >
        <div className={styles.pills} style={{ marginTop: 'var(--space-3)' }}>
          <StatusPill status={order.status} />
          <StatusPill status={order.paymentStatus} />
          <StatusPill status={order.fulfillmentStatus} />
        </div>
      </PageHeader>

      <div className={styles.layout}>
        <div className={styles.stack}>
          <Card title="Items" flush>
            <DataTable columns={itemColumns} rows={order.items || []} getRowId={(item, index) => item.variantId || index} caption="Order items" />
          </Card>

          <Card title="Totals">
            <div className={styles.totals}>
              <div className={styles.totalRow}>
                <span>Subtotal</span>
                <span>{formatINR(order.subtotal)}</span>
              </div>
              <div className={styles.totalRow}>
                <span>Discount</span>
                <span>-{formatINR(order.discountTotal)}</span>
              </div>
              <div className={styles.totalRow}>
                <span>Shipping{order.shippingMethod?.name ? ` (${order.shippingMethod.name})` : ''}</span>
                <span>{formatINR(order.shippingTotal)}</span>
              </div>
              <div className={styles.totalRow}>
                <span>Tax</span>
                <span>{formatINR(order.taxTotal)}</span>
              </div>
              <div className={`${styles.totalRow} ${styles.grandTotal}`}>
                <span>Total</span>
                <span>{formatINR(order.total)}</span>
              </div>
            </div>
          </Card>

          <Card
            title="Timeline"
            actions={
              canWrite ? (
                <Button size="sm" onClick={() => setNoteDialog(true)}>
                  Add internal note
                </Button>
              ) : null
            }
          >
            <StatusTimeline timeline={order.timeline} />
          </Card>
        </div>

        <div className={styles.stack}>
          <Card title="Customer">
            <dl className={styles.defList}>
              <dt>Email</dt>
              <dd>{order.email}</dd>
              <dt>Customer</dt>
              <dd>
                {order.userId ? <Link to={`/customers/${order.userId}`}>View profile</Link> : 'Guest'}
              </dd>
            </dl>
          </Card>

          <Card title="Addresses">
            <div className={styles.stack}>
              <Address address={order.shippingAddress} title="Shipping" />
              <Address address={order.billingAddress} title="Billing" />
            </div>
          </Card>

          <Card title="Payment">
            <dl className={styles.defList}>
              <dt>Method</dt>
              <dd>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay'}</dd>
              <dt>Status</dt>
              <dd>
                <StatusPill status={order.paymentStatus} />
              </dd>
              {order.payment?.paymentId ? (
                <>
                  <dt>Payment ID</dt>
                  <dd>{order.payment.paymentId}</dd>
                </>
              ) : null}
            </dl>
            {canWrite ? (
              <div style={{ marginTop: 'var(--space-4)' }}>
                <Button
                  variant="danger-ghost"
                  block
                  onClick={() => {
                    setRefundAmount(order.total)
                    setRefundDialog(true)
                  }}
                >
                  Refund…
                </Button>
              </div>
            ) : null}
          </Card>

          <Card title="Fulfilment">
            <dl className={styles.defList}>
              <dt>Status</dt>
              <dd>
                <StatusPill status={order.fulfillmentStatus} />
              </dd>
              <dt>Carrier</dt>
              <dd>{order.carrier || '—'}</dd>
              <dt>Tracking</dt>
              <dd>
                {order.trackingUrl ? (
                  <a href={order.trackingUrl} target="_blank" rel="noreferrer">
                    {order.trackingNumber || 'Track'}
                  </a>
                ) : (
                  order.trackingNumber || '—'
                )}
              </dd>
            </dl>
            {canWrite ? (
              <div style={{ marginTop: 'var(--space-4)' }}>
                <Button
                  block
                  onClick={() => {
                    setTracking({
                      fulfillmentStatus: order.fulfillmentStatus || 'fulfilled',
                      trackingNumber: order.trackingNumber || '',
                      carrier: order.carrier || '',
                      trackingUrl: order.trackingUrl || '',
                    })
                    setTrackingDialog(true)
                  }}
                >
                  Add / update tracking
                </Button>
              </div>
            ) : null}
          </Card>
        </div>
      </div>

      <Modal
        open={statusDialog}
        onClose={() => setStatusDialog(false)}
        title="Advance order status"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setStatusDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={updateStatus.isPending}
              onClick={async () => {
                await updateStatus.mutateAsync({ status: nextStatus, note: statusNote || undefined })
                setStatusDialog(false)
                setStatusNote('')
              }}
            >
              Update status
            </Button>
          </>
        }
      >
        <Select
          label="New status"
          options={nextStatuses}
          value={nextStatus}
          onChange={(event) => setNextStatus(event.target.value)}
        />
        <div style={{ height: 'var(--space-4)' }} />
        <Textarea
          label="Note (optional)"
          rows={3}
          value={statusNote}
          onChange={(event) => setStatusNote(event.target.value)}
        />
      </Modal>

      <Modal
        open={trackingDialog}
        onClose={() => setTrackingDialog(false)}
        title="Fulfilment & tracking"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTrackingDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={updateFulfillment.isPending}
              onClick={async () => {
                await updateFulfillment.mutateAsync(tracking)
                setTrackingDialog(false)
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <Select
          label="Fulfilment status"
          options={FULFILLMENT_STATUSES}
          value={tracking.fulfillmentStatus}
          onChange={(event) => setTracking({ ...tracking, fulfillmentStatus: event.target.value })}
        />
        <div style={{ height: 'var(--space-3)' }} />
        <Select
          label="Carrier"
          placeholder="Select carrier"
          options={CARRIERS}
          value={tracking.carrier}
          onChange={(event) => setTracking({ ...tracking, carrier: event.target.value })}
        />
        <div style={{ height: 'var(--space-3)' }} />
        <Textarea
          label="Tracking number"
          rows={1}
          value={tracking.trackingNumber}
          onChange={(event) => setTracking({ ...tracking, trackingNumber: event.target.value })}
        />
        <div style={{ height: 'var(--space-3)' }} />
        <Textarea
          label="Tracking URL"
          rows={2}
          value={tracking.trackingUrl}
          onChange={(event) => setTracking({ ...tracking, trackingUrl: event.target.value })}
        />
      </Modal>

      <Modal
        open={refundDialog}
        onClose={() => setRefundDialog(false)}
        title="Refund order"
        description="Records a refund against this order and updates its payment status."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRefundDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={refund.isPending}
              disabled={!refundAmount || !refundReason.trim()}
              onClick={async () => {
                await refund.mutateAsync({ amount: refundAmount, reason: refundReason.trim() })
                setRefundDialog(false)
                setRefundReason('')
              }}
            >
              Refund {formatINR(refundAmount || 0)}
            </Button>
          </>
        }
      >
        <MoneyInput
          label="Amount"
          required
          hint={`Order total ${formatINR(order.total)}`}
          value={refundAmount}
          onChange={setRefundAmount}
        />
        <div style={{ height: 'var(--space-3)' }} />
        <Textarea
          label="Reason"
          required
          rows={3}
          value={refundReason}
          onChange={(event) => setRefundReason(event.target.value)}
        />
      </Modal>

      <Modal
        open={noteDialog}
        onClose={() => setNoteDialog(false)}
        title="Add internal note"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setNoteDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={addNote.isPending}
              disabled={!note.trim()}
              onClick={async () => {
                await addNote.mutateAsync(note.trim())
                setNote('')
                setNoteDialog(false)
              }}
            >
              Add note
            </Button>
          </>
        }
      >
        <Textarea
          label="Note"
          rows={4}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          data-autofocus
        />
      </Modal>
    </>
  )
}
