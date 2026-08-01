import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import cn from '@/lib/cn';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Button from '@/components/ui/Button';
import Checkbox from '@/components/ui/Checkbox';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/Icon';
import Input from '@/components/ui/Input';
import RadioGroup from '@/components/ui/RadioGroup';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';
import Textarea from '@/components/ui/Textarea';
import OrderSummary from '@/components/cart/OrderSummary';
import { useAuth } from '@/context/AuthContext';
import { useCartState } from '@/context/CartContext';
import {
  useAddresses,
  useCompleteCheckout,
  useCreateAddress,
  useCreateCheckoutSession,
  usePaymentMethods,
  useSetShippingMethod,
  useShippingOptions,
} from '@/lib/queries';
import { INDIAN_STATES } from '@/lib/constants';
import { formatINR } from '@/lib/money';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const addressSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name.'),
  lastName: z.string().trim().min(1, 'Enter a last name.'),
  line1: z.string().trim().min(4, 'Enter the street address.'),
  line2: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().min(2, 'Enter the city.'),
  state: z.string().trim().min(2, 'Select the state.'),
  postalCode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code.'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,}$/, 'Enter a contact number for the courier.'),
});

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').email('That does not look like an email address.'),
  shippingAddress: addressSchema,
  shippingOptionId: z.string().min(1, 'Choose a delivery method.'),
  paymentMethod: z.string().min(1, 'Choose a payment method.'),
  notes: z.string().trim().max(400, 'Please keep delivery notes under 400 characters.').optional().or(z.literal('')),
  saveAddress: z.boolean().optional(),
});

const PAYMENT_COPY = {
  cod: {
    label: 'Cash on delivery',
    description: 'Pay the courier when your parcel arrives. Available everywhere we deliver in India.',
  },
  razorpay: {
    label: 'Card, UPI & netbanking',
    description: 'Coming soon — our payment gateway is being enabled. Choose cash on delivery for now.',
  },
};

function Step({ index, title, summary, open, complete, onToggle, children }) {
  return (
    <section className={styles.step}>
      <button
        type="button"
        className={styles.stepHeader}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`checkout-step-${index}`}
      >
        <span className={cn(styles.stepIndex, complete && styles.stepIndexDone)} aria-hidden="true">
          {complete ? <Icon name="check" size={13} strokeWidth={2} /> : index}
        </span>
        <span className={styles.stepTitle}>{title}</span>
        {!open && summary ? <span className={styles.stepSummary}>{summary}</span> : null}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} />
      </button>
      <div className={styles.stepBody} id={`checkout-step-${index}`} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

