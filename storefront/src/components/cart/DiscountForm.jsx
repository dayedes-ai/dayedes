import { useState } from 'react';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useCartState } from '@/context/CartContext';
import styles from './cart.module.css';

export default function DiscountForm() {
  const { cart, applyDiscount, removeDiscount, isApplyingDiscount } = useCartState();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const applied = cart?.discount;

  async function onSubmit(event) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Enter a discount code.');
      return;
    }
    setError('');
    const ok = await applyDiscount(trimmed);
    if (ok) setCode('');
    else setError('That code is not valid for this bag.');
  }

  if (applied) {
    return (
      <div className={styles.discountApplied}>
        <span>
          <strong>{applied.code}</strong> applied
          {applied.description ? ` — ${applied.description}` : ''}
        </span>
        <Button variant="link" onClick={() => removeDiscount()} disabled={isApplyingDiscount}>
          Remove
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className={styles.discountForm}>
        <label htmlFor="discount-code" className="dyd-visually-hidden">
          Discount code
        </label>
        <input
          id="discount-code"
          className={styles.discountInput}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Discount code"
          autoComplete="off"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? 'discount-error' : undefined}
        />
        <Button type="submit" variant="secondary" size="sm" loading={isApplyingDiscount}>
          <Icon name="check" size={14} />
          Apply
        </Button>
      </div>
      {error ? (
        <p className={styles.discountError} id="discount-error" role="alert" aria-live="polite">
          {error}
        </p>
      ) : null}
    </form>
  );
}
