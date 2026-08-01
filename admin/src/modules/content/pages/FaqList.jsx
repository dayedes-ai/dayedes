import { useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  SortableList,
  Textarea,
} from '@/components'
import { HelpIcon, PlusIcon, TrashIcon } from '@/icons'
import { truncate } from '@/lib/format'
import { useDeleteFaq, useFaqs, useReorderFaqs, useSaveFaq } from '../api'
import styles from '../content.module.css'

const EMPTY = { question: '', answer: '', category: '' }

export default function FaqList() {
  const { data = [], isPending, error, refetch } = useFaqs()
  const save = useSaveFaq()
  const remove = useDeleteFaq()
  const reorder = useReorderFaqs()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('content.write')

  const [editing, setEditing] = useState(null)
  const [values, setValues] = useState(EMPTY)
  const [pendingDelete, setPendingDelete] = useState(null)

  function openEditor(faq) {
    setEditing(faq || {})
    setValues(faq ? { question: faq.question, answer: faq.answer, category: faq.category || '' } : EMPTY)
  }

  return (
    <>
      <PageHeader
        eyebrow="Content"
        title="FAQs"
        description="Drag to reorder — the storefront renders them in this order."
        actions={
          canWrite ? (
            <Button variant="primary" onClick={() => openEditor(null)}>
              <PlusIcon size={15} />
              New FAQ
            </Button>
          ) : null
        }
      />

      {error ? <ErrorState error={error} onRetry={refetch} /> : null}

      <Card flush bodyClassName="">
        {isPending ? (
          <div style={{ padding: 'var(--space-4)' }}>
            <Skeleton height={180} />
          </div>
        ) : data.length ? (
          <div style={{ padding: 'var(--space-4)' }}>
            <SortableList
              items={data}
              ariaLabel="FAQ order"
              disabled={!canWrite}
              onReorder={(next) => reorder.mutate(next)}
              renderItem={(faq) => (
                <div className={styles.faqRow}>
                  <span className={styles.faqQuestion}>
                    <strong>{faq.question}</strong>
                    <div className={styles.faqMeta}>
                      {faq.category ? `${faq.category} · ` : ''}
                      {truncate(faq.answer, 90)}
                    </div>
                  </span>
                  {canWrite ? (
                    <>
                      <Button size="sm" onClick={() => openEditor(faq)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        iconOnly
                        variant="ghost"
                        aria-label={`Delete FAQ ${faq.question}`}
                        onClick={() => setPendingDelete(faq)}
                      >
                        <TrashIcon size={14} />
                      </Button>
                    </>
                  ) : null}
                </div>
              )}
            />
          </div>
        ) : (
          <EmptyState
            icon={<HelpIcon size={20} />}
            title="No FAQs yet"
            description="Add the questions customers ask most."
          />
        )}
      </Card>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit FAQ' : 'New FAQ'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={save.isPending}
              disabled={!values.question.trim() || !values.answer.trim()}
              onClick={async () => {
                await save.mutateAsync({
                  id: editing?.id,
                  ...values,
                  position: editing?.position ?? data.length,
                })
                setEditing(null)
              }}
            >
              Save FAQ
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            label="Question"
            required
            value={values.question}
            onChange={(event) => setValues({ ...values, question: event.target.value })}
            data-autofocus
          />
          <Textarea
            label="Answer"
            required
            rows={5}
            value={values.answer}
            onChange={(event) => setValues({ ...values, answer: event.target.value })}
          />
          <Input
            label="Category"
            placeholder="Shipping"
            value={values.category}
            onChange={(event) => setValues({ ...values, category: event.target.value })}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this FAQ?"
        description={pendingDelete?.question}
        confirmLabel="Delete FAQ"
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
