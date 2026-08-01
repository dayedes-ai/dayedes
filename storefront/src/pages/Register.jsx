import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Textarea from '@/components/ui/Textarea';
import Checkbox from '@/components/ui/Checkbox';
import Icon from '@/components/ui/Icon';
import cn from '@/lib/cn';
import { useAuth } from '@/context/AuthContext';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const accountSchema = z
  .object({
    firstName: z.string().trim().min(2, 'Enter your first name.'),
    lastName: z.string().trim().min(1, 'Enter your last name.'),
    email: z.string().trim().min(1, 'Enter your email address.').email('That does not look like an email address.'),
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[A-Za-z]/, 'Include at least one letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Both passwords must match.',
  });

const detailsSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(8, 'Enter a contact number we can reach you on.')
    .regex(/^[0-9+\-\s()]+$/, 'Use digits, spaces and + only.'),
  company: z.string().trim().optional().or(z.literal('')),
  reason: z
    .string()
    .trim()
    .min(30, 'Tell us a little more — at least a sentence or two.')
    .max(800, 'Please keep this under 800 characters.'),
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: 'Please accept the terms to continue.' }),
  }),
});

function StepIndicator({ step }) {
  return (
    <div className={styles.steps} aria-label={`Step ${step} of 2`}>
      <span className={cn(styles.stepChip, step >= 1 && styles.stepChipActive)}>
        <span className={cn(styles.stepBullet, step >= 1 && styles.stepBulletActive)}>1</span>
        Account
      </span>
      <span className={styles.stepRule} aria-hidden="true" />
      <span className={cn(styles.stepChip, step >= 2 && styles.stepChipActive)}>
        <span className={cn(styles.stepBullet, step >= 2 && styles.stepBulletActive)}>2</span>
        About you
      </span>
    </div>
  );
}

