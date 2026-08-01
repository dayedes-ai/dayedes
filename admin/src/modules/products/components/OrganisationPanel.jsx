import { useState } from 'react'
import { Card, Checkbox, Input, Select, Switch, Textarea } from '@/components'
import { CloseIcon } from '@/icons'
import styles from '../products.module.css'

function flatten(nodes, depth = 0, out = []) {
  for (const node of nodes || []) {
    out.push({ value: node.id, label: `${'— '.repeat(depth)}${node.name}` })
    if (node.children?.length) flatten(node.children, depth + 1, out)
  }
  return out
}

export default function OrganisationPanel({ form, categories = [], collections = [] }) {
  const { register, watch, setValue } = form
  const [tagDraft, setTagDraft] = useState('')
  const tags = watch('tags') || []
  const collectionIds = watch('collectionIds') || []

  function addTag(value) {
    const tag = value.trim()
    if (!tag || tags.includes(tag)) return
    setValue('tags', [...tags, tag], { shouldDirty: true })
    setTagDraft('')
  }

  return (
    <>
      <Card title="Organisation">
        <div className={styles.formGrid}>
          <Select
            label="Category"
            placeholder="Uncategorised"
            options={flatten(categories)}
            {...register('categoryId')}
          />
          <Input label="Size guide key" placeholder="womens-apparel" {...register('sizeGuideKey')} />
        </div>

        <div style={{ marginTop: 'var(--space-4)' }}>
          <span className={styles.counter}>Collections</span>
          <div className={styles.checkGrid}>
            {collections.length ? (
              collections.map((collection) => (
                <Checkbox
                  key={collection.id}
                  label={collection.name}
                  checked={collectionIds.includes(collection.id)}
                  onChange={(event) =>
                    setValue(
                      'collectionIds',
                      event.target.checked
                        ? [...collectionIds, collection.id]
                        : collectionIds.filter((id) => id !== collection.id),
                      { shouldDirty: true },
                    )
                  }
                />
              ))
            ) : (
              <span className={styles.counter}>No collections defined yet.</span>
            )}
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-4)' }}>
          <Input
            label="Tags"
            placeholder="Type a tag and press Enter"
            value={tagDraft}
            onChange={(event) => setTagDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault()
                addTag(tagDraft)
              }
            }}
            onBlur={() => addTag(tagDraft)}
          />
          <div className={styles.tagList}>
            {tags.map((tag) => (
              <span className={styles.tag} key={tag}>
                {tag}
                <button
                  type="button"
                  className={styles.tagRemove}
                  aria-label={`Remove tag ${tag}`}
                  onClick={() =>
                    setValue(
                      'tags',
                      tags.filter((item) => item !== tag),
                      { shouldDirty: true },
                    )
                  }
                >
                  <CloseIcon size={11} />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className={styles.formGrid} style={{ marginTop: 'var(--space-4)' }}>
          <Switch
            label="Featured"
            checked={!!watch('isFeatured')}
            onChange={(event) => setValue('isFeatured', event.target.checked, { shouldDirty: true })}
          />
          <Switch
            label="New arrival"
            checked={!!watch('isNewArrival')}
            onChange={(event) => setValue('isNewArrival', event.target.checked, { shouldDirty: true })}
          />
        </div>
      </Card>

      <Card title="Product details">
        <div className={styles.formGridWide}>
          <Input label="Material" placeholder="100% mulberry silk" {...register('material')} />
          <Textarea label="Care instructions" rows={3} {...register('careInstructions')} />
          <Textarea label="Fit notes" rows={3} {...register('fitNotes')} />
        </div>
      </Card>
    </>
  )
}
