import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Textarea from '@/components/ui/Textarea';
import { useAuth } from '@/context/AuthContext';
import { useContentPage, useStoreSettings, useSubmitContact } from '@/lib/queries';
import { FALLBACK_PAGES, FALLBACK_SETTINGS } from '@/lib/fallbackContent';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const SUBJECTS = [
  'An order I have placed',
  'Sizing and fit advice',
  'Returns or exchanges',
  'Account access',
  'Stockist or press enquiry',
  'Something else',
];

const schema = z.object({
  name: z.string().trim().min(2, 'Tell us your name.'),
  email: z.string().trim().min(1, 'Enter your email address.').email('That does not look like an email address.'),
  subject: z.string().trim().min(1, 'Choose a subject.'),
  orderNumber: z.string().trim().max(24, 'That order number looks too long.').optional().or(z.literal('')),
  message: z
    .string()
    .trim()
    .min(20, 'A sentence or two helps us answer properly.')
    .max(1500, 'Please keep your message under 1500 characters.'),
});

export default function Contact() {
  const { user } = useAuth();
  const { data: page } = useContentPage('contact');
  const { data: settingsData } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(settingsData || {}) };
  const fallback = FALLBACK_PAGES.contact;
  const submitContact = useSubmitContact();
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState('');

  useSeo({
    title: page?.seo?.title || page?.title || fallback.title,
    description: page?.seo?.description || fallback.seo.description,
  });

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user ? `${user.firstName} ${user.lastName}`.trim() : '',
      email: user?.email ?? '',
      subject: '',
      orderNumber: '',
      message: '',
    },
  });

  const message = watch('message');

  async function onSubmit(values) {
    setFormError('');
    try {
      await submitContact.mutateAsync({
        name: values.name,
        email: values.email,
        subject: values.subject,
        message: values.message,
        orderNumber: values.orderNumber || undefined,
      });
      setSent(true);
      reset({ name: values.name, email: values.email, subject: '', orderNumber: '', message: '' });
    } catch (error) {
      const fields = error?.fieldErrors ?? {};
      const handled = Object.keys(fields).length > 0;
      Object.entries(fields).forEach(([field, fieldMessage]) => setError(field, { message: fieldMessage }));
      if (!handled) setFormError(error?.message || 'We could not send your message. Please try again.');
    }
  }

  return (
    <div className={styles.page}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Contact' }]} />

      <header className={styles.pageHeader}>
        <p className="dyd-eyebrow dyd-muted">Client care</p>
        <h1 className={styles.pageTitle}>{page?.title || fallback.title}</h1>
        <p className={styles.pageLead}>{page?.body || fallback.body}</p>
      </header>

      <div className={`${styles.contactLayout} ${styles.padBottom}`}>
        <section className={styles.card}>
          {sent ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className={styles.authNotice}>
                <Icon name="check" size={18} />
                <span>Message received</span>
              </div>
              <h2 className={styles.cardTitle}>Thank you — we will be in touch</h2>
              <p className="dyd-small dyd-muted">
                A member of the client team reads every message. Expect a reply within one business
                day, Monday to Saturday.
              </p>
              <div className={styles.orderActions}>
                <Button variant="secondary" onClick={() => setSent(false)}>
                  Send another message
                </Button>
                <Button to="/shop">Back to the collection</Button>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Send us a message</h2>
              </div>

              {formError ? (
                <div className={styles.authAlert} role="alert" aria-live="assertive" style={{ marginBottom: 'var(--space-4)' }}>
                  <Icon name="alert" size={18} />
                  <span>{formError}</span>
                </div>
              ) : null}

              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
              >
                <Input
                  label="Your name"
                  autoComplete="name"
                  required
                  error={errors.name?.message}
                  {...register('name')}
                />
                <Input
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  required
                  error={errors.email?.message}
                  {...register('email')}
                />
                <Select
                  label="Subject"
                  required
                  placeholder="What is this about?"
                  options={SUBJECTS.map((subject) => ({ value: subject, label: subject }))}
                  error={errors.subject?.message}
                  {...register('subject')}
                />
                <Input
                  label="Order number (optional)"
                  placeholder="DYD-100042"
                  error={errors.orderNumber?.message}
                  {...register('orderNumber')}
                />
                <Textarea
                  label="Message"
                  required
                  maxLength={1500}
                  value={message}
                  placeholder="Tell us what you need — the more detail, the better we can help."
                  error={errors.message?.message}
                  {...register('message')}
                />
                <div>
                  <Button type="submit" size="lg" loading={isSubmitting}>
                    Send message
                  </Button>
                </div>
              </form>
            </>
          )}
        </section>

        <aside className={styles.contactDetails}>
          <div className={styles.card}>
            <p className={styles.contactRowLabel}>Email</p>
            <p className={styles.definitionValue}>
              <a href={`mailto:${settings.supportEmail}`} style={{ textDecoration: 'underline' }}>
                {settings.supportEmail}
              </a>
            </p>

            {settings.supportPhone ? (
              <>
                <p className={styles.contactRowLabel} style={{ marginTop: 'var(--space-5)' }}>
                  Telephone
                </p>
                <p className={styles.definitionValue}>
                  <a href={`tel:${settings.supportPhone.replace(/\s/g, '')}`} style={{ textDecoration: 'underline' }}>
                    {settings.supportPhone}
                  </a>
                </p>
              </>
            ) : null}

            <p className={styles.contactRowLabel} style={{ marginTop: 'var(--space-5)' }}>
              Hours
            </p>
            <p className={styles.definitionValue}>Monday to Saturday, 10am–7pm IST</p>

            {settings.addressLines?.length ? (
              <>
                <p className={styles.contactRowLabel} style={{ marginTop: 'var(--space-5)' }}>
                  The atelier
                </p>
                <address className={styles.infoCardBody}>
                  {settings.addressLines.map((line) => (
                    <span key={line}>
                      {line}
                      <br />
                    </span>
                  ))}
                </address>
              </>
            ) : null}
          </div>

          <div className={styles.card}>
            <p className={styles.contactRowLabel}>Faster answers</p>
            <p className="dyd-small dyd-muted" style={{ marginTop: 'var(--space-3)' }}>
              Sizing, delivery timelines and returns are answered in detail on our FAQ and shipping
              pages.
            </p>
            <div className={styles.orderActions} style={{ marginTop: 'var(--space-4)' }}>
              <Button to="/faq" variant="secondary" size="sm">
                Read the FAQ
              </Button>
              <Button to="/shipping-info" variant="ghost" size="sm">
                Shipping & returns
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
