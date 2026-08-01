import { useMemo, useState } from 'react';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Accordion from '@/components/ui/Accordion';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/Icon';
import Skeleton from '@/components/ui/Skeleton';
import { useContentPage, useFaqs } from '@/lib/queries';
import { FALLBACK_FAQS, FALLBACK_PAGES } from '@/lib/fallbackContent';
import { useSeo } from '@/lib/seo';
import styles from './pages.module.css';

export default function Faq() {
  const { data: faqs, isLoading } = useFaqs();
  const { data: page } = useContentPage('faq');
  const fallback = FALLBACK_PAGES.faq;
  const [term, setTerm] = useState('');

  useSeo({
    title: page?.seo?.title || page?.title || fallback.title,
    description: page?.seo?.description || fallback.seo.description,
  });

  const items = faqs?.length ? faqs : FALLBACK_FAQS;

  const groups = useMemo(() => {
    const query = term.trim().toLowerCase();
    const filtered = query
      ? items.filter(
          (item) =>
            item.question.toLowerCase().includes(query) || item.answer.toLowerCase().includes(query),
        )
      : items;

    const map = new Map();
    [...filtered]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .forEach((item) => {
        const key = item.category || 'General';
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(item);
      });
    return [...map.entries()];
  }, [items, term]);

  const total = groups.reduce((count, [, group]) => count + group.length, 0);

  return (
    <div className={styles.pageNarrow}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'FAQ' }]} />

      <header className={styles.pageHeader}>
        <p className="dyd-eyebrow dyd-muted">Client care</p>
        <h1 className={styles.pageTitle}>{page?.title || fallback.title}</h1>
        <p className={styles.pageLead}>{page?.body || fallback.body}</p>
      </header>

      <div className={styles.faqSearch}>
        <label htmlFor="faq-search" className="dyd-visually-hidden">
          Search the FAQ
        </label>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <input
            id="faq-search"
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search — sizing, returns, delivery…"
            style={{
              flex: 1,
              minHeight: 48,
              padding: 'var(--space-3) var(--space-4)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--color-surface)',
            }}
          />
          <Icon name="search" size={18} />
        </div>
        {term ? (
          <p className="dyd-small dyd-muted" style={{ marginTop: 'var(--space-3)' }} aria-live="polite">
            {total} {total === 1 ? 'answer' : 'answers'} for “{term}”
          </p>
        ) : null}
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} height={54} />
          ))}
        </div>
      ) : !groups.length ? (
        <EmptyState
          icon="search"
          title="No answers match that"
          description="Try a different word, or write to the client team — a person will reply within one business day."
          actions={
            <>
              <Button variant="secondary" onClick={() => setTerm('')}>
                Clear search
              </Button>
              <Button to="/contact">Contact us</Button>
            </>
          }
        />
      ) : (
        groups.map(([category, group]) => (
          <section className={styles.faqGroup} key={category}>
            <h2 className={styles.faqGroupTitle}>{category}</h2>
            <Accordion
              items={group.map((item) => ({
                id: String(item.id),
                title: item.question,
                content: <p>{item.answer}</p>,
              }))}
              defaultOpenIds={term ? group.map((item) => String(item.id)) : []}
            />
          </section>
        ))
      )}

      <div className={`${styles.faqContact} ${styles.padBottom}`}>
        <div>
          <h2 className="dyd-h3">Still have a question?</h2>
          <p className="dyd-small dyd-muted" style={{ marginTop: 'var(--space-2)' }}>
            Write to the client team — we answer every message ourselves, usually the same day.
          </p>
        </div>
        <Button to="/contact">Contact us</Button>
      </div>
    </div>
  );
}
