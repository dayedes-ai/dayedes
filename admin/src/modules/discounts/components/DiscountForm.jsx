import { useEffect, useState } from 'react'
import { Button, Drawer, Input, MoneyInput, Select, Switch } from '@/components'
import { toISODate } from '@/lib/format'
import { useSaveDiscount } from '../api'

const EMPTY = {
  code: '',
  type: 'percentage',
  value: 0,
  minSubtotal: null,
  startsAt: '',
  endsAt: '',
  usageLimit: '',
  perCustomerLimit: '',
  appliesTo: { type: 'all', ids: [] },
  isActive: true,
}

export default function DiscountForm({ open, discount, onClose }) {
  const [values, setValues] = useState(EMPTY)
  const [error, setError] = useState('')
  const save = useSaveDiscount()

  useEffect(() => {
    if (!open) return
    setError('')
    setValues(
      discount
        ? {
            ...EMPTY,
            ...discount,
            startsAt: toISODate(discount.startsAt),
            endsAt: toISODate(discount.endsAt),
            usageLimit: discount.usageLimit ?? '',
            perCustomerLimit: discount.perCustomerLimit ?? '',
            appliesTo: discount.appliesTo || { type: 'all', ids: [] },
          }
        : EMPTY,
    )
  }, [open, discount])

  function set(patch) {
    setValues((current) => ({ ...current, ...patch }))
  }

  async function submit() {
    if (!values.code.trim()) {
      setError('A code is required')
      return
    }
    await save.mutateAsync({
      id: discount?.id,
      code: values.code.trim().toUpperCase(),
      type: values.type,
      value: Number(values.value) || 0,
      minSubtotal: values.minSubtotal ?? null,
      startsAt: values.startsAt || null,
      endsAt: values.endsAt || null,
      usageLimit: values.usageLimit === '' ? null : Number(values.usageLimit),
      perCustomerLimit: values.perCustomerLimit === '' ? null : Number(values.perCustomerLimit),
      appliesTo: values.appliesTo,
      isActive: !!values.isActive,
    })
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={discount ? `Edit ${discount.code}` : 'New discount'}
      description="Codes are matched case-insensitively at checkout."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={save.isPending} onClick={submit}>
            {discount ? 'Save discount' : 'Create discount'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Input
          label="Code"
          required
          placeholder="WELCOME10"
          error={error}
          value={values.code}
          onChange={(event) => set({ code: event.target.value.toUpperCase() })}
          data-autofocus
        />
        <Select
          label="Type"
          options={[
            { value: 'percentage', label: 'Percentage off' },
            { value: 'fixed', label: 'Fixed amount off' },
            { value: 'free_shipping', label: 'Free shipping' },
          ]}
          value={values.type}
          onChange={(event) => set({ type: event.target.value, value: 0 })}
        />
        {values.type === 'percentage' ? (
          <Input
            label="Percent off"
            type="number"
            min="0"
            max="100"
            value={values.value}
            onChange={(event) => set({ value: Number(event.target.value) })}
          />
        ) : null}
        {values.type === 'fixed' ? (
          <MoneyInput label="Amount off" value={values.value} onChange={(paise) => set({ value: paise })} />
        ) : null}
        <MoneyInput
          label="Minimum subtotal"
          hint="Leave blank for no minimum"
          value={values.minSubtotal}
          onChange={(paise) => set({ minSubtotal: paise })}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <Input
            label="Starts"
            type="date"
            value={values.startsAt}
            onChange={(event) => set({ startsAt: event.target.value })}
          />
          <Input
            label="Ends"
            type="date"
            value={values.endsAt}
            onChange={(event) => set({ endsAt: event.target.value })}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <Input
            label="Total uses"
            type="number"
            min="0"
            hint="Blank = unlimited"
            value={values.usageLimit}
            onChange={(event) => set({ usageLimit: event.target.value })}
          />
          <Input
            label="Uses per customer"
            type="number"
            min="0"
            hint="Blank = unlimited"
            value={values.perCustomerLimit}
            onChange={(event) => set({ perCustomerLimit: event.target.value })}
          />
        </div>
        <Select
          label="Applies to"
          options={[
            { value: 'all', label: 'Entire catalogue' },
            { value: 'products', label: 'Specific products' },
            { value: 'categories', label: 'Specific categories' },
          ]}
          value={values.appliesTo.type}
          onChange={(event) => set({ appliesTo: { ...values.appliesTo, type: event.target.value } })}
        />
        {values.appliesTo.type !== 'all' ? (
          <Input
            label={values.appliesTo.type === 'products' ? 'Product IDs' : 'Category IDs'}
            hint="Comma separated IDs"
            value={(values.appliesTo.ids || []).join(', ')}
            onChange={(event) =>
              set({
                appliesTo: {
                  ...values.appliesTo,
                  ids: event.target.value
                    .split(',')
                    .map((id) => id.trim())
                    .filter(Boolean),
                },
              })
            }
          />
        ) : null}
        <Switch
          label="Active"
          checked={values.isActive}
          onChange={(event) => set({ isActive: event.target.checked })}
        />
      </div>
    </Drawer>
  )
}
