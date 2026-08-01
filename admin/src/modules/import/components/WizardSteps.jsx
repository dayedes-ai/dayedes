import { CheckIcon, ChevronRightIcon } from '@/icons'
import styles from '../import.module.css'

export default function WizardSteps({ steps, current }) {
  return (
    <ol className={styles.steps}>
      {steps.map((step, index) => {
        const done = index < current
        const active = index === current
        return (
          <li key={step} style={{ display: 'contents' }}>
            <span
              className={`${styles.step} ${active ? styles.stepActive : ''} ${done ? styles.stepDone : ''}`}
              aria-current={active ? 'step' : undefined}
            >
              <span className={styles.stepIndex}>{done ? <CheckIcon size={11} /> : index + 1}</span>
              {step}
            </span>
            {index < steps.length - 1 ? (
              <ChevronRightIcon size={14} className={styles.stepArrow} />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
