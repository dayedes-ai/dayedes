import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Icon from '@/components/ui/Icon';
import Button from '@/components/ui/Button';
import { useStoreSettings, useSubmitContact } from '@/lib/queries';
import { FALLBACK_SETTINGS } from '@/lib/fallbackContent';
import styles from './layout.module.css';

const SOCIAL_ICONS = {
  instagram: 'instagram',
  facebook: 'facebook',
  pinterest: 'pinterest',
  linkedin: 'linkedin',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Footer() {
  const { data } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(data || {}) };
  const columns = settings.footerColumns?.length
    ? settings.footerColumns
    : FALLBACK_SETTINGS.footerColumns;
  const socials = settings.socials || {};

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const subscribe = useSubmitContact();

  async function onSubscribe(event) {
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
      toast.success('You are on the list. Collection notes twice a season.');
      setEmail('');
    } catch (submissionError) {
      toast.error(submissionError?.message || 'We could not sign you up just now.');
    }
  }

  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerTop}>
          <div className={styles.footerBrand}>
            <img
              src={settings.logoUrl || '/logo-dayedes.png'}
              alt={settings.storeName || 'Dayedes'}
              className={styles.footerLogo}
              width="130"
              height="32"
            />
            {settings.tagline ? <p className={styles.footerTagline}>{settings.tagline}</p> : null}
            {settings.addressLines?.length ? (
              <address className={styles.footerAddress}>
                {settings.addressLines.map((line) => (
                  <span key={line}>
                    {line}
                    <br />
                  </span>
                ))}
              </address>
            ) : null}
            <div className={styles.footerAddress}>
              {settings.supportEmail ? (
                <a href={`mailto:${settings.supportEmail}`} className={styles.footerLink}>
                  {settings.supportEmail}
                </a>
              ) : null}
              {settings.supportPhone ? (
                <>
                  <br />
                  <a href={`tel:${settings.supportPhone.replace(/\s/g, '')}`} className={styles.footerLink}>
                    {settings.supportPhone}
                  </a>
                </>
              ) : null}
            </div>
          </div>

          {columns.slice(0, 4).map((column) => (
            <nav key={column.heading} aria-label={column.heading}>
              <p className={styles.footerColumnHeading}>{column.heading}</p>
              <ul className={styles.footerList}>
                {(column.links || []).map((link) => (
                  <li key={`${column.heading}-${link.href}-${link.label}`}>
                    {link.href?.startsWith('http') ? (
                      <a
                        href={link.href}
                        className={styles.footerLink}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link to={link.href || '/'} className={styles.footerLink}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className={styles.newsletter}>
          <div>
            <h2 className={styles.newsletterTitle}>Collection notes, twice a season</h2>
            <p className={styles.newsletterBody}>
              Early access to new runs, restock alerts and the occasional letter from the atelier.
            </p>
            <div className={styles.socialRow}>
              {Object.entries(socials)
                .filter(([, href]) => Boolean(href))
                .map(([network, href]) => (
                  <a
                    key={network}
                    href={href}
                    className={styles.socialLink}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`Dayedes on ${network}`}
                  >
                    <Icon name={SOCIAL_ICONS[network] || 'arrowRight'} size={18} />
                  </a>
                ))}
            </div>
          </div>

          <div>
            <form className={styles.newsletterForm} onSubmit={onSubscribe} noValidate>
              <label htmlFor="footer-newsletter" className="dyd-visually-hidden">
                Email address
              </label>
              <input
                id="footer-newsletter"
                type="email"
                className={styles.newsletterInput}
                placeholder="you@example.com"
                value={email}
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby="footer-newsletter-note"
              />
              <Button type="submit" variant="inverse" loading={subscribe.isPending}>
                Subscribe
              </Button>
            </form>
            <p className={styles.newsletterNote} id="footer-newsletter-note" aria-live="polite">
              {error || 'No noise, and one click to unsubscribe.'}
            </p>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <span>{settings.copyrightText || FALLBACK_SETTINGS.copyrightText}</span>
          <div className={styles.legalMeta}>
            {settings.legalEntityName ? <span>{settings.legalEntityName}</span> : null}
            {settings.gstin ? <span>GSTIN {settings.gstin}</span> : null}
            {settings.cin ? <span>CIN {settings.cin}</span> : null}
          </div>
          <div className={styles.legalLinks}>
            <Link to="/privacy-policy" className={styles.legalLink}>
              Privacy Policy
            </Link>
            <Link to="/terms-conditions" className={styles.legalLink}>
              Terms &amp; Conditions
            </Link>
            <Link to="/shipping-info" className={styles.legalLink}>
              Shipping &amp; Returns
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
