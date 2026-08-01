import { useEffect, useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Card,
  ErrorState,
  Input,
  MoneyInput,
  PageHeader,
  Skeleton,
  Switch,
  Textarea,
} from '@/components'
import { PlusIcon, TrashIcon } from '@/icons'
import { useSettings, useUpdateSettings } from '../api'
import styles from '../settings.module.css'

const EMPTY = {
  storeName: '',
  tagline: '',
  logoUrl: '/logo-dayedes.png',
  supportEmail: '',
  supportPhone: '',
  addressLines: [],
  copyrightText: '',
  legalEntityName: '',
  gstin: '',
  cin: '',
  socials: { instagram: '', facebook: '', pinterest: '', linkedin: '' },
  footerColumns: [],
  announcementBar: { enabled: false, text: '', href: '' },
  currency: 'INR',
  taxRatePercent: 18,
  freeShippingThreshold: 0,
  registrationApprovalRequired: true,
  registrationPendingMessage: '',
}

export default function SettingsPage() {
  const { data, isPending, error, refetch } = useSettings()
  const update = useUpdateSettings()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('settings.write')

  const [values, setValues] = useState(null)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (data) {
      setValues({ ...EMPTY, ...data, socials: { ...EMPTY.socials, ...(data.socials || {}) }, announcementBar: { ...EMPTY.announcementBar, ...(data.announcementBar || {}) } })
      setDirty(false)
    }
  }, [data])

  if (isPending || !values) return <Skeleton height={480} />
  if (error) return <ErrorState error={error} onRetry={refetch} />

  function set(patch) {
    setValues((current) => ({ ...current, ...patch }))
    setDirty(true)
  }

  function setColumn(index, patch) {
    set({
      footerColumns: values.footerColumns.map((column, i) =>
        i === index ? { ...column, ...patch } : column,
      ),
    })
  }

  return (
    <>
      <PageHeader
        eyebrow="System"
        title="Store settings"
        description="Everything the storefront reads from a single settings document."
      />

      <div className={styles.stack}>
        <Card title="Store details">
          <div className={styles.grid}>
            <Input
              label="Store name"
              value={values.storeName}
              disabled={!canWrite}
              onChange={(event) => set({ storeName: event.target.value })}
            />
            <Input
              label="Tagline"
              value={values.tagline}
              disabled={!canWrite}
              onChange={(event) => set({ tagline: event.target.value })}
            />
            <Input
              label="Logo URL"
              value={values.logoUrl}
              disabled={!canWrite}
              onChange={(event) => set({ logoUrl: event.target.value })}
            />
            <Input
              label="Currency"
              value={values.currency}
              disabled
              hint="All money is stored in paise"
            />
          </div>
        </Card>

        <Card title="Contact">
          <div className={styles.grid}>
            <Input
              label="Support email"
              type="email"
              value={values.supportEmail}
              disabled={!canWrite}
              onChange={(event) => set({ supportEmail: event.target.value })}
            />
            <Input
              label="Support phone"
              value={values.supportPhone}
              disabled={!canWrite}
              onChange={(event) => set({ supportPhone: event.target.value })}
            />
          </div>
          <div style={{ height: 'var(--space-4)' }} />
          <Textarea
            label="Address"
            rows={3}
            hint="One line per row"
            value={(values.addressLines || []).join('\n')}
            disabled={!canWrite}
            onChange={(event) => set({ addressLines: event.target.value.split('\n') })}
          />
        </Card>

        <Card title="Social profiles">
          <div className={styles.grid}>
            {['instagram', 'facebook', 'pinterest', 'linkedin'].map((network) => (
              <Input
                key={network}
                label={network[0].toUpperCase() + network.slice(1)}
                value={values.socials[network] || ''}
                disabled={!canWrite}
                onChange={(event) => set({ socials: { ...values.socials, [network]: event.target.value } })}
              />
            ))}
          </div>
        </Card>

        <Card title="Commerce">
          <div className={styles.grid}>
            <Input
              label="Tax rate (%)"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={values.taxRatePercent}
              disabled={!canWrite}
              onChange={(event) => set({ taxRatePercent: Number(event.target.value) })}
            />
            <MoneyInput
              label="Free shipping over"
              hint="Set 0 to disable"
              value={values.freeShippingThreshold}
              disabled={!canWrite}
              onChange={(paise) => set({ freeShippingThreshold: paise ?? 0 })}
            />
          </div>
        </Card>

        <Card
          title="Registration approval"
          subtitle="The storefront is gated — new customers wait for approval."
        >
          <Switch
            label="Require admin approval for new registrations"
            checked={values.registrationApprovalRequired}
            disabled={!canWrite}
            onChange={(event) => set({ registrationApprovalRequired: event.target.checked })}
          />
          <div style={{ height: 'var(--space-4)' }} />
          <Textarea
            label="Pending approval message"
            rows={3}
            hint="Shown on /register/pending while the account is under review"
            value={values.registrationPendingMessage}
            disabled={!canWrite}
            onChange={(event) => set({ registrationPendingMessage: event.target.value })}
          />
        </Card>

        <Card title="Announcement bar">
          <Switch
            label="Show announcement bar"
            checked={values.announcementBar.enabled}
            disabled={!canWrite}
            onChange={(event) =>
              set({ announcementBar: { ...values.announcementBar, enabled: event.target.checked } })
            }
          />
          <div style={{ height: 'var(--space-4)' }} />
          <div className={styles.grid}>
            <Input
              label="Text"
              value={values.announcementBar.text}
              disabled={!canWrite}
              onChange={(event) =>
                set({ announcementBar: { ...values.announcementBar, text: event.target.value } })
              }
            />
            <Input
              label="Link"
              value={values.announcementBar.href}
              disabled={!canWrite}
              onChange={(event) =>
                set({ announcementBar: { ...values.announcementBar, href: event.target.value } })
              }
            />
          </div>
        </Card>

        <Card
          title="Footer columns"
          subtitle="Rendered in the storefront footer alongside the copyright line."
          actions={
            canWrite ? (
              <Button
                size="sm"
                onClick={() => set({ footerColumns: [...values.footerColumns, { heading: '', links: [] }] })}
              >
                <PlusIcon size={13} />
                Add column
              </Button>
            ) : null
          }
        >
          <div className={styles.grid}>
            {values.footerColumns.map((column, index) => (
              <div className={styles.column} key={`column-${index}`}>
                <Input
                  label="Heading"
                  value={column.heading || ''}
                  disabled={!canWrite}
                  onChange={(event) => setColumn(index, { heading: event.target.value })}
                />
                {(column.links || []).map((link, linkIndex) => (
                  <div className={styles.linkRow} key={`link-${linkIndex}`}>
                    <Input
                      label="Label"
                      value={link.label || ''}
                      disabled={!canWrite}
                      onChange={(event) =>
                        setColumn(index, {
                          links: column.links.map((item, i) =>
                            i === linkIndex ? { ...item, label: event.target.value } : item,
                          ),
                        })
                      }
                    />
                    <Input
                      label="URL"
                      value={link.href || ''}
                      disabled={!canWrite}
                      onChange={(event) =>
                        setColumn(index, {
                          links: column.links.map((item, i) =>
                            i === linkIndex ? { ...item, href: event.target.value } : item,
                          ),
                        })
                      }
                    />
                    {canWrite ? (
                      <Button
                        iconOnly
                        variant="ghost"
                        aria-label={`Remove link ${linkIndex + 1}`}
                        onClick={() =>
                          setColumn(index, { links: column.links.filter((_, i) => i !== linkIndex) })
                        }
                      >
                        <TrashIcon size={14} />
                      </Button>
                    ) : null}
                  </div>
                ))}
                {canWrite ? (
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <Button
                      size="sm"
                      onClick={() =>
                        setColumn(index, { links: [...(column.links || []), { label: '', href: '' }] })
                      }
                    >
                      Add link
                    </Button>
                    <Button
                      size="sm"
                      variant="danger-ghost"
                      onClick={() =>
                        set({ footerColumns: values.footerColumns.filter((_, i) => i !== index) })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {canWrite ? (
        <div className={styles.stickyBar}>
          {dirty ? <span className={styles.dirty}>Unsaved changes</span> : null}
          <span className={styles.spacer} />
          <Button
            variant="primary"
            loading={update.isPending}
            onClick={async () => {
              await update.mutateAsync(values)
              setDirty(false)
            }}
          >
            Save settings
          </Button>
        </div>
      ) : null}
    </>
  )
}
