import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  StatCard,
  StatusPill,
  Textarea,
} from '@/components'
import { CloseIcon } from '@/icons'
import { formatDate, formatDateTime, formatINR, formatNumber, fullName } from '@/lib/format'
import { useCustomer, useModerateCustomer, useUpdateCustomer } from '../api'
import styles from '../customers.module.css'

export default function CustomerDetail() {
  const { id } = useParams()
  const { hasPermission } = useAuth()
  const canApprove = hasPermission('customers.approve')
  const canWrite = hasPermission('customers.read')

  const { data: customer, isPending, error, refetch } = useCustomer(id)
  const moderate = useModerateCustomer({ status: '' })
  const update = useUpdateCustomer(id)

  const [tags, setTags] = useState([])
  const [tagDraft, setTagDraft] = useState('')
  const [notes, setNotes] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (customer) {
      setTags(customer.tags || [])
      setNotes(customer.internalNotes || '')
    }
  }, [customer])

  if (isPending) return <Skeleton height={420} />
  if (error) return <ErrorState error={error} onRetry={refetch} />
  if (!customer) return null

  const orders = customer.orders || []
  const orderColumns = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (order) => <Link to={`/orders/${order.id}`}>{order.orderNumber}</Link>,
    },
    {
      key: 'placedAt',
      header: 'Placed',
      width: 150,
      render: (order) => formatDate(order.placedAt || order.createdAt),
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      render: (order) => <StatusPill status={order.status} />,
    },
    {
      key: 'total',
      header: 'Total',
      align: 'numeric',
      width: 120,
      render: (order) => formatINR(order.total),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title={fullName(customer)}
        description={customer.email}
        actions={
          <>
            <StatusPill status={customer.status} />
            {canApprove && customer.status === 'pending' ? (
              <>
                <Button
                  variant="primary"
                  onClick={() => moderate.mutate({ id: customer.id, action: 'approve' })}
                >
                  Approve
                </Button>
                <Button variant="danger-ghost" onClick={() => setRejectOpen(true)}>
                  Reject
                </Button>
              </>
            ) : null}
            {canApprove && customer.status === 'approved' ? (
              <Button variant="danger-ghost" onClick={() => setConfirmAction('suspend')}>
                Suspend
              </Button>
            ) : null}
            {canApprove && (customer.status === 'suspended' || customer.status === 'rejected') ? (
              <Button variant="primary" onClick={() => setConfirmAction('reinstate')}>
                Reinstate
              </Button>
            ) : null}
          </>
        }
      />

      <div className={styles.layout}>
        <div className={styles.stack}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 'var(--space-4)' }}>
            <StatCard label="Lifetime value" value={formatINR(customer.lifetimeValue ?? 0)} />
            <StatCard label="Orders" value={formatNumber(customer.ordersCount ?? orders.length)} />
            <StatCard
              label="Average order"
              value={formatINR(
                customer.averageOrderValue ??
                  (orders.length
                    ? Math.round(orders.reduce((sum, o) => sum + (o.total || 0), 0) / orders.length)
                    : 0),
              )}
            />
          </div>

          <Card title="Order history" flush>
            <DataTable
              columns={orderColumns}
              rows={orders}
              emptyTitle="No orders yet"
              skeletonRows={3}
              caption="Customer orders"
            />
          </Card>

          <Card
            title="Internal notes"
            subtitle="Only visible to staff"
            footer={
              canWrite ? (
                <Button
                  variant="primary"
                  size="sm"
                  loading={update.isPending}
                  onClick={() => update.mutate({ internalNotes: notes, tags })}
                >
                  Save notes & tags
                </Button>
              ) : null
            }
          >
            <Textarea
              label="Notes"
              rows={5}
              value={notes}
              disabled={!canWrite}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Card>
        </div>

        <div className={styles.stack}>
          <Card title="Profile">
            <dl className={styles.defList}>
              <dt>Phone</dt>
              <dd>{customer.phone || '—'}</dd>
              <dt>Company</dt>
              <dd>{customer.company || '—'}</dd>
              <dt>Group</dt>
              <dd>{customer.customerGroup || 'Standard'}</dd>
              <dt>Joined</dt>
              <dd>{formatDateTime(customer.createdAt)}</dd>
              <dt>Last login</dt>
              <dd>{formatDateTime(customer.lastLoginAt)}</dd>
              <dt>Approved</dt>
              <dd>{customer.approvedAt ? formatDateTime(customer.approvedAt) : '—'}</dd>
              {customer.rejectionReason ? (
                <>
                  <dt>Rejected</dt>
                  <dd>{customer.rejectionReason}</dd>
                </>
              ) : null}
            </dl>
          </Card>

          {customer.reason ? (
            <Card title="Application reason">
              <p className={styles.reason}>{customer.reason}</p>
            </Card>
          ) : null}

          <Card title="Tags">
            <div className={styles.tagList}>
              {tags.length ? (
                tags.map((tag) => (
                  <span className={styles.tag} key={tag}>
                    {tag}
                    {canWrite ? (
                      <button
                        type="button"
                        className={styles.tagRemove}
                        aria-label={`Remove tag ${tag}`}
                        onClick={() => setTags(tags.filter((item) => item !== tag))}
                      >
                        <CloseIcon size={11} />
                      </button>
                    ) : null}
                  </span>
                ))
              ) : (
                <span className={styles.applicantMeta}>No tags</span>
              )}
            </div>
            {canWrite ? (
              <div style={{ marginTop: 'var(--space-3)' }}>
                <Input
                  label="Add tag"
                  value={tagDraft}
                  onChange={(event) => setTagDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    const value = tagDraft.trim()
                    if (value && !tags.includes(value)) setTags([...tags, value])
                    setTagDraft('')
                  }}
                />
              </div>
            ) : null}
          </Card>

          <Card title="Addresses">
            {(customer.addresses || []).length ? (
              (customer.addresses || []).map((address) => (
                <address key={address.id} className={styles.reason} style={{ marginBottom: 'var(--space-3)' }}>
                  {address.label ? <strong>{address.label}</strong> : null}
                  <br />
                  {address.line1}, {address.city}, {address.state} {address.postalCode}
                </address>
              ))
            ) : (
              <span className={styles.applicantMeta}>No saved addresses</span>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject registration"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              loading={moderate.isPending}
              onClick={async () => {
                await moderate.mutateAsync({ id: customer.id, action: 'reject', reason: reason.trim() })
                setRejectOpen(false)
              }}
            >
              Reject
            </Button>
          </>
        }
      >
        <Textarea
          label="Reason"
          required
          rows={4}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          data-autofocus
        />
      </Modal>

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction === 'suspend' ? 'Suspend this customer?' : 'Reinstate this customer?'}
        description={
          confirmAction === 'suspend'
            ? 'They lose storefront access immediately until reinstated.'
            : 'They regain full storefront access.'
        }
        confirmLabel={confirmAction === 'suspend' ? 'Suspend' : 'Reinstate'}
        tone={confirmAction === 'suspend' ? 'danger' : 'primary'}
        loading={moderate.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          await moderate.mutateAsync({ id: customer.id, action: confirmAction })
          setConfirmAction(null)
        }}
      />
    </>
  )
}
