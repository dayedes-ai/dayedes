import { Button, Switch } from '@/components'
import { ChevronDownIcon, ChevronRightIcon, TrashIcon } from '@/icons'
import FieldRenderer from './FieldRenderer'
import { SECTION_SCHEMAS } from './sectionSchemas'
import styles from '../content.module.css'

export default function SectionCard({ section, expanded, onToggleExpand, onChange, onRemove }) {
  const schema = SECTION_SCHEMAS[section.type]

  return (
    <div className={`${styles.sectionCard} ${section.visible === false ? styles.hidden : ''}`}>
      <div className={styles.sectionHead}>
        <button
          type="button"
          className={styles.sectionTitle}
          onClick={onToggleExpand}
          aria-expanded={expanded}
        >
          {expanded ? <ChevronDownIcon size={14} /> : <ChevronRightIcon size={14} />}
          <span>{schema?.label || section.type}</span>
          <span className={styles.sectionType}>{section.type}</span>
        </button>
        <Switch
          checked={section.visible !== false}
          aria-label={`Toggle visibility of ${schema?.label || section.type}`}
          onChange={(event) => onChange({ ...section, visible: event.target.checked })}
        />
        <Button
          size="sm"
          iconOnly
          variant="ghost"
          aria-label={`Remove ${schema?.label || section.type} section`}
          onClick={onRemove}
        >
          <TrashIcon size={14} />
        </Button>
      </div>

      {expanded ? (
        <div className={styles.sectionBody}>
          {schema ? (
            schema.fields.map((field) => (
              <FieldRenderer
                key={field.key}
                field={field}
                value={section.data?.[field.key]}
                onChange={(value) =>
                  onChange({ ...section, data: { ...(section.data || {}), [field.key]: value } })
                }
              />
            ))
          ) : (
            <p style={{ fontSize: 'var(--fs-sm)' }}>
              Unknown section type “{section.type}”. It will be preserved but cannot be edited here.
            </p>
          )}
        </div>
      ) : null}
    </div>
  )
}
