import styles from './sections.module.css';

export default function Quote({ data = {} }) {
  if (!data.quote) return null;
  return (
    <section className={styles.quote}>
      <figure className={styles.quoteInner}>
        <blockquote className={styles.quoteText}>“{data.quote}”</blockquote>
        {data.attribution ? (
          <figcaption className={styles.quoteAttribution}>{data.attribution}</figcaption>
        ) : null}
      </figure>
    </section>
  );
}
