import SectionHeading from '@/components/ui/SectionHeading';
import styles from './sections.module.css';

export default function Logos({ data = {} }) {
  const items = data.items ?? [];
  if (!items.length) return null;

  return (
    <section className={styles.section}>
      <div className={styles.featured}>
        {data.title ? <SectionHeading eyebrow={data.eyebrow} title={data.title} align="center" /> : null}
        <div className={styles.logos}>
          {items.map((item) =>
            item.image ? (
              <img key={item.label || item.image} src={item.image} alt={item.label || ''} loading="lazy" />
            ) : (
              <span className={styles.logoItem} key={item.label}>
                {item.label}
              </span>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