export default function Checkout() {
  useSeo({ title: 'Checkout', noIndex: true });
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cart, items, isLoading } = useCartState();
  const { data: addresses = [] } = useAddresses();
  const { data: shippingOptions = [], isLoading: loadingShipping } = useShippingOptions();
  const { data: paymentMethods = [] } = usePaymentMethods();
  const setShippingMethod = useSetShippingMethod();
  const createAddress = useCreateAddress();
  const createSession = useCreateCheckoutSession();
  const completeCheckout = useCompleteCheckout();

  const [openStep, setOpenStep] = useState(1);
  const [submitError, setSubmitError] = useState('');

  const defaultAddress = useMemo(
    () => addresses.find((address) => address.isDefault) ?? addresses[0] ?? null,
    [addresses],
  );

  const form = useForm({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: {
      email: user?.email ?? '',
      shippingAddress: {
        firstName: user?.firstName ?? '',
        lastName: user?.lastName ?? '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        postalCode: '',
        phone: user?.phone ?? '',
      },
      shippingOptionId: '',
      paymentMethod: 'cod',
      notes: '',
      saveAddress: true,
    },
  });

  const { register, handleSubmit, setValue, watch, trigger, formState } = form;
  const values = watch();

  /* Prefill from the customer's default address once it loads. */
  useEffect(() => {
    if (!defaultAddress) return;
    setValue('shippingAddress', {
      firstName: defaultAddress.firstName || user?.firstName || '',
      lastName: defaultAddress.lastName || user?.lastName || '',
      line1: defaultAddress.line1 || '',
      line2: defaultAddress.line2 || '',
      city: defaultAddress.city || '',
      state: defaultAddress.state || '',
      postalCode: defaultAddress.postalCode || '',
      phone: defaultAddress.phone || user?.phone || '',
    });
  }, [defaultAddress, setValue, user]);

  useEffect(() => {
    if (user?.email) setValue('email', user.email);
  }, [user, setValue]);

  /* Select the first shipping option as soon as they arrive. */
  useEffect(() => {
    if (shippingOptions.length && !values.shippingOptionId) {
      setValue('shippingOptionId', shippingOptions[0].id);
      setShippingMethod.mutate(shippingOptions[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shippingOptions]);

  const enabledPayments = paymentMethods.length
    ? paymentMethods
    : [
        { id: 'cod', enabled: true },
        { id: 'razorpay', enabled: false },
      ];

  async function advance(step) {
    if (step === 1) {
      const ok = await trigger('email');
      if (!ok) return;
      setOpenStep(2);
    }
    if (step === 2) {
      const ok = await trigger(['shippingAddress', 'shippingOptionId']);
      if (!ok) return;
      setOpenStep(3);
    }
  }

  async function onSubmit(formValues) {
    setSubmitError('');
    try {
      const session = await createSession.mutateAsync({
        email: formValues.email,
        shippingAddress: { ...formValues.shippingAddress, country: 'IN' },
        shippingOptionId: formValues.shippingOptionId,
        notes: formValues.notes || undefined,
      });

      const checkoutId = session?.checkoutId ?? session?.id;
      if (!checkoutId) throw new Error('The checkout session could not be started.');

      const result = await completeCheckout.mutateAsync({
        checkoutId,
        paymentMethod: formValues.paymentMethod,
      });

      const order = result?.order ?? result;
      if (!order?.orderNumber) throw new Error('The order was created but no order number came back.');

      // Optionally keep this address for next time — never block the confirmation on it.
      const alreadySaved = addresses.some(
        (address) =>
          address.line1?.trim().toLowerCase() === formValues.shippingAddress.line1.trim().toLowerCase() &&
          address.postalCode === formValues.shippingAddress.postalCode,
      );
      if (formValues.saveAddress && !alreadySaved) {
        createAddress
          .mutateAsync({
            ...formValues.shippingAddress,
            country: 'IN',
            label: 'Shipping address',
            isDefault: addresses.length === 0,
          })
          .catch(() => {});
      }

      toast.success('Order placed. Thank you.');
      navigate(`/checkout/success/${order.orderNumber}`, { replace: true, state: { order } });
    } catch (error) {
      setSubmitError(error?.message || 'We could not place your order. Please try again.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  if (isLoading) return <Spinner center size="lg" label="Loading checkout" />;

  if (!items.length) {
    return (
      <div className={`${styles.page} ${styles.pad}`}>
        <EmptyState
          icon="bag"
          title="There is nothing to check out"
          description="Your bag is empty. Add a piece and we will hold it while you complete your details."
          actions={<Button to="/shop">Browse the collection</Button>}
        />
      </div>
    );
  }

  const addressSummary = values.shippingAddress?.line1
    ? `${values.shippingAddress.line1}, ${values.shippingAddress.city} ${values.shippingAddress.postalCode}`
    : '';
  const selectedShipping = shippingOptions.find((option) => option.id === values.shippingOptionId);
  const isPlacing = createSession.isPending || completeCheckout.isPending || formState.isSubmitting;

  return (
    <div className={styles.page}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Your bag', href: '/cart' }, { label: 'Checkout' }]} />

      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Checkout</h1>
        <p className={styles.pageLead}>
          Three short steps. Nothing is charged until your parcel arrives — cash on delivery is available
          across India.
        </p>
      </header>

      {submitError ? (
        <div className={styles.authAlert} role="alert" aria-live="assertive" style={{ marginBottom: 'var(--space-5)' }}>
          <Icon name="alert" size={18} />
          <span>{submitError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className={`${styles.checkoutLayout} ${styles.padBottom}`}>
        <div>
          <Step
            index={1}
            title="Contact"
            open={openStep === 1}
            complete={Boolean(values.email) && !formState.errors.email}
            summary={values.email}
            onToggle={() => setOpenStep(openStep === 1 ? 0 : 1)}
          >
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              required
              hint="Order confirmation and tracking are sent here."
              error={formState.errors.email?.message}
              {...register('email')}
            />
            <div>
              <Button onClick={() => advance(1)}>Continue to shipping</Button>
            </div>
          </Step>

          <Step
            index={2}
            title="Shipping"
            open={openStep === 2}
            complete={Boolean(addressSummary && values.shippingOptionId) && !formState.errors.shippingAddress}
            summary={addressSummary}
            onToggle={() => setOpenStep(openStep === 2 ? 0 : 2)}
          >
            <div className={cn(styles.fieldRow, styles.fieldRow2)}>
              <Input
                label="First name"
                autoComplete="given-name"
                required
                error={formState.errors.shippingAddress?.firstName?.message}
                {...register('shippingAddress.firstName')}
              />
              <Input
                label="Last name"
                autoComplete="family-name"
                required
                error={formState.errors.shippingAddress?.lastName?.message}
                {...register('shippingAddress.lastName')}
              />
            </div>
            <Input
              label="Address"
              autoComplete="address-line1"
              placeholder="Flat, building, street"
              required
              error={formState.errors.shippingAddress?.line1?.message}
              {...register('shippingAddress.line1')}
            />
            <Input
              label="Apartment, landmark (optional)"
              autoComplete="address-line2"
              error={formState.errors.shippingAddress?.line2?.message}
              {...register('shippingAddress.line2')}
            />
            <div className={cn(styles.fieldRow, styles.fieldRow3)}>
              <Input
                label="City"
                autoComplete="address-level2"
                required
                error={formState.errors.shippingAddress?.city?.message}
                {...register('shippingAddress.city')}
              />
              <Select
                label="State"
                required
                placeholder="Select a state"
                options={INDIAN_STATES.map((state) => ({ value: state, label: state }))}
                error={formState.errors.shippingAddress?.state?.message}
                {...register('shippingAddress.state')}
              />
              <Input
                label="PIN code"
                inputMode="numeric"
                autoComplete="postal-code"
                required
                error={formState.errors.shippingAddress?.postalCode?.message}
                {...register('shippingAddress.postalCode')}
              />
            </div>
            <Input
              label="Phone"
              type="tel"
              autoComplete="tel"
              required
              hint="The courier will call this number before delivery."
              error={formState.errors.shippingAddress?.phone?.message}
              {...register('shippingAddress.phone')}
            />
            <Checkbox label="Save this address to my address book" {...register('saveAddress')} />

            <div>
              <p className={styles.definitionLabel} style={{ marginBottom: 'var(--space-3)' }}>
                Delivery method
              </p>
              {loadingShipping ? (
                <Spinner size="sm" label="Loading delivery options" />
              ) : shippingOptions.length ? (
                <RadioGroup
                  name="shippingOptionId"
                  value={values.shippingOptionId}
                  onChange={(optionId) => {
                    setValue('shippingOptionId', optionId, { shouldValidate: true });
                    setShippingMethod.mutate(optionId);
                  }}
                  error={formState.errors.shippingOptionId?.message}
                  options={shippingOptions.map((option) => ({
                    value: option.id,
                    label: option.name,
                    description: option.estimatedDays
                      ? `${option.description ? `${option.description} · ` : ''}${option.estimatedDays}`
                      : option.description,
                    meta: option.amount > 0 ? formatINR(option.amount) : 'Complimentary',
                  }))}
                />
              ) : (
                <p className="dyd-small dyd-muted">
                  Delivery options will be confirmed by our client team once your order is placed.
                </p>
              )}
            </div>

            <Textarea
              label="Delivery notes (optional)"
              placeholder="Gate code, preferred delivery window, anything the courier should know."
              maxLength={400}
              value={values.notes}
              error={formState.errors.notes?.message}
              {...register('notes')}
            />

            <div>
              <Button onClick={() => advance(2)}>Continue to payment</Button>
            </div>
          </Step>

          <Step
            index={3}
            title="Payment"
            open={openStep === 3}
            complete={Boolean(values.paymentMethod)}
            summary={PAYMENT_COPY[values.paymentMethod]?.label}
            onToggle={() => setOpenStep(openStep === 3 ? 0 : 3)}
          >
            <RadioGroup
              name="paymentMethod"
              value={values.paymentMethod}
              onChange={(method) => setValue('paymentMethod', method, { shouldValidate: true })}
              error={formState.errors.paymentMethod?.message}
              options={enabledPayments.map((method) => ({
                value: method.id,
                label: PAYMENT_COPY[method.id]?.label || method.id,
                description: method.enabled
                  ? PAYMENT_COPY[method.id]?.description
                  : `${PAYMENT_COPY[method.id]?.description || ''}`,
                meta: method.enabled ? undefined : 'Coming soon',
                disabled: !method.enabled,
              }))}
            />

            <div className={styles.paymentNote}>
              <Icon name="info" size={16} />
              <span>
                Your parcel is packed by hand and dispatched within two business days. Keep the exact
                amount ready for the courier if you are paying on delivery.
              </span>
            </div>

            <Button type="submit" size="lg" fullWidth loading={isPlacing}>
              Place order · {formatINR(cart.total ?? 0)}
            </Button>
            <p className="dyd-small dyd-muted">
              By placing this order you accept our terms of sale and returns policy.
            </p>
          </Step>
        </div>

        <div className={styles.checkoutAside}>
          <OrderSummary cart={cart} title="Your order" showItems showProgress={false} />
          {selectedShipping ? (
            <p className="dyd-small dyd-muted">
              {selectedShipping.name}
              {selectedShipping.estimatedDays ? ` · ${selectedShipping.estimatedDays}` : ''}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
}
