import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  SortableList,
  Switch,
  Textarea,
} from '@/components'
import { FileTextIcon } from '@/icons'
import { titleCase } from '@/lib/format'
import useUnsavedChanges from '@/lib/useUnsavedChanges'
import { usePage, useSavePage } from '../api'
import SectionCard from '../components/SectionCard'
import SectionPalette from '../components/SectionPalette'
import { defaultDataFor } from '../components/sectionSchemas'
import styles from '../content.module.css'

let sectionCounter = 0
function newSectionId() {
  sectionCounter += 1
  return `section-${Date.now()}-${sectionCounter}`
}

export default function PageEditor() {
  const { key } = useParams()
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('content.write')

  const { data: page, isPending, error, refetch } = usePage(key)
  const save = useSavePage(key)

  const [draft, setDraft] = useState(null)
  const [expanded, setExpanded] = useState([])
  const [dirty, setDirty] = useState(false)
  const blocker = useUnsavedChanges(canWrite && dirty)

  useEffect(() => {
    if (!page) return
    setDraft({
      title: page.title || titleCase(key),
      published: page.published ?? false,
      body: page.body || '',
      seo: { title: page.seo?.title || '', description: page.seo?.description || '' },
      sections: (page.sections || []).map((section) => ({
        ...section,
        id: section.id || newSectionId(),
      })),
    })
    setDirty(false)
  }, [page, key])

  if (isPending || !draft) return <Skeleton height={420} />
  if (error) return <ErrorState error={error} onRetry={refetch} />

  function update(patch) {
    setDraft((current) => ({ ...current, ...patch }))
    setDirty(true)
  }

  function updateSection(id, next) {
    update({ sections: draft.sections.map((section) => (section.id === id ? next : section)) })
  }

  return (
    <>
      <PageHeader
        eyebrow="Content"
        title={draft.title || titleCase(key)}
        description={`/${key} — sections render top to bottom on the storefront.`}
        actions={
          <>
            <Switch
              label="Published"
              checked={draft.published}
              disabled={!canWrite}
              onChange={(event) => update({ published: event.target.checked })}
            />
            <Button variant="ghost" onClick={() => navigate('/content')}>
              All pages
            </Button>
          </>
        }
      />

      <div className={styles.editorLayout}>
        <div>
          <Card title="Page settings">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <Input
                label="Title"
                value={draft.title}
                disabled={!canWrite}
                onChange={(event) => update({ title: event.target.value })}
              />
              <Input
                label="SEO title"
                value={draft.seo.title}
                disabled={!canWrite}
                onChange={(event) => update({ seo: { ...draft.seo, title: event.target.value } })}
              />
              <Textarea
                label="SEO description"
                rows={2}
                value={draft.seo.description}
                disabled={!canWrite}
                onChange={(event) => update({ seo: { ...draft.seo, description: event.target.value } })}
              />
            </div>
          </Card>

          <div style={{ height: 'var(--space-4)' }} />

          {draft.sections.length ? (
            <SortableList
              items={draft.sections}
              ariaLabel="Page sections"
              disabled={!canWrite}
              onReorder={(next) => update({ sections: next })}
              renderItem={(section) => (
                <SectionCard
                  section={section}
                  expanded={expanded.includes(section.id)}
                  onToggleExpand={() =>
                    setExpanded((current) =>
                      current.includes(section.id)
                        ? current.filter((id) => id !== section.id)
                        : [...current, section.id],
                    )
                  }
                  onChange={(next) => updateSection(section.id, next)}
                  onRemove={() =>
                    update({ sections: draft.sections.filter((item) => item.id !== section.id) })
                  }
                />
              )}
            />
          ) : (
            <EmptyState
              icon={<FileTextIcon size={20} />}
              title="No sections yet"
              description="Pick a section type from the palette to start building this page."
            />
          )}
        </div>

        {canWrite ? (
          <SectionPalette
            onAdd={(type) => {
              const section = {
                id: newSectionId(),
                type,
                position: draft.sections.length,
                visible: true,
                data: defaultDataFor(type),
              }
              setExpanded((current) => [...current, section.id])
              update({ sections: [...draft.sections, section] })
            }}
          />
        ) : null}
      </div>

      {canWrite ? (
        <div className={styles.stickyBar}>
          {dirty ? <span className={styles.dirtyNote}>Unsaved changes</span> : null}
          <span className={styles.spacer} />
          <Button
            variant="primary"
            loading={save.isPending}
            onClick={async () => {
              await save.mutateAsync({
                title: draft.title,
                published: draft.published,
                body: draft.body,
                seo: draft.seo,
                sections: draft.sections.map((section, index) => ({ ...section, position: index })),
              })
              setDirty(false)
            }}
          >
            Save page
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Discard unsaved changes?"
        description="Your section edits have not been saved."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </>
  )
}
