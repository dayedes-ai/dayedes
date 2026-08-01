import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import AccountShell from '@/components/account/AccountShell';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';
import Skeleton from '@/components/ui/Skeleton';
import cn from '@/lib/cn';
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useSetDefaultAddress,
  useUpdateAddress,
} from '@/lib/queries';
import { INDIAN_STATES } from '@/lib/constants';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const schema = z.object({
  label: z.string().trim().max(40, 'Keep the label short.').optional().or(z.literal('')),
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

const EMPTY = {
  label: '',
  firstName: '',
  lastName: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  phone: '',
};

export default function AccountAddresses() {
  useSeo({ title: 'Address book', noIndex: true });
  const { data: addresses = [], isLoading, isError, error, refetch } = useAddresses();
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const deleteAddress = useDeleteAddress();
  const setDefault = useSetDefaultAddress();

  const [editing, setEditing] = useState(null); // null | 'new' | address

  const form = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (editing && editing !== 'new') {
      form.reset({ ...EMPTY, ...editing });
    } else if (editing === 'new') {
      form.reset(EMPTY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  async function onSubmit(values) {
    const payload = { ...values, country: 'IN' };
    try {
      if (editing === 'new') {
        await createAddress.mutateAsync(payload);
        toast.success('Address saved.');
      } else {
        await updateAddress.mutateAsync({ id: editing.id, ...payload });
        toast.success('Address updated.');
      }
      setEditing(null);
    } catch (submitError) {
      const fields = submitError?.fieldErrors ?? {};
      const handled = Object.keys(fields).length > 0;
      Object.entries(fields).forEach(([field, message]) => form.setError(field, { message }));
      if (!handled) toast.error(submitError?.message || 'We could not save that address.');
    }
  }

  async function onDelete(address) {
    try {
      await deleteAddress.mutateAsync(address.id);
      toast.success('Address removed.');
    } catch (deleteError) {
      toast.error(deleteError?.message || 'We could not remove that address.');
    }
  }

  return (
    <AccountShell
      title="Address book"
      lead="Where we send your parcels. The default address is pre-filled at checkout."
      breadcrumb="Addresses"
      actions={<Button size="sm" onClick={() => setEditing('new')}>Add an address</Button>}
    >
      {isLoading ? (
        <div className={styles.addressGrid}>
          <Skeleton height={180} />
          <Skeleton height={180} />
        </div>
      ) : isError ? (
        <ErrorState title="We could not load your addresses" error={error} onRetry={refetch} />
      ) : !addresses.length ? (
        <EmptyState
          icon="pin"
          title="No addresses saved"
          description="Add an address now and checkout becomes a two-tap affair."
          actions={<Button onClick={() => setEditing('new')}>Add your first address</Button>}
        />
      ) : (
        <div className={styles.addressGrid}>
          {addresses.map((address) => (
            <article
              className={cn(styles.addressCard, address.isDefault && styles.addressCardDefault)}
              key={address.id}
            >
              <div className={styles.cardHeader} style={{ marginBottom: 0 }}>
                <strong>{address.label || 'Address'}</strong>
                {address.isDefault ? <Badge tone="accent">Default</Badge> : null}
              </div>
              <address className={styles.addressBody}>
                {[
                  `${address.firstName} ${address.lastName}`.trim(),
                  address.line1,
                  address.line2,
                  `${address.city} ${address.postalCode}`.trim(),
                  address.state,
                  address.phone,
                ]
                  .filter(Boolean)
                  .map((line) => (
                    <span key={line}>
                      {line}
                      <br />
                    </span>
                  ))}
              </address>
              <div className={styles.addressActions}>
                <Button variant="link" onClick={() => setEditing(address)}>
                  Edit
                </Button>
                {!address.isDefault ? (
                  <Button variant="link" onClick={() => setDefault.mutate(address.id)}>
                    Make default
                  </Button>
                ) : null}
                <Button variant="link" onClick={() => onDelete(address)}>
                  Remove
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add an address' : 'Edit address'}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              onClick={form.handleSubmit(onSubmit)}
              loading={createAddress.isPending || updateAddress.isPending}
            >
              Save address
            </Button>
          </>
        }
      >
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            label="Label"
            placeholder="Home, studio, mother's place…"
            error={form.formState.errors.label?.message}
            {...form.register('label')}
          />
          <div className={cn(styles.fieldRow, styles.fieldRow2)}>
            <Input
              label="First name"
              autoComplete="given-name"
              required
              error={form.formState.errors.firstName?.message}
              {...form.register('firstName')}
            />
            <Input
              label="Last name"
              autoComplete="family-name"
              required
              error={form.formState.errors.lastName?.message}
              {...form.register('lastName')}
            />
          </div>
          <Input
            label="Address"
            autoComplete="address-line1"
            required
            error={form.formState.errors.line1?.message}
            {...form.register('line1')}
          />
          <Input
            label="Apartment, landmark (optional)"
            autoComplete="address-line2"
            error={form.formState.errors.line2?.message}
            {...form.register('line2')}
          />
          <div className={cn(styles.fieldRow, styles.fieldRow3)}>
            <Input
              label="City"
              autoComplete="address-level2"
              required
              error={form.formState.errors.city?.message}
              {...form.register('city')}
            />
            <Select
              label="State"
              required
              placeholder="Select a state"
              options={INDIAN_STATES.map((state) => ({ value: state, label: state }))}
              error={form.formState.errors.state?.message}
              {...form.register('state')}
            />
            <Input
              label="PIN code"
              inputMode="numeric"
              autoComplete="postal-code"
              required
              error={form.formState.errors.postalCode?.message}
              {...form.register('postalCode')}
            />
          </div>
          <Input
            label="Phone"
            type="tel"
            autoComplete="tel"
            required
            error={form.formState.errors.phone?.message}
            {...form.register('phone')}
          />
        </form>
      </Modal>
    </AccountShell>
  );
}
