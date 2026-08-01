import { Card } from '@/components'
import { SECTION_SCHEMAS, SECTION_TYPES } from './sectionSchemas'
import styles from '../content.module.css'

/** Type palette — every schema key is offered as an "add section" button. */
export default function SectionPalette({ onAdd }) {
  return (
    <Card title="Add a section" subtitle="Click to append">
      <div className={styles.palette}>
        {SECTION_TYPES.map((type) => (
          <button key={type} type="button" className={styles.paletteButton} onClick={() => onAdd(type)}>
            <span className={styles.paletteLabel}>{SECTION_SCHEMAS[type].label}</span>
            <span className={styles.paletteHint}>{SECTION_SCHEMAS[type].description}</span>
          </button>
        ))}
      </div>
    </Card>
  )
}
