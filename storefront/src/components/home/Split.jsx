import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import ScrollReveal from '@/components/ui/ScrollReveal';
import styles from './sections.module.css';

export default function Split({ data = {} }) {
  const { eyebrow, title, body, bullets = [], cta } = data;

  return (
    <ScrollReveal as="section" className={styles.split}>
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
      {bullets.length ? (
        <ul className={styles.bulletList}>
          {bullets.map((bullet) => (
            <li className={styles.bullet} key={bullet}>
              <Icon name="check" size={16} className={styles.bulletIcon} />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </ScrollReveal>
  );
}
