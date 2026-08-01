import { useState } from 'react'
import toast from 'react-hot-toast'
import { Button, Card, Checkbox, Input, MoneyInput } from '@/components'
import { PlusIcon, TrashIcon } from '@/icons'
import { formatINR } from '@/lib/format'
import styles from '../products.module.css'

function cartesian(options) {
  return options.reduce(
    (acc, option) =>
      acc.flatMap((combo) => (option.values.length ? option.values : ['']).map((value) => ({ ...combo, [option.name]: value }))),
    [{}],
  )
}

function signature(optionValues) {
  return Object.entries(optionValues || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}:${value}`)
    .join('|')
}

/**
 * Option definitions -> auto-generated variant matrix -> inline editable grid
 * with bulk price / quantity edits across the selected rows.
 */
export default function VariantsPanel({ options = [], variants = [], onChange, skuPrefix = 'DYD' }) {
  const [selected, setSelected] = useState([])
  const [bulkPrice, setBulkPrice] = useState(null)
  const [bulkQty, setBulkQty] = useState('')

  function setOptions(next) {
    onChange({ options: next, variants })
  }

  function setVariants(next) {
    onChange({ options, variants: next })
  }

  function updateVariant(index, patch) {
    setVariants(variants.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)))
  }

  function generate() {
    const usable = options.filter((option) => option.name && option.values.length)
    if (!usable.length) {
      toast.error('Add at least one option with values first')
      return
    }
    const combos = cartesian(usable)
    const existing = new Map(variants.map((variant) => [signature(variant.options), variant]))
    const next = combos.map((combo, index) => {
      const key = signature(combo)
      const previous = existing.get(key)
      const title = Object.values(combo).filter(Boolean).join(' / ')
      if (previous) return { ...previous, options: combo, title }
      return {
        id: undefined,
        sku: `${skuPrefix}-${Object.values(combo).map((v) => String(v).slice(0, 3).toUpperCase()).join('-')}-${index + 1}`,
        title,
        options: combo,
        price: variants[0]?.price ?? 0,
        compareAtPrice: variants[0]?.compareAtPrice ?? null,
        inventoryQuantity: 0,
        lowStockThreshold: 3,
        allowBackorder: false,
        weightGrams: variants[0]?.weightGrams ?? 0,
        barcode: '',
      }
    })
    setVariants(next)
    toast.success(`${next.length} variant(s) generated`)
  }

  function applyBulk() {
    if (!selected.length) return
    setVariants(
      variants.map((variant, index) => {
        if (!selected.includes(index)) return variant
        const patch = {}
        if (bulkPrice !== null && bulkPrice !== undefined) patch.price = bulkPrice
        if (bulkQty !== '') patch.inventoryQuantity = Number(bulkQty)
        return { ...variant, ...patch }
      }),
    )
    toast.success(`${selected.length} variant(s) updated`)
    setBulkPrice(null)
    setBulkQty('')
  }

  const allSelected = variants.length > 0 && selected.length === variants.length

  return (
    <>
      <Card
        title="Options"
        subtitle="Define the axes (Size, Colour…) then generate the variant matrix."
        actions={
          <Button
            size="sm"
            onClick={() => setOptions([...options, { name: '', values: [] }])}
          >
            <PlusIcon size={14} />
            Add option
          </Button>
        }
      >
        {options.length ? (
          options.map((option, index) => (
            <div className={styles.optionRow} key={`option-${index}`}>
              <Input
                label="Option name"
                placeholder="Size"
                value={option.name}
                onChange={(event) =>
                  setOptions(options.map((o, i) => (i === index ? { ...o, name: event.target.value } : o)))
                }
              />
              <Input
                label="Values"
                hint="Comma separated — e.g. XS, S, M, L"
                value={option.values.join(', ')}
                onChange={(event) =>
                  setOptions(
                    options.map((o, i) =>
                      i === index
                        ? {
                            ...o,
                            values: event.target.value
                              .split(',')
                              .map((value) => value.trim())
                              .filter(Boolean),
                          }
                        : o,
                    ),
                  )
                }
              />
              <Button
                variant="danger-ghost"
                iconOnly
                aria-label={`Remove option ${index + 1}`}
                onClick={() => setOptions(options.filter((_, i) => i !== index))}
              >
                <TrashIcon size={15} />
              </Button>
            </div>
          ))
        ) : (
          <p className={styles.counter}>No options yet. A product with no options gets a single variant.</p>
        )}
        <Button variant="secondary" onClick={generate}>
          Generate variant matrix
        </Button>
      </Card>

      <Card
        title="Variants"
        subtitle={`${variants.length} variant(s)`}
        actions={
          <Button
            size="sm"
            onClick={() =>
              setVariants([
                ...variants,
                {
                  sku: `${skuPrefix}-${variants.length + 1}`,
                  title: 'Default',
                  options: {},
                  price: 0,
                  compareAtPrice: null,
                  inventoryQuantity: 0,
                  lowStockThreshold: 3,
                  allowBackorder: false,
                  weightGrams: 0,
                  barcode: '',
                },
              ])
            }
          >
            <PlusIcon size={14} />
            Add variant
          </Button>
        }
      >
        {selected.length ? (
          <div className={styles.bulkRow}>
            <strong>{selected.length} selected</strong>
            <MoneyInput label="Set price" value={bulkPrice} onChange={setBulkPrice} />
            <Input
              label="Set quantity"
              type="number"
              min="0"
              value={bulkQty}
              onChange={(event) => setBulkQty(event.target.value)}
            />
            <Button variant="primary" onClick={applyBulk}>
              Apply to selected
            </Button>
            <Button variant="ghost" onClick={() => setSelected([])}>
              Clear
            </Button>
          </div>
        ) : null}

        {variants.length ? (
          <div className={styles.variantScroll}>
            <table className={styles.variantGrid}>
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <Checkbox
                      checked={allSelected}
                      indeterminate={selected.length > 0 && !allSelected}
                      onChange={() => setSelected(allSelected ? [] : variants.map((_, i) => i))}
                      aria-label="Select all variants"
                    />
                  </th>
                  <th>Variant</th>
                  <th>SKU</th>
                  <th style={{ width: 140 }}>Price</th>
                  <th style={{ width: 140 }}>Compare at</th>
                  <th style={{ width: 90 }}>Qty</th>
                  <th style={{ width: 130 }}>Barcode</th>
                  <th style={{ width: 100 }}>Weight (g)</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((variant, index) => (
                  <tr key={variant.id || `variant-${index}`}>
                    <td>
                      <Checkbox
                        checked={selected.includes(index)}
                        onChange={() =>
                          setSelected((prev) =>
                            prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
                          )
                        }
                        aria-label={`Select variant ${variant.title || index + 1}`}
                      />
                    </td>
                    <td>{variant.title || '—'}</td>
                    <td>
                      <input
                        className={styles.cellInput}
                        value={variant.sku || ''}
                        aria-label={`SKU for ${variant.title || index + 1}`}
                        onChange={(event) => updateVariant(index, { sku: event.target.value })}
                      />
                    </td>
                    <td>
                      <MoneyInput
                        value={variant.price}
                        onChange={(price) => updateVariant(index, { price })}
                        aria-label={`Price for ${variant.title || index + 1}`}
                      />
                    </td>
                    <td>
                      <MoneyInput
                        value={variant.compareAtPrice}
                        onChange={(compareAtPrice) => updateVariant(index, { compareAtPrice })}
                        aria-label={`Compare-at price for ${variant.title || index + 1}`}
                      />
                    </td>
                    <td>
                      <input
                        className={`${styles.cellInput} ${styles.numericCell}`}
                        type="number"
                        min="0"
                        value={variant.inventoryQuantity ?? 0}
                        aria-label={`Quantity for ${variant.title || index + 1}`}
                        onChange={(event) =>
                          updateVariant(index, { inventoryQuantity: Number(event.target.value) })
                        }
                      />
                    </td>
                    <td>
                      <input
                        className={styles.cellInput}
                        value={variant.barcode || ''}
                        aria-label={`Barcode for ${variant.title || index + 1}`}
                        onChange={(event) => updateVariant(index, { barcode: event.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className={`${styles.cellInput} ${styles.numericCell}`}
                        type="number"
                        min="0"
                        value={variant.weightGrams ?? 0}
                        aria-label={`Weight for ${variant.title || index + 1}`}
                        onChange={(event) =>
                          updateVariant(index, { weightGrams: Number(event.target.value) })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={styles.counter}>No variants yet — generate the matrix or add one manually.</p>
        )}
        <p className={styles.counter}>
          Total stock value:{' '}
          {formatINR(variants.reduce((sum, v) => sum + (v.price || 0) * (v.inventoryQuantity || 0), 0))}
        </p>
      </Card>
    </>
  )
}
