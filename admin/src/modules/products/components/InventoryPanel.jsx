import { Card, Switch } from '@/components'
import { formatNumber } from '@/lib/format'
import styles from '../products.module.css'

/** Per-variant stock levels, thresholds and backorder policy. */
export default function InventoryPanel({ variants = [], onChange }) {
  function update(index, patch) {
    onChange(variants.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)))
  }

  const total = variants.reduce((sum, v) => sum + (v.inventoryQuantity || 0), 0)

  return (
    <Card title="Inventory" subtitle={`${formatNumber(total)} units across ${variants.length} variant(s)`}>
      {variants.length ? (
        <div className={styles.variantScroll}>
          <table className={styles.variantGrid}>
            <thead>
              <tr>
                <th>Variant</th>
                <th>SKU</th>
                <th style={{ width: 110 }}>On hand</th>
                <th style={{ width: 130 }}>Low-stock at</th>
                <th style={{ width: 160 }}>Backorder</th>
              </tr>
            </thead>
            <tbody>
              {variants.map((variant, index) => (
                <tr key={variant.id || `inv-${index}`}>
                  <td>{variant.title || '—'}</td>
                  <td>{variant.sku || '—'}</td>
                  <td>
                    <input
                      className={`${styles.cellInput} ${styles.numericCell}`}
                      type="number"
                      min="0"
                      value={variant.inventoryQuantity ?? 0}
                      aria-label={`On hand for ${variant.title || index + 1}`}
                      onChange={(event) =>
                        update(index, { inventoryQuantity: Number(event.target.value) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={`${styles.cellInput} ${styles.numericCell}`}
                      type="number"
                      min="0"
                      value={variant.lowStockThreshold ?? 0}
                      aria-label={`Low stock threshold for ${variant.title || index + 1}`}
                      onChange={(event) =>
                        update(index, { lowStockThreshold: Number(event.target.value) })
                      }
                    />
                  </td>
                  <td>
                    <Switch
                      checked={!!variant.allowBackorder}
                      label="Allow"
                      onChange={(event) => update(index, { allowBackorder: event.target.checked })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.counter}>Create variants first — stock is tracked per variant.</p>
      )}
    </Card>
  )
}
