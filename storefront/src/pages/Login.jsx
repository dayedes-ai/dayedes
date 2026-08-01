import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Icon from '@/components/ui/Icon';
import { useAuth } from '@/context/AuthContext';
import { useSeo } from '@/lib/seo';
import { USER_STATUS } from '@/lib/constants';
import styles from './pages.module.css';

const schema = z.object({
  email: z.string().min(1, 'Enter your email address.').email('That does not look like an email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export default function Login() {
  useSeo({ title: 'Sign in', description: 'Sign in to your Dayedes account.', noIndex: true });
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  async function onSubmit(values) {
    setFormError('');
    try {
      const user = await login(values);
      if (user?.status === USER_STATUS.PENDING) {
        navigate('/register/pending', { replace: true });
        return;
      }
      if (user?.status === USER_STATUS.REJECTED || user?.status === USER_STATUS.SUSPENDED) {
        navigate('/account-unavailable', { replace: true });
        return;
      }
      navigate(params.get('next') || '/', { replace: true });
    } catch (error) {
      const fields = error?.fieldErrors ?? {};
      Object.entries(fields).forEach(([field, message]) => {
        if (field in schema.shape) setError(field, { message });
      });
      if (!Object.keys(fields).length) {
        setFormError(error?.message || 'We could not sign you in. Check your details and try again.');
      }
    }
  }

  return (
    <div className={styles.authCard}>
      <div>
        <h1 className={styles.authTitle}>Welcome back</h1>
        <p className={styles.authLead} style={{ marginTop: 'var(--space-3)' }}>
          Sign in to view the collection, your orders and saved pieces.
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
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          error={errors.password?.message}
          {...register('password')}
        />
        <div className={styles.authMeta}>
          <Link to="/forgot-password" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>
            Forgotten your password?
          </Link>
        </div>
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          Sign in
        </Button>
      </form>

      <p className={styles.authFooter}>
        New to Dayedes? <Link to="/register">Request access</Link> — every account is reviewed by our
        client team before the collection opens.
      </p>
    </div>
  );
}
