import { useState } from 'react'
import toast from 'react-hot-toast'
import { Button, PageHeader } from '@/components'
import { parseCSV } from '@/lib/csv'
import { REQUIRED_COLUMNS, useCommitImport, usePreviewImport } from '../api'
import ImportHistory from '../components/ImportHistory'
import StepMapping, { autoMap } from '../components/StepMapping'
import StepPreview from '../components/StepPreview'
import StepResult from '../components/StepResult'
import StepUpload from '../components/StepUpload'
import WizardSteps from '../components/WizardSteps'
import styles from '../import.module.css'

const STEPS = ['Upload', 'Map columns', 'Validate', 'Commit']

export default function ImportWizard() {
  const [step, setStep] = useState(0)
  const [type, setType] = useState('products')
  const [file, setFile] = useState(null)
  const [headers, setHeaders] = useState([])
  const [mapping, setMapping] = useState({})
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)

  const previewMutation = usePreviewImport()
  const commitMutation = useCommitImport()

  async function onFile(nextFile) {
    setFile(nextFile)
    setPreview(null)
    setResult(null)
    const text = await nextFile.text()
    const parsed = parseCSV(text, { maxRows: 20 })
    setHeaders(parsed.headers)
    setMapping(autoMap(type, parsed.headers))
  }

  function missingRequired() {
    return (REQUIRED_COLUMNS[type] || []).filter((column) => !mapping[column])
  }

  async function runPreview() {
    const missing = missingRequired()
    if (missing.length) {
      toast.error(`Map the required column(s): ${missing.join(', ')}`)
      return
    }
    try {
      const data = await previewMutation.mutateAsync({ file, type, mapping })
      setPreview(data)
      if (data?.mapping) setMapping((current) => ({ ...current, ...data.mapping }))
      setStep(2)
    } catch (error) {
      toast.error(error.message || 'Validation failed')
    }
  }

  async function runCommit() {
    try {
      const data = await commitMutation.mutateAsync({ importId: preview.importId, mapping })
      setResult(data)
      setStep(3)
      toast.success('Import complete')
    } catch (error) {
      toast.error(error.message || 'Import failed')
    }
  }

  function reset() {
    setStep(0)
    setFile(null)
    setHeaders([])
    setMapping({})
    setPreview(null)
    setResult(null)
  }

  const validRows = (preview?.summary?.create ?? 0) + (preview?.summary?.update ?? 0)

  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Bulk import"
        description="Upload products, variants or stock levels from a CSV. Nothing is written until you commit."
      />

      <WizardSteps steps={STEPS} current={step} />

      {step === 0 ? (
        <StepUpload type={type} onTypeChange={(next) => { setType(next); setMapping(autoMap(next, headers)) }} file={file} onFile={onFile} />
      ) : null}

      {step === 1 ? (
        <StepMapping type={type} headers={headers} mapping={mapping} onChange={setMapping} />
      ) : null}

      {step === 2 ? <StepPreview preview={preview} loading={previewMutation.isPending} /> : null}

      {step === 3 ? <StepResult result={result} type={type} onReset={reset} /> : null}

      <div className={styles.wizardActions}>
        {step > 0 && step < 3 ? (
          <Button variant="ghost" onClick={() => setStep(step - 1)}>
            Back
          </Button>
        ) : null}
        {step === 0 ? (
          <Button variant="primary" disabled={!file} onClick={() => setStep(1)}>
            Continue to mapping
          </Button>
        ) : null}
        {step === 1 ? (
          <Button variant="primary" loading={previewMutation.isPending} onClick={runPreview}>
            Validate file
          </Button>
        ) : null}
        {step === 2 ? (
          <Button
            variant="primary"
            loading={commitMutation.isPending}
            disabled={!preview || validRows === 0}
            onClick={runCommit}
          >
            Commit {validRows} row(s)
          </Button>
        ) : null}
      </div>

      <div style={{ height: 'var(--space-6)' }} />
      <ImportHistory />
    </>
  )
}
