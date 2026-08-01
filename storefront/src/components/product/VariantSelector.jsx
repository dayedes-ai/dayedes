import cn from '@/lib/cn';
import { colorToHex } from '@/lib/constants';
import styles from './product.module.css';

const isColourOption = (name) => /colou?r/i.test(name);

/**
 * Drives selection across `product.options[]` and resolves it to a real variant.
 * A value is disabled when no variant matching the rest of the selection has stock.
 */
export default function VariantSelector({ product, selection = {}, onChange, onOpenSizeGuide }) {
  const options = product?.options ?? [];
  const variants = product?.variants ?? [];
  if (!options.length) return null;

  function variantsFor(optionName, value) {
    return variants.filter((variant) => {
      if (variant.options?.[optionName] !== value) return false;
      return Object.entries(selection).every(([key, selected]) => {
        if (key === optionName || !selected) return true;
        return variant.options?.[key] === selected;
      });
    });
  }

  function isAvailable(optionName, value) {
    const matches = variantsFor(optionName, value);
    if (!matches.length) return false;
    return matches.some((variant) => variant.inventoryQuantity > 0 || variant.allowBackorder);
  }

  return (
    <div className={styles.variants}>
      {options.map((option) => {
        const colour = isColourOption(option.name);
        const selected = selection[option.name];

        return (
          <div className={styles.optionRow} key={option.name}>
            <div className={styles.optionHead}>
              <span className={styles.optionName} id={`option-${option.name}`}>
                {option.name}
                {selected ? <span className={styles.optionValue}>{` · ${selected}`}</span> : null}
              </span>
              {!colour && onOpenSizeGuide ? (
                <button type="button" className={styles.optionLink} onClick={onOpenSizeGuide}>
                  Size guide
                </button>
              ) : null}
            </div>

            <div
              className={colour ? styles.swatchRowLarge : styles.valueRow}
              role="radiogroup"
              aria-labelledby={`option-${option.name}`}
            >
              {option.values.map((value) => {
                const available = isAvailable(option.name, value);
                const active = selected === value;

                if (colour) {
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={!available}
                      className={cn(
                        styles.swatchBtn,
                        active && styles.swatchBtnActive,
                        !available && styles.swatchBtnDisabled,
                      )}
                      onClick={() => onChange?.(option.name, value)}
                      title={available ? value : `${value} — sold out`}
                    >
                      <span className={styles.swatchLarge} style={{ background: colorToHex(value) }} />
                      {value}
                    </button>
                  );
                }

                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={!available}
                    className={cn(
                      styles.valueChip,
                      active && styles.valueChipActive,
                      !available && styles.valueChipDisabled,
                    )}
                    onClick={() => onChange?.(option.name, value)}
                    title={available ? value : `${value} — sold out`}
                  >
                    {value}
                    {!available ? <span className="dyd-visually-hidden"> (sold out)</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Finds the variant matching a complete option selection. */
export function findVariant(product, selection) {
  const options = product?.options ?? [];
  if (!options.length) return product?.variants?.[0] ?? null;
  const complete = options.every((option) => selection[option.name]);
  if (!complete) return null;
  return (
    (product.variants ?? []).find((variant) =>
      options.every((option) => variant.options?.[option.name] === selection[option.name]),
    ) ?? null
  );
}

/** Sensible default selection: first in-stock variant. */
export function defaultSelection(product) {
  const options = product?.options ?? [];
  if (!options.length) return {};
  const inStock =
    (product.variants ?? []).find((variant) => variant.inventoryQuantity > 0 || variant.allowBackorder) ??
    product.variants?.[0];
  if (!inStock) return {};
  const selection = {};
  options.forEach((option) => {
    selection[option.name] = inStock.options?.[option.name] ?? option.values[0];
  });
  return selection;
}
