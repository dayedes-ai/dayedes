import Modal from '@/components/ui/Modal';
import { SIZE_GUIDE } from '@/lib/constants';
import styles from './product.module.css';

export default function SizeGuideModal({ open, onClose, sizeGuideKey = 'womens-apparel' }) {
  const guide = SIZE_GUIDE[sizeGuideKey] ?? SIZE_GUIDE['womens-apparel'];

  return (
    <Modal open={open} onClose={onClose} title={`Size guide — ${guide.title}`} size="lg">
      <p className="dyd-small dyd-muted" style={{ marginBottom: 'var(--space-5)' }}>
        {guide.intro}
      </p>
      <div className={styles.sizeTableWrap}>
        <table className={styles.sizeTable}>
          <caption className="dyd-visually-hidden">Body measurements by size</caption>
          <thead>
            <tr>
              {guide.columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {guide.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th key={cell} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={`${row[0]}-${index}`}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className={styles.sizeNotes}>
        {guide.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </Modal>
  );
}
