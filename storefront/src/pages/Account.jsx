import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import AccountShell from '@/components/account/AccountShell';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import Icon from '@/components/ui/Icon';
import cn from '@/lib/cn';
import { useAuth } from '@/context/AuthContext';
import { useChangePassword, useOrders, useUpdateProfile } from '@/lib/queries';
import { formatINR } from '@/lib/money';
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from '@/lib/constants';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const profileSchema = z.object({
  firstName: z.string().trim().min(2, 'Enter your first name.'),
  lastName: z.string().trim().min(1, 'Enter your last name.'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,}$/, 'Enter a valid contact number.')
    .or(z.literal('')),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[A-Za-z]/, 'Include at least one letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Both passwords must match.',
  });

export default function Account() {
  useSeo({ title: 'Your account', noIndex: true });
  const { user } = useAuth();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();
  const { data: ordersData } = useOrders({ limit: 3 });
  const recentOrders = ordersData?.items ?? [];
  const [passwordMessage, setPasswordMessage] = useState('');

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      phone: user?.phone ?? '',
    },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        firstName: user.firstName ?? '',
        lastName: user.lastName ?? '',
        phone: user.phone ?? '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function onProfileSubmit(values) {
    try {
      await updateProfile.mutateAsync(values);
      toast.success('Your details have been updated.');
    } catch (error) {
      toast.error(error?.message || 'We could not save those changes.');
    }
  }

  async function onPasswordSubmit(values) {
    setPasswordMessage('');
    try {
      await changePassword.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      setPasswordMessage('Your password has been updated.');
      toast.success('Password updated.');
    } catch (error) {
      passwordForm.setError('currentPassword', {
        message: error?.message || 'That password was not accepted.',
      });
    }
  }

  return (
    <AccountShell
      title="Your account"
      lead="Your details, your orders and where we send them."
      breadcrumb="Profile"
    >
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Account details</h2>
          <Badge tone="success">Approved client</Badge>
        </div>

        <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} noValidate>
          <div className={cn(styles.fieldRow, styles.fieldRow2)} style={{ marginBottom: 'var(--space-4)' }}>
            <Input
              label="First name"
              autoComplete="given-name"
              required
              error={profileForm.formState.errors.firstName?.message}
              {...profileForm.register('firstName')}
            />
            <Input
              label="Last name"
              autoComplete="family-name"
              required
              error={profileForm.formState.errors.lastName?.message}
              {...profileForm.register('lastName')}
            />
          </div>
          <div className={cn(styles.fieldRow, styles.fieldRow2)} style={{ marginBottom: 'var(--space-5)' }}>
            <Input
              label="Phone"
              type="tel"
              autoComplete="tel"
              error={profileForm.formState.errors.phone?.message}
              {...profileForm.register('phone')}
            />
            <Input label="Email address" value={user?.email ?? ''} disabled readOnly
              hint="Write to us to change the address on your account." />
          </div>
          <Button type="submit" loading={updateProfile.isPending}>
            Save changes
          </Button>
        </form>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Password</h2>
        </div>
        {passwordMessage ? (
          <p className="dyd-small" style={{ color: 'var(--color-success)', marginBottom: 'var(--space-4)' }} role="status">
            {passwordMessage}
          </p>
        ) : null}
        <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} noValidate>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', marginBottom: 'var(--space-5)' }}>
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              required
              error={passwordForm.formState.errors.currentPassword?.message}
              {...passwordForm.register('currentPassword')}
            />
            <div className={cn(styles.fieldRow, styles.fieldRow2)}>
              <Input
                label="New password"
                type="password"
                autoComplete="new-password"
                required
                error={passwordForm.formState.errors.newPassword?.message}
                {...passwordForm.register('newPassword')}
              />
              <Input
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                required
                error={passwordForm.formState.errors.confirmPassword?.message}
                {...passwordForm.register('confirmPassword')}
              />
            </div>
          </div>
          <Button type="submit" variant="secondary" loading={changePassword.isPending}>
            Update password
          </Button>
        </form>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Recent orders</h2>
          <Button to="/account/orders" variant="link">
            View all orders
          </Button>
        </div>
        {recentOrders.length ? (
          recentOrders.map((order) => (
            <div className={styles.itemRow} key={order.id}>
              <Icon name="package" size={22} />
              <div>
                <p className={styles.orderNumber}>{order.orderNumber}</p>
                <p className={styles.itemMeta}>
                  {new Date(order.placedAt || order.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  · {order.items?.length ?? 0} {order.items?.length === 1 ? 'piece' : 'pieces'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                <Badge tone={ORDER_STATUS_TONE[order.status] || 'neutral'}>
                  {ORDER_STATUS_LABELS[order.status] || order.status}
                </Badge>
                <span className={styles.itemPrice}>{formatINR(order.total)}</span>
              </div>
            </div>
          ))
        ) : (
          <p className="dyd-small dyd-muted">
            No orders yet. When you place one it will appear here with live tracking.
          </p>
        )}
      </section>
    </AccountShell>
  );
}
