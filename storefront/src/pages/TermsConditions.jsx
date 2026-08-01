import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Spinner from '@/components/ui/Spinner';
import { useContentPage } from '@/lib/queries';
import { FALLBACK_PAGES } from '@/lib/fallbackContent';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function TermsConditions() {
  const { data, isLoading } = useContentPage('terms-conditions');
  const fallback = FALLBACK_PAGES['terms-conditions'];
  const title = data?.title || fallback.title;
  const body = data?.body || fallback.body;

  useSeo({
    title: data?.seo?.title || title,
    description: data?.seo?.description || fallback.seo.description,
  });

  if (isLoading) return <Spinner center size="lg" label="Loading" />;

  return (
    <div className={styles.pageNarrow}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: title }]} />
      <header className={styles.pageHeader}>
        <p className="dyd-eyebrow dyd-muted">Legal</p>
        <h1 className={styles.pageTitle}>{title}</h1>
      </header>
      <div className={`dyd-prose ${styles.padBottom}`} dangerouslySetInnerHTML={{ __html: body }} />
    </div>
  );
}
