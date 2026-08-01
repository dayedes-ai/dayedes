import { useEffect, useState } from 'react'
import { Button, Checkbox, Drawer, Input, Select, Skeleton } from '@/components'
import { useRoles, useSaveStaff } from '../api'
import styles from '../users.module.css'

const EMPTY = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  role: 'staff',
  permissions: [],
  status: 'approved',
}

export default function UserForm({ open, user, onClose }) {
  const { data, isPending } = useRoles()
  const save = useSaveStaff()
  const [values, setValues] = useState(EMPTY)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setValues(user ? { ...EMPTY, ...user, password: '' } : EMPTY)
  }, [open, user])

  const roles = data?.roles || []
  const permissions = data?.permissions || []
  const implicitAll = roles.find((role) => role.key === values.role)?.implicitAll

  function togglePermission(key) {
    setValues((current) => ({
      ...current,
      permissions: current.permissions.includes(key)
        ? current.permissions.filter((item) => item !== key)
        : [...current.permissions, key],
    }))
  }

  async function submit() {
    if (!values.email.trim()) {
      setError('Email is required')
      return
    }
    if (!user && values.password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    await save.mutateAsync({
      id: user?.id,
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email.trim(),
      role: values.role,
      permissions: implicitAll ? [] : values.permissions,
      ...(values.password ? { password: values.password } : {}),
    })
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      wide
      title={user ? `Edit ${user.email}` : 'New staff account'}
      description="Admins and superadmins implicitly hold every permission."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={save.isPending} onClick={submit}>
            {user ? 'Save account' : 'Create account'}
          </Button>
        </>
      }
    >
      <div className={styles.formStack}>
        <div className={styles.row}>
          <Input
            label="First name"
            value={values.firstName}
            onChange={(event) => setValues({ ...values, firstName: event.target.value })}
            data-autofocus
          />
          <Input
            label="Last name"
            value={values.lastName}
            onChange={(event) => setValues({ ...values, lastName: event.target.value })}
          />
        </div>
        <Input
          label="Email"
          type="email"
          required
          error={error}
          value={values.email}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
        />
        <Input
          label={user ? 'New password' : 'Password'}
          type="password"
          required={!user}
          hint={user ? 'Leave blank to keep the current password' : 'At least 8 characters'}
          value={values.password}
          onChange={(event) => setValues({ ...values, password: event.target.value })}
        />
        <Select
          label="Role"
          options={roles.map((role) => ({ value: role.key, label: role.label }))}
          value={values.role}
          onChange={(event) => setValues({ ...values, role: event.target.value })}
        />

        <div>
          <strong style={{ fontSize: 'var(--fs-sm)' }}>Permissions</strong>
          {isPending ? (
            <Skeleton height={120} />
          ) : (
            <>
              <div className={styles.matrix}>
                {permissions.map((permission) => (
                  <Checkbox
                    key={permission.key}
                    label={permission.label}
                    disabled={implicitAll}
                    checked={implicitAll || values.permissions.includes(permission.key)}
                    onChange={() => togglePermission(permission.key)}
                  />
                ))}
              </div>
              <p className={styles.matrixNote}>
                {implicitAll
                  ? 'This role holds every permission implicitly.'
                  : 'Tick the areas this staff member may access.'}
              </p>
            </>
          )}
        </div>
      </div>
    </Drawer>
  )
}
