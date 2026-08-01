import styles from './sections.module.css';

/**
 * Renders CMS HTML. The content is authored by store staff through the admin
 * app, so it is trusted; nothing user-generated reaches this component.
 */
export default function RichText({ data = {} }) {
  const html = data.html || data.body;
  if (!html && !data.title) return null;

  return (
    <section className={styles.section}>
      <div className={styles.richtext}>
        {data.title ? <h2 className={styles.richtextTitle}>{data.title}</h2> : null}
        {html ? (
          <div className="dyd-prose" dangerouslySetInnerHTML={{ __html: html }} />
        ) : null}
      </div>
    </section>
  );
}
