import { useRef } from 'react'
import { Button, Dropzone, Input, Switch, Textarea } from '@/components'
import { ChevronDownIcon, ChevronUpIcon, ImageIcon, PlusIcon, TrashIcon } from '@/icons'
import { assetUrl } from '@/lib/api'
import { DROPZONE_ACCEPT, MAX_FILE_BYTES } from '@/lib/uploads'
import useUploader from '@/lib/useUploader'
import styles from '../content.module.css'

function RichTextField({ field, value, onChange }) {
  const ref = useRef(null)

  function wrap(before, after = before) {
    const node = ref.current
    if (!node) return
    const { selectionStart: start, selectionEnd: end } = node
    const text = value || ''
    const selected = text.slice(start, end) || 'text'
    const next = `${text.slice(0, start)}${before}${selected}${after}${text.slice(end)}`
    onChange(next)
    requestAnimationFrame(() => {
      node.focus()
      node.setSelectionRange(start + before.length, start + before.length + selected.length)
    })
  }

  return (
    <div>
      <div className={styles.richToolbar}>
        <button type="button" className={styles.richButton} onClick={() => wrap('<strong>', '</strong>')}>
          Bold
        </button>
        <button type="button" className={styles.richButton} onClick={() => wrap('<em>', '</em>')}>
          Italic
        </button>
        <button type="button" className={styles.richButton} onClick={() => wrap('<h3>', '</h3>')}>
          Heading
        </button>
        <button type="button" className={styles.richButton} onClick={() => wrap('<a href="#">', '</a>')}>
          Link
        </button>
        <button type="button" className={styles.richButton} onClick={() => wrap('<ul>\n  <li>', '</li>\n</ul>')}>
          List
        </button>
      </div>
      <Textarea
        ref={ref}
        label={field.label}
        rows={field.rows || 8}
        hint="Basic HTML is allowed."
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function ImageField({ field, value, onChange }) {
  const uploader = useUploader({
    folder: 'content',
    onUploaded: (files) => files[0] && onChange(files[0].url),
  })

  return (
    <div className={styles.imageField}>
      {value ? (
        <img src={assetUrl(value)} alt="" className={styles.imagePreview} />
      ) : (
        <span className={styles.imagePreview} />
      )}
      <div className={styles.imageControls}>
        <Input
          label={field.label}
          placeholder="https://…"
          value={value || ''}
          onChange={(event) => onChange(event.target.value)}
        />
        <Dropzone
          onFiles={uploader.upload}
          accept={DROPZONE_ACCEPT}
          maxSize={MAX_FILE_BYTES}
          multiple={false}
          maxFiles={1}
          compact
          disabled={uploader.uploading}
          title="Drop an image"
          hint="or click to browse"
          icon={<ImageIcon size={16} />}
        />
        {value ? (
          <Button size="sm" variant="ghost" onClick={() => onChange('')}>
            Remove image
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function ListField({ field, value = [], onChange }) {
  const items = Array.isArray(value) ? value : []

  function update(index, patch) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  function move(from, to) {
    if (to < 0 || to >= items.length) return
    const next = [...items]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onChange(next)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <strong style={{ fontSize: 'var(--fs-sm)' }}>{field.label}</strong>
      {items.map((item, index) => (
        <div className={styles.listItem} key={`${field.key}-${index}`}>
          <div className={styles.listItemHead}>
            <span>
              {field.itemLabel || 'Item'} {index + 1}
            </span>
            <span style={{ display: 'flex', gap: 'var(--space-1)' }}>
              <Button
                size="sm"
                iconOnly
                variant="ghost"
                aria-label={`Move ${field.label} item ${index + 1} up`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ChevronUpIcon size={12} />
              </Button>
              <Button
                size="sm"
                iconOnly
                variant="ghost"
                aria-label={`Move ${field.label} item ${index + 1} down`}
                disabled={index === items.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ChevronDownIcon size={12} />
              </Button>
              <Button
                size="sm"
                iconOnly
                variant="ghost"
                aria-label={`Remove ${field.label} item ${index + 1}`}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                <TrashIcon size={12} />
              </Button>
            </span>
          </div>
          {(field.itemFields || []).map((subField) => (
            <FieldRenderer
              key={subField.key}
              field={subField}
              value={item[subField.key]}
              onChange={(next) => update(index, { [subField.key]: next })}
            />
          ))}
        </div>
      ))}
      <Button size="sm" onClick={() => onChange([...items, {}])}>
        <PlusIcon size={13} />
        Add {field.itemLabel || 'item'}
      </Button>
    </div>
  )
}

/** Schema-driven field renderer — one place that knows how to draw a field. */
export default function FieldRenderer({ field, value, onChange }) {
  switch (field.type) {
    case 'textarea':
      return (
        <Textarea
          label={field.label}
          rows={field.rows || 4}
          required={field.required}
          value={value || ''}
          onChange={(event) => onChange(event.target.value)}
        />
      )
    case 'richtext':
      return <RichTextField field={field} value={value} onChange={onChange} />
    case 'image':
      return <ImageField field={field} value={value} onChange={onChange} />
    case 'number':
      return (
        <Input
          label={field.label}
          type="number"
          value={value ?? ''}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      )
    case 'boolean':
      return (
        <Switch
          label={field.label}
          checked={!!value}
          onChange={(event) => onChange(event.target.checked)}
        />
      )
    case 'link':
      return (
        <div className={styles.linkField}>
          <Input
            label={`${field.label} — label`}
            value={value?.label || ''}
            onChange={(event) => onChange({ ...(value || {}), label: event.target.value })}
          />
          <Input
            label={`${field.label} — URL`}
            value={value?.href || ''}
            onChange={(event) => onChange({ ...(value || {}), href: event.target.value })}
          />
        </div>
      )
    case 'list':
      return <ListField field={field} value={value} onChange={onChange} />
    default:
      return (
        <Input
          label={field.label}
          required={field.required}
          placeholder={field.placeholder}
          value={value || ''}
          onChange={(event) => onChange(event.target.value)}
        />
      )
  }
}
