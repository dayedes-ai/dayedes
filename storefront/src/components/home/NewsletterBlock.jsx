import { useState } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { useSubmitContact } from '@/lib/queries';
import styles from './sections.module.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NewsletterBlock({ data = {} }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const subscribe = useSubmitContact();

  async function onSubmit(event) {
    event.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    try {
      await subscribe.mutateAsync({
        name: 'Newsletter subscriber',
        email: email.trim(),
        subject: 'Newsletter subscription',
        message: `Please add ${email.trim()} to the Dayedes collection notes list.`,
      });
      toast.success('You are on the list.');
      setEmail('');
    } catch (submissionError) {
      toast.error(submissionError?.message || 'We could not sign you up just now.');
    }
  }

  return (
    <section className={styles.newsletterBlock}>
      <div className={styles.newsletterInner}>
        {data.eyebrow ? <p className="dyd-eyebrow dyd-muted">{data.eyebrow}</p> : null}
        <h2 className="dyd-h2">{data.title || 'Collection notes, twice a season'}</h2>
        {data.body ? <p className="dyd-muted">{data.body}</p> : null}
        <form className={styles.newsletterForm} onSubmit={onSubmit} noValidate>
          <label htmlFor="section-newsletter" className="dyd-visually-hidden">
            Email address
          </label>
          <input
            id="section-newsletter"
            type="email"
            className={styles.newsletterField}
            placeholder="you@example.com"
            value={email}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby="section-newsletter-error"
          />
          <Button type="submit" loading={subscribe.isPending}>
            Subscribe
          </Button>
        </form>
        <p className="dyd-small dyd-muted" id="section-newsletter-error" aria-live="polite">
          {error || 'Two letters a season. Unsubscribe in one click.'}
        </p>
      </div>
    </section>
  );
}
