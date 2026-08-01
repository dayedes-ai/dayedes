import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Icon from '@/components/ui/Icon';
import { useForgotPassword } from '@/lib/queries';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').email('That does not look like an email address.'),
});

export default function ForgotPassword() {
  useSeo({ title: 'Reset your password', noIndex: true });
  const [sentTo, setSentTo] = useState('');
  const forgotPassword = useForgotPassword();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  async function onSubmit(values) {
    try {
      await forgotPassword.mutateAsync(values);
    } catch {
      /* the endpoint always answers 200; never reveal whether an address exists */
    }
    setSentTo(values.email);
  }

  if (sentTo) {
    return (
      <div className={styles.authCard}>
        <div className={styles.authNotice}>
          <Icon name="mail" size={18} />
          <span>Check your inbox</span>
        </div>
        <h1 className={styles.authTitle}>Reset link on its way</h1>
        <p className={styles.authLead}>
          If <strong>{sentTo}</strong> matches a Dayedes account, a password reset link is in your inbox.
          It is valid for one hour. Check spam if it has not arrived within a few minutes.
        </p>
        <div className={styles.statusActions}>
          <Button to="/login">Back to sign in</Button>
          <Button variant="ghost" onClick={() => setSentTo('')}>
            Use a different address
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.authCard}>
      <div>
        <h1 className={styles.authTitle}>Reset your password</h1>
        <p className={styles.authLead} style={{ marginTop: 'var(--space-3)' }}>
          Enter the email address on your account and we will send you a link to set a new password.
        </p>
      </div>

      <form className={styles.authForm} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          Send reset link
        </Button>
      </form>

      <p className={styles.authFooter}>
        Remembered it? <Link to="/login">Back to sign in</Link>
      </p>
    </div>
  );
}
