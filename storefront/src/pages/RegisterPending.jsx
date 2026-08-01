import { Link } from 'react-router-dom';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useAuth } from '@/context/AuthContext';
import { useStoreSettings } from '@/lib/queries';
import { FALLBACK_SETTINGS } from '@/lib/fallbackContent';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const STEPS = [
  {
    title: 'Your request is with the client team',
    body: 'A person reads every application. We check that we can serve you well before opening the collection.',
  },
  {
    title: 'We reply within one business day',
    body: 'Monday to Saturday, 10am–7pm IST. Requests that arrive over the weekend are answered on Monday.',
  },
  {
    title: 'Your account opens by email',
    body: 'You will receive a note the moment access is granted. Sign in again and the full collection is there.',
  },
];

export default function RegisterPending() {
  useSeo({
    title: 'Account under review',
    description: 'Your Dayedes account is being reviewed by our client team.',
    noIndex: true,
  });
  const { user, logout, refresh } = useAuth();
  const { data } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(data || {}) };

  return (
    <div className={styles.statusCard}>
      <div className={styles.authNotice}>
        <Icon name="clock" size={18} />
        <span>Account under review</span>
      </div>

      <div>
        <h1 className={styles.authTitle}>
          {user?.firstName ? `Thank you, ${user.firstName}` : 'Thank you for requesting access'}
        </h1>
        <p className={styles.authLead} style={{ marginTop: 'var(--space-4)' }}>
          {settings.registrationPendingMessage || FALLBACK_SETTINGS.registrationPendingMessage}
        </p>
      </div>

      <div className={styles.statusPanel}>
        <ol className={styles.statusList}>
          {STEPS.map((step, index) => (
            <li className={styles.statusItem} key={step.title}>
              <span className={styles.statusIndex}>{index + 1}</span>
              <span>
                <span className={styles.statusItemTitle}>{step.title}</span>
                <span className={styles.statusItemBody}>{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className={styles.statusPanel}>
        <p className={styles.definitionLabel}>Expected turnaround</p>
        <p className={styles.definitionValue}>
          One business day · Monday to Saturday, 10am–7pm IST
        </p>
        <p className={styles.definitionLabel} style={{ marginTop: 'var(--space-5)' }}>
          Need to reach us sooner?
        </p>
        <p className={styles.definitionValue}>
          <a href={`mailto:${settings.supportEmail}`} style={{ textDecoration: 'underline' }}>
            {settings.supportEmail}
          </a>
          {settings.supportPhone ? (
            <>
              {' · '}
              <a href={`tel:${settings.supportPhone.replace(/\s/g, '')}`} style={{ textDecoration: 'underline' }}>
                {settings.supportPhone}
              </a>
            </>
          ) : null}
        </p>
        {user?.email ? (
          <p className="dyd-small dyd-muted" style={{ marginTop: 'var(--space-4)' }}>
            Quote your registered address, <strong>{user.email}</strong>, and we will find you quickly.
          </p>
        ) : null}
      </div>

      <div className={styles.statusActions}>
        <Button onClick={() => refresh()} variant="secondary">
          <Icon name="refresh" size={15} />
          Check status again
        </Button>
        <Button onClick={() => logout()} variant="ghost">
          <Icon name="logout" size={15} />
          Sign out
        </Button>
      </div>

      <p className={styles.authFooter}>
        While you wait, read <Link to="/privacy-policy">how we handle your data</Link> or the{' '}
        <Link to="/terms-conditions">terms of access</Link>.
      </p>
    </div>
  );
}
