import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Pagination,
  Skeleton,
  Textarea,
} from '@/components'
import { ShieldIcon } from '@/icons'
import { formatDateTime, fullName, initials } from '@/lib/format'
import { useSelection, useUrlFilters } from '@/lib/hooks'
import { useBulkApprove, useCustomers, useModerateCustomer } from '../api'
import styles from '../customers.module.css'

/** Default landing for pending registrations — approve / reject with reason. */
export default function ApprovalsQueue() {
  const [filters, setFilters] = useUrlFilters({ page: 1, limit: 20 })
  const params = useMemo(() => ({ status: 'pending', ...filters }), [filters])
  const query = useCustomers(params)
  const rows = useMemo(() => query.data?.rows || [], [query.data])
  const meta = query.data?.meta || {}

  const { hasPermission } = useAuth()
  const canApprove = hasPermission('customers.approve')
  const moderate = useModerateCustomer(params)
  const bulkApprove = useBulkApprove(params)

  const ids = useMemo(() => rows.map((row) => row.id), [rows])
  const { selected, toggle, toggleAll, clear } = useSelection(ids)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title="Approvals queue"
        description="The storefront is gated — customers only get access once you approve them here."
        actions={<Link to="/customers">All customers</Link>}
      />

      {query.error ? <ErrorState error={query.error} onRetry={query.refetch} /> : null}

      {canApprove && rows.length ? (
        <div className={styles.selectionBar}>
          <Checkbox
            checked={selected.length === rows.length && rows.length > 0}
            indeterminate={selected.length > 0 && selected.length < rows.length}
            onChange={toggleAll}
            label={selected.length ? `${selected.length} selected` : 'Select all'}
          />
          <Button
            variant="primary"
            size="sm"
            disabled={!selected.length}
            loading={bulkApprove.isPending}
            onClick={async () => {
              await bulkApprove.mutateAsync(selected)
              clear()
            }}
          >
            Approve selected
          </Button>
        </div>
      ) : null}

      {query.isPending ? (
        <div className={styles.queueGrid}>
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} height={200} />
          ))}
        </div>
      ) : rows.length ? (
        <div className={styles.queueGrid}>
          {rows.map((customer) => (
            <article className={styles.applicant} key={customer.id}>
              <div className={styles.applicantHead}>
                {canApprove ? (
                  <Checkbox
                    checked={selected.includes(customer.id)}
                    onChange={() => toggle(customer.id)}
                    aria-label={`Select ${fullName(customer)}`}
                  />
                ) : null}
                <span className={styles.avatar} aria-hidden="true">
                  {initials(customer.firstName, customer.lastName)}
                </span>
                <div>
                  <div className={styles.applicantName}>
                    <Link to={`/customers/${customer.id}`}>{fullName(customer)}</Link>
                  </div>
                  <div className={styles.applicantMeta}>{customer.email}</div>
                  {customer.company ? (
                    <div className={styles.applicantMeta}>{customer.company}</div>
                  ) : null}
                  <div className={styles.applicantMeta}>
                    Applied {formatDateTime(customer.createdAt)}
                  </div>
                </div>
              </div>

              <div className={styles.reason}>
                {customer.reason || 'No reason supplied with the application.'}
              </div>

              {canApprove ? (
                <div className={styles.applicantActions}>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => moderate.mutate({ id: customer.id, action: 'approve' })}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="danger-ghost"
                    size="sm"
                    onClick={() => {
                      setRejecting(customer)
                      setReason('')
                    }}
                  >
                    Reject
                  </Button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<ShieldIcon size={20} />}
          title="No pending registrations"
          description="New sign-ups from the storefront land here for review."
        />
      )}

      {rows.length ? (
        <div style={{ marginTop: 'var(--space-4)' }}>
          <Pagination
            page={meta.page || filters.page}
            limit={meta.limit || filters.limit}
            total={meta.total || rows.length}
            pages={meta.pages}
            onPageChange={(page) => setFilters({ page }, { resetPage: false })}
          />
        </div>
      ) : null}

      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject registration"
        description={rejecting ? `${fullName(rejecting)} · ${rejecting.email}` : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              loading={moderate.isPending}
              onClick={async () => {
                await moderate.mutateAsync({ id: rejecting.id, action: 'reject', reason: reason.trim() })
                setRejecting(null)
              }}
            >
              Reject registration
            </Button>
          </>
        }
      >
        <Textarea
          label="Reason"
          required
          rows={4}
          placeholder="Shown to the applicant — be specific."
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          data-autofocus
        />
      </Modal>
    </>
  )
}
