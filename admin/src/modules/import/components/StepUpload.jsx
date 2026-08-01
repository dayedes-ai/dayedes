import { Button, Card, Dropzone, Select } from '@/components'
import { DownloadIcon, FileTextIcon } from '@/icons'
import { formatBytes } from '@/lib/format'
import { IMPORT_TYPES, downloadTemplate } from '../api'
import styles from '../import.module.css'

export default function StepUpload({ type, onTypeChange, file, onFile }) {
  return (
    <Card
      title="1. Choose a file"
      subtitle="Drop a CSV exported from the template, or download the template to start from."
      actions={
        <Button size="sm" onClick={() => downloadTemplate(type)}>
          <DownloadIcon size={14} />
          Download {type} template
        </Button>
      }
    >
      <Select
        label="Import type"
        options={IMPORT_TYPES}
        value={type}
        onChange={(event) => onTypeChange(event.target.value)}
      />
      <div style={{ height: 'var(--space-4)' }} />
      <Dropzone
        onFiles={(accepted) => accepted[0] && onFile(accepted[0])}
        accept={{ 'text/csv': ['.csv'], 'application/vnd.ms-excel': ['.csv'] }}
        multiple={false}
        maxFiles={1}
        title="Drag & drop your CSV here"
        hint="One file · UTF-8 · or click to browse"
        icon={<FileTextIcon size={22} />}
      />
      {file ? (
        <div className={styles.fileRow}>
          <FileTextIcon size={16} />
          <strong>{file.name}</strong>
          <span>{formatBytes(file.size)}</span>
        </div>
      ) : null}
    </Card>
  )
}
