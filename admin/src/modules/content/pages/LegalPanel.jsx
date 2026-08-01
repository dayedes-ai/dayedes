import { useEffect, useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { Button, Card, ErrorState, Input, PageHeader, Skeleton, Textarea } from '@/components'
import { PlusIcon, TrashIcon } from '@/icons'
import { useSettings, useUpdateSettings } from '@/modules/settings/api'
import { usePage, useSavePage } from '../api'
import styles from '../content.module.css'

/**
 * Legal & copyright: the exact text spaces requested — copyright line, legal
 * entity, GSTIN/CIN, footer columns and the two policy page bodies.
 */
export default function LegalPanel() {
  const { hasPermission } = useAuth()
  const canWriteSettings = hasPermission('settings.write')
  const canWriteContent = hasPermission('content.write')

  const settingsQuery = useSettings()
  const updateSettings = useUpdateSettings()
  const privacy = usePage('privacy-policy')
  const terms = usePage('terms-conditions')
  const savePrivacy = useSavePage('privacy-policy')
  const saveTerms = useSavePage('terms-conditions')

  const [legal, setLegal] = useState(null)
  const [privacyBody, setPrivacyBody] = useState('')
  const [termsBody, setTermsBody] = useState('')

  useEffect(() => {
    if (settingsQuery.data) {
      setLegal({
        copyrightText: settingsQuery.data.copyrightText || '',
        legalEntityName: settingsQuery.data.legalEntityName || '',
        gstin: settingsQuery.data.gstin || '',
        cin: settingsQuery.data.cin || '',
        footerColumns: settingsQuery.data.footerColumns || [],
      })
    }
  }, [settingsQuery.data])

  useEffect(() => {
    if (privacy.data) setPrivacyBody(privacy.data.body || '')
  }, [privacy.data])

  useEffect(() => {
    if (terms.data) setTermsBody(terms.data.body || '')
  }, [terms.data])

  if (settingsQuery.isPending || !legal) return <Skeleton height={420} />
  if (settingsQuery.error) {
    return <ErrorState error={settingsQuery.error} onRetry={settingsQuery.refetch} />
  }

  function setColumn(index, patch) {
    setLegal({
      ...legal,
      footerColumns: legal.footerColumns.map((column, i) =>
        i === index ? { ...column, ...patch } : column,
      ),
    })
  }

  return (
    <>
      <PageHeader
        eyebrow="Content"
        title="Legal & copyright"
        description="The copyright line, registered entity details, footer link columns and policy pages."
      />

      <Card
        title="Copyright & entity"
        footer={
          canWriteSettings ? (
            <Button
              variant="primary"
              size="sm"
              loading={updateSettings.isPending}
              onClick={() => updateSettings.mutate(legal)}
            >
              Save legal details
            </Button>
          ) : null
        }
      >
        <div className={styles.legalGrid}>
          <Input
            label="Copyright text"
            hint="Rendered in the storefront footer"
            value={legal.copyrightText}
            disabled={!canWriteSettings}
            onChange={(event) => setLegal({ ...legal, copyrightText: event.target.value })}
          />
          <Input
            label="Legal entity name"
            value={legal.legalEntityName}
            disabled={!canWriteSettings}
            onChange={(event) => setLegal({ ...legal, legalEntityName: event.target.value })}
          />
          <Input
            label="GSTIN"
            value={legal.gstin}
            disabled={!canWriteSettings}
            onChange={(event) => setLegal({ ...legal, gstin: event.target.value })}
          />
          <Input
            label="CIN"
            value={legal.cin}
            disabled={!canWriteSettings}
            onChange={(event) => setLegal({ ...legal, cin: event.target.value })}
          />
        </div>

        <h3 style={{ margin: 'var(--space-5) 0 var(--space-3)' }}>Footer columns</h3>
        <div className={styles.legalGrid}>
          {legal.footerColumns.map((column, index) => (
            <div className={styles.footerColumn} key={`footer-${index}`}>
              <Input
                label="Heading"
                value={column.heading || ''}
                disabled={!canWriteSettings}
                onChange={(event) => setColumn(index, { heading: event.target.value })}
              />
              {(column.links || []).map((link, linkIndex) => (
                <div className={styles.linkField} key={`link-${linkIndex}`}>
                  <Input
                    label="Label"
                    value={link.label || ''}
                    disabled={!canWriteSettings}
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
                    disabled={!canWriteSettings}
                    onChange={(event) =>
                      setColumn(index, {
                        links: column.links.map((item, i) =>
                          i === linkIndex ? { ...item, href: event.target.value } : item,
                        ),
                      })
                    }
                  />
                </div>
              ))}
              {canWriteSettings ? (
                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <Button
                    size="sm"
                    onClick={() =>
                      setColumn(index, { links: [...(column.links || []), { label: '', href: '' }] })
                    }
                  >
                    <PlusIcon size={13} />
                    Add link
                  </Button>
                  <Button
                    size="sm"
                    variant="danger-ghost"
                    onClick={() =>
                      setLegal({
                        ...legal,
                        footerColumns: legal.footerColumns.filter((_, i) => i !== index),
                      })
                    }
                  >
                    <TrashIcon size={13} />
                    Remove column
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
        {canWriteSettings ? (
          <div style={{ marginTop: 'var(--space-3)' }}>
            <Button
              size="sm"
              onClick={() =>
                setLegal({
                  ...legal,
                  footerColumns: [...legal.footerColumns, { heading: '', links: [] }],
                })
              }
            >
              <PlusIcon size={13} />
              Add footer column
            </Button>
          </div>
        ) : null}
      </Card>

      <div style={{ height: 'var(--space-4)' }} />

      <Card
        title="Privacy policy"
        subtitle="/privacy-policy — basic HTML allowed"
        footer={
          canWriteContent ? (
            <Button
              variant="primary"
              size="sm"
              loading={savePrivacy.isPending}
              onClick={() =>
                savePrivacy.mutate({
                  title: privacy.data?.title || 'Privacy Policy',
                  body: privacyBody,
                  sections: privacy.data?.sections || [],
                  seo: privacy.data?.seo || {},
                  published: privacy.data?.published ?? true,
                })
              }
            >
              Save privacy policy
            </Button>
          ) : null
        }
      >
        <Textarea
          label="Body"
          rows={12}
          value={privacyBody}
          disabled={!canWriteContent}
          onChange={(event) => setPrivacyBody(event.target.value)}
        />
      </Card>

      <div style={{ height: 'var(--space-4)' }} />

      <Card
        title="Terms & conditions"
        subtitle="/terms-conditions — basic HTML allowed"
        footer={
          canWriteContent ? (
            <Button
              variant="primary"
              size="sm"
              loading={saveTerms.isPending}
              onClick={() =>
                saveTerms.mutate({
                  title: terms.data?.title || 'Terms & Conditions',
                  body: termsBody,
                  sections: terms.data?.sections || [],
                  seo: terms.data?.seo || {},
                  published: terms.data?.published ?? true,
                })
              }
            >
              Save terms
            </Button>
          ) : null
        }
      >
        <Textarea
          label="Body"
          rows={12}
          value={termsBody}
          disabled={!canWriteContent}
          onChange={(event) => setTermsBody(event.target.value)}
        />
      </Card>
    </>
  )
}
