import { Link } from 'react-router-dom';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useAuth } from '@/context/AuthContext';
import { useStoreSettings } from '@/lib/queries';
import { FALLBACK_SETTINGS } from '@/lib/fallbackContent';
import { useSeo } from '@/lib/seo';
import { USER_STATUS } from '@/lib/constants';
import styles from './pages.module.css';

export default function Blocked() {
  useSeo({ title: 'Account unavailable', noIndex: true });
  const { user, blockedReason, logout } = useAuth();
  const { data } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(data || {}) };

  const suspended = user?.status === USER_STATUS.SUSPENDED;

  return (
    <div className={styles.statusCard}>
      <div className={styles.authNotice}>
        <Icon name="info" size={18} />
        <span>{suspended ? 'Account paused' : 'Access not granted'}</span>
      </div>

      <div>
        <h1 className={styles.authTitle}>
          {suspended ? 'Your account is paused' : 'We could not open your account'}
        </h1>
        <p className={styles.authLead} style={{ marginTop: 'var(--space-4)' }}>
          {suspended
            ? 'Access to the collection is on hold for now. This is usually administrative — an unresolved order, a delivery issue, or a detail we need to confirm — and it is almost always quick to sort out.'
            : 'After reading your request, our client team was not able to open access at this time. That is not a judgement on you; our runs are small and we open accounts as capacity allows.'}
        </p>
      </div>

      {blockedReason ? (
        <div className={styles.statusPanel}>
          <p className={styles.definitionLabel}>What we noted</p>
          <p className={styles.definitionValue}>{blockedReason}</p>
        </div>
      ) : null}

      <div className={styles.statusPanel}>
        <p className={styles.definitionLabel}>What happens next</p>
        <p className={styles.definitionValue}>
          Write to us and we will look at it again personally. Most cases are resolved in a single
          exchange — a missing detail, a second address, or simply a note about what you are looking for.
        </p>
        <p className={styles.definitionLabel} style={{ marginTop: 'var(--space-5)' }}>
          Talk to a person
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
      </div>

      <div className={styles.statusActions}>
        <Button to="/contact">Contact the client team</Button>
        <Button onClick={() => logout()} variant="ghost">
          <Icon name="logout" size={15} />
          Sign out
        </Button>
      </div>

      <p className={styles.authFooter}>
        Our <Link to="/terms-conditions">terms of access</Link> explain how accounts are reviewed.
      </p>
    </div>
  );
}
