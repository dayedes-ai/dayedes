import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Icon from '@/components/ui/Icon';
import { useResetPassword } from '@/lib/queries';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const schema = z
  .object({
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[A-Za-z]/, 'Include at least one letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Both passwords must match.',
  });

export default function ResetPassword() {
  useSeo({ title: 'Set a new password', noIndex: true });
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [formError, setFormError] = useState('');
  const resetPassword = useResetPassword();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirmPassword: '' } });

  async function onSubmit(values) {
    setFormError('');
    try {
      await resetPassword.mutateAsync({ token, password: values.password });
      toast.success('Your password has been updated.');
      navigate('/login', { replace: true });
    } catch (error) {
      setFormError(
        error?.message || 'That reset link is no longer valid. Request a new one and try again.',
      );
    }
  }

  if (!token) {
    return (
      <div className={styles.authCard}>
        <div className={styles.authAlert} role="alert">
          <Icon name="alert" size={18} />
          <span>This reset link is incomplete.</span>
        </div>
        <h1 className={styles.authTitle}>Link not valid</h1>
        <p className={styles.authLead}>
          Reset links expire after an hour and can only be used once. Request a fresh one and we will
          send it straight away.
        </p>
        <Button to="/forgot-password">Request a new link</Button>
      </div>
    );
  }

  return (
    <div className={styles.authCard}>
      <div>
        <h1 className={styles.authTitle}>Set a new password</h1>
        <p className={styles.authLead} style={{ marginTop: 'var(--space-3)' }}>
          Choose something you have not used elsewhere. You will be signed out of other sessions.
        </p>
      </div>

      {formError ? (
        <div className={styles.authAlert} role="alert" aria-live="assertive">
          <Icon name="alert" size={18} />
          <span>{formError}</span>
        </div>
      ) : null}

      <form className={styles.authForm} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          required
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          Update password
        </Button>
      </form>

      <p className={styles.authFooter}>
        <Link to="/login">Back to sign in</Link>
      </p>
    </div>
  );
}