export default function Register() {
  useSeo({
    title: 'Request access',
    description: 'Request a Dayedes account. Every request is reviewed by our client team.',
    noIndex: true,
  });
  const { register: registerUser } = useAuth();
  const [step, setStep] = useState(1);
  const [account, setAccount] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const [formError, setFormError] = useState('');

  const accountForm = useForm({
    resolver: zodResolver(accountSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '', confirmPassword: '' },
  });

  const detailsForm = useForm({
    resolver: zodResolver(detailsSchema),
    defaultValues: { phone: '', company: '', reason: '', acceptTerms: false },
  });

  const reasonValue = detailsForm.watch('reason');

  function onAccountSubmit(values) {
    setAccount(values);
    setStep(2);
    window.scrollTo({ top: 0 });
  }

  async function onDetailsSubmit(values) {
    setFormError('');
    try {
      const result = await registerUser({
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        password: account.password,
        phone: values.phone,
        company: values.company || undefined,
        reason: values.reason,
      });
      setSubmitted({ email: account.email, message: result?.message });
    } catch (error) {
      const fields = error?.fieldErrors ?? {};
      let handled = false;
      Object.entries(fields).forEach(([field, message]) => {
        if (['phone', 'company', 'reason'].includes(field)) {
          detailsForm.setError(field, { message });
          handled = true;
        }
        if (['firstName', 'lastName', 'email', 'password'].includes(field)) {
          accountForm.setError(field, { message });
          setStep(1);
          handled = true;
        }
      });
      if (!handled) {
        setFormError(error?.message || 'We could not submit your request. Please try again.');
      }
    }
  }

  if (submitted) {
    return (
      <div className={cn(styles.authCard, styles.authCardWide)}>
        <div className={styles.authNotice}>
          <Icon name="check" size={18} />
          <span>Request received</span>
        </div>
        <h1 className={styles.authTitle}>Thank you — a person will read this</h1>
        <p className={styles.authLead}>
          {submitted.message ||
            `We have your request for ${submitted.email}. Every Dayedes account is reviewed by a member of our client team — not an algorithm — so that we know who is buying from a run of forty pieces.`}
        </p>

        <div className={styles.statusPanel}>
          <ol className={styles.statusList}>
            <li className={styles.statusItem}>
              <span className={styles.statusIndex}>1</span>
              <span>
                <span className={styles.statusItemTitle}>We read your request</span>
                <span className={styles.statusItemBody}>
                  Usually within one business day, Monday to Saturday, 10am–7pm IST.
                </span>
              </span>
            </li>
            <li className={styles.statusItem}>
              <span className={styles.statusIndex}>2</span>
              <span>
                <span className={styles.statusItemTitle}>You receive an email</span>
                <span className={styles.statusItemBody}>
                  Sent to {submitted.email} the moment your account is opened.
                </span>
              </span>
            </li>
            <li className={styles.statusItem}>
              <span className={styles.statusIndex}>3</span>
              <span>
                <span className={styles.statusItemTitle}>The collection opens</span>
                <span className={styles.statusItemBody}>
                  Sign in and the full collection, restock alerts and atelier access are yours.
                </span>
              </span>
            </li>
          </ol>
        </div>

        <div className={styles.statusActions}>
          <Button to="/login">Go to sign in</Button>
          <Button to="/contact" variant="secondary">
            Contact the client team
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(styles.authCard, styles.authCardWide)}>
      <StepIndicator step={step} />

      <div>
        <h1 className={styles.authTitle}>{step === 1 ? 'Request access' : 'A little about you'}</h1>
        <p className={styles.authLead} style={{ marginTop: 'var(--space-3)' }}>
          {step === 1
            ? 'The Dayedes storefront is private. Start with your details — it takes a minute.'
            : 'This is what our client team reads when reviewing your request. Be as brief or as detailed as you like.'}
        </p>
      </div>

      {formError ? (
        <div className={styles.authAlert} role="alert" aria-live="assertive">
          <Icon name="alert" size={18} />
          <span>{formError}</span>
        </div>
      ) : null}

      {step === 1 ? (
        <form className={styles.authForm} onSubmit={accountForm.handleSubmit(onAccountSubmit)} noValidate>
          <div className={cn(styles.fieldRow, styles.fieldRow2)}>
            <Input
              label="First name"
              autoComplete="given-name"
              required
              error={accountForm.formState.errors.firstName?.message}
              {...accountForm.register('firstName')}
            />
            <Input
              label="Last name"
              autoComplete="family-name"
              required
              error={accountForm.formState.errors.lastName?.message}
              {...accountForm.register('lastName')}
            />
          </div>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            error={accountForm.formState.errors.email?.message}
            {...accountForm.register('email')}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters, with a letter and a number."
            required
            error={accountForm.formState.errors.password?.message}
            {...accountForm.register('password')}
          />
          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            required
            error={accountForm.formState.errors.confirmPassword?.message}
            {...accountForm.register('confirmPassword')}
          />
          <Button type="submit" size="lg" fullWidth>
            Continue
          </Button>
        </form>
      ) : (
        <form className={styles.authForm} onSubmit={detailsForm.handleSubmit(onDetailsSubmit)} noValidate>
          <Input
            label="Contact number"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            required
            error={detailsForm.formState.errors.phone?.message}
            {...detailsForm.register('phone')}
          />
          <Input
            label="Company or boutique"
            autoComplete="organization"
            hint="Optional — helpful if you are buying for a store or styling clients."
            error={detailsForm.formState.errors.company?.message}
            {...detailsForm.register('company')}
          />
          <Textarea
            label="Why would you like access?"
            placeholder="Tell us how you found Dayedes and what you are looking for — personal wardrobe, styling, stocking the collection…"
            required
            maxLength={800}
            value={reasonValue}
            error={detailsForm.formState.errors.reason?.message}
            {...detailsForm.register('reason')}
          />
          <Checkbox
            label={
              <>
                I have read and accept the{' '}
                <Link to="/terms-conditions" style={{ textDecoration: 'underline' }}>
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link to="/privacy-policy" style={{ textDecoration: 'underline' }}>
                  Privacy Policy
                </Link>
                .
              </>
            }
            error={detailsForm.formState.errors.acceptTerms?.message}
            {...detailsForm.register('acceptTerms')}
          />
          <div className={styles.authMeta}>
            <Button variant="link" onClick={() => setStep(1)}>
              ← Back to account details
            </Button>
          </div>
          <Button type="submit" size="lg" fullWidth loading={detailsForm.formState.isSubmitting}>
            Submit request
          </Button>
        </form>
      )}

      <p className={styles.authFooter}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </div>
  );
}
