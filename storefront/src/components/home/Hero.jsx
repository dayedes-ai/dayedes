import cn from '@/lib/cn';
import Button from '@/components/ui/Button';
import styles from './sections.module.css';

export default function Hero({ data = {} }) {
  const { eyebrow, title, body, image, primaryCta, secondaryCta, align = 'left' } = data;
  const hasImage = Boolean(image);

  return (
    <section className={styles.hero}>
      {hasImage ? (
        <div className={styles.heroMedia}>
          <img src={image} alt={data.imageAlt || ''} />
          <div className={styles.heroScrim} />
        </div>
      ) : null}
      <div className={styles.heroInner}>
        <div
          className={cn(
            styles.heroContent,
            align === 'center' && styles.heroCenter,
            hasImage && styles.heroOnImage,
          )}
        >
          {eyebrow ? <p className={cn('dyd-eyebrow', styles.heroEyebrow)}>{eyebrow}</p> : null}
          {title ? <h1 className={styles.heroTitle}>{title}</h1> : null}
          {body ? <p className={styles.heroBody}>{body}</p> : null}
          {primaryCta || secondaryCta ? (
            <div className={styles.heroActions}>
              {primaryCta ? (
                <Button to={primaryCta.href} variant={hasImage ? 'inverse' : 'primary'} size="lg">
                  {primaryCta.label}
                </Button>
              ) : null}
              {secondaryCta ? (
                <Button to={secondaryCta.href} variant="secondary" size="lg">
                  {secondaryCta.label}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
