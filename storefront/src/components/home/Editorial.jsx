import cn from '@/lib/cn';
import Button from '@/components/ui/Button';
import ScrollReveal from '@/components/ui/ScrollReveal';
import styles from './sections.module.css';

export default function Editorial({ data = {} }) {
  const { eyebrow, title, body, image, imageAlt, cta, reverse } = data;

  return (
    <section className={styles.section}>
      <ScrollReveal className={cn(styles.editorial, reverse && styles.editorialReverse)}>
        <div className={styles.editorialMedia}>
          {image ? (
            <img src={image} alt={imageAlt || ''} loading="lazy" decoding="async" />
          ) : (
            <span className={styles.editorialPlaceholder}>Dayedes</span>
          )}
        </div>
        <div className={styles.editorialBody}>
          {eyebrow ? <p className="dyd-eyebrow dyd-muted">{eyebrow}</p> : null}
          {title ? <h2 className={styles.editorialTitle}>{title}</h2> : null}
          {body ? <p className={styles.editorialText}>{body}</p> : null}
          {cta ? (
            <div>
              <Button to={cta.href} variant="secondary">
                {cta.label}
              </Button>
            </div>
          ) : null}
        </div>
      </ScrollReveal>
    </section>
  );
}
