import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import SectionHeading from '@/components/ui/SectionHeading';
import { useContentPage, useStoreSettings } from '@/lib/queries';
import { FALLBACK_PAGES, FALLBACK_SETTINGS, RETURNS_POLICY, SHIPPING_ZONES } from '@/lib/fallbackContent';
import { formatINR } from '@/lib/money';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function ShippingInfo() {
  const { data: page } = useContentPage('shipping-info');
  const { data: settingsData } = useStoreSettings();
  const settings = { ...FALLBACK_SETTINGS, ...(settingsData || {}) };
  const fallback = FALLBACK_PAGES['shipping-info'];

  useSeo({
    title: page?.seo?.title || page?.title || fallback.title,
    description: page?.seo?.description || fallback.seo.description,
  });

  return (
    <div className={styles.page}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Shipping & returns' }]} />

      <header className={styles.pageHeader}>
        <p className="dyd-eyebrow dyd-muted">Client care</p>
        <h1 className={styles.pageTitle}>{page?.title || fallback.title}</h1>
        <p className={styles.pageLead}>{page?.body || fallback.body}</p>
      </header>

      <section style={{ marginBottom: 'var(--space-8)' }}>
        <SectionHeading
          eyebrow="Delivery"
          title="Zones and timelines"
          description={`Shipping is complimentary on orders above ${formatINR(settings.freeShippingThreshold ?? 500000)}.`}
        />
        <div className={styles.tableWrap}>
          <table className={styles.dataTable}>
            <caption className="dyd-visually-hidden">Delivery zones, dispatch and charges</caption>
            <thead>
              <tr>
                <th scope="col">Zone</th>
                <th scope="col">Dispatch</th>
                <th scope="col">Delivery</th>
                <th scope="col">Charge</th>
              </tr>
            </thead>
            <tbody>
              {SHIPPING_ZONES.map((zone) => (
                <tr key={zone.zone}>
                  <th scope="row" style={{ fontWeight: 'var(--fw-regular)', textTransform: 'none', letterSpacing: 0, fontSize: 'var(--fs-sm)', color: 'var(--color-text)' }}>
                    {zone.zone}
                  </th>
                  <td>{zone.dispatch}</td>
                  <td>{zone.delivery}</td>
                  <td>{zone.charge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="dyd-small dyd-muted" style={{ marginTop: 'var(--space-4)' }}>
          Timelines are working days from dispatch and exclude public holidays. Every parcel travels
          with a signature-required courier and full tracking.
        </p>
      </section>

      <section style={{ marginBottom: 'var(--space-8)' }}>
        <SectionHeading eyebrow="Returns" title="Fourteen days, no fuss" />
        <div className={styles.policyGrid}>
          {RETURNS_POLICY.map((policy) => (
            <div className={styles.card} key={policy.title}>
              <h3 className={styles.cardTitle} style={{ marginBottom: 'var(--space-3)' }}>
                {policy.title}
              </h3>
              <p className="dyd-small dyd-muted">{policy.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={`${styles.card} ${styles.padBottom}`} style={{ marginBottom: 'var(--space-8)' }}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>How to start a return</h2>
        </div>
        <ol className={styles.statusList}>
          <li className={styles.statusItem}>
            <span className={styles.statusIndex}>1</span>
            <span>
              <span className={styles.statusItemTitle}>Open the order</span>
              <span className={styles.statusItemBody}>
                Go to your account, choose the order and tell us which piece is coming back.
              </span>
            </span>
          </li>
          <li className={styles.statusItem}>
            <span className={styles.statusIndex}>2</span>
            <span>
              <span className={styles.statusItemTitle}>We arrange the pickup</span>
              <span className={styles.statusItemBody}>
                A courier collects from your address within two business days, at no cost to you.
              </span>
            </span>
          </li>
          <li className={styles.statusItem}>
            <span className={styles.statusIndex}>3</span>
            <span>
              <span className={styles.statusItemTitle}>Refund or exchange</span>
              <span className={styles.statusItemBody}>
                Once the piece reaches the atelier and passes inspection, we refund in five to seven
                business days, or send the new size straight out.
              </span>
            </span>
          </li>
        </ol>
        <div className={styles.orderActions} style={{ marginTop: 'var(--space-5)' }}>
          <Button to="/account/orders">Go to your orders</Button>
          <Button to="/contact" variant="secondary">
            <Icon name="mail" size={15} />
            Ask the client team
          </Button>
        </div>
      </section>
    </div>
  );
}
