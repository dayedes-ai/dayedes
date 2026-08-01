import { useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  PageHeader,
  Pagination,
  StatusPill,
} from '@/components'
import { tableStyles } from '@/components/DataTable'
import { PlusIcon, TrashIcon } from '@/icons'
import { formatDateTime, fullName, titleCase } from '@/lib/format'
import { useUrlFilters } from '@/lib/hooks'
import { useDeleteStaff, useStaff } from '../api'
import UserForm from '../components/UserForm'

export default function UserList() {
  const [filters, setFilters] = useUrlFilters({ page: 1, limit: 20 })
  const query = useStaff(filters)
  const remove = useDeleteStaff()
  const { user: currentUser } = useAuth()

  const [editing, setEditing] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)

  const rows = query.data?.rows || []
  const meta = query.data?.meta || {}

  const columns = [
    {
      key: 'name',
      header: 'Staff member',
      render: (user) => (
        <span className={tableStyles.cellStack}>
          <strong>{fullName(user)}</strong>
          <span className={tableStyles.cellSub}>{user.email}</span>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      width: 140,
      render: (user) => <Badge tone={user.role === 'superadmin' ? 'accent' : 'info'}>{titleCase(user.role)}</Badge>,
    },
    {
      key: 'permissions',
      header: 'Permissions',
      render: (user) =>
        user.role === 'admin' || user.role === 'superadmin'
          ? 'All permissions'
          : (user.permissions || []).length
            ? `${user.permissions.length} granted`
            : 'None',
    },
    {
      key: 'status',
      header: 'Status',
      width: 110,
      render: (user) => <StatusPill status={user.status || 'approved'} />,
    },
    {
      key: 'lastLoginAt',
      header: 'Last login',
      width: 180,
      render: (user) => formatDateTime(user.lastLoginAt),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      width: 60,
      render: (user) =>
        user.id === currentUser?.id ? null : (
          <Button
            size="sm"
            iconOnly
            variant="ghost"
            aria-label={`Remove ${user.email}`}
            onClick={(event) => {
              event.stopPropagation()
              setPendingDelete(user)
            }}
          >
            <TrashIcon size={14} />
          </Button>
        ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="System"
        title="Users & roles"
        description="Staff accounts and the permissions that gate every admin module."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <PlusIcon size={15} />
            New staff account
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        onRowClick={(user) => {
          setEditing(user)
          setFormOpen(true)
        }}
        emptyTitle="No staff accounts"
        caption="Staff accounts"
        footer={
          <Pagination
            page={meta.page || filters.page}
            limit={meta.limit || filters.limit}
            total={meta.total || rows.length}
            pages={meta.pages}
            onPageChange={(page) => setFilters({ page }, { resetPage: false })}
            onLimitChange={(limit) => setFilters({ limit })}
          />
        }
      />

      <UserForm open={formOpen} user={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!pendingDelete}
        title={`Remove ${pendingDelete?.email}?`}
        description="They lose access to the admin immediately."
        confirmLabel="Remove account"
        loading={remove.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id)
          setPendingDelete(null)
        }}
      />
    </>
  )
}
