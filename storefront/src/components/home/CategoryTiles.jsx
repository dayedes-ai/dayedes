import { Link } from 'react-router-dom';
import SectionHeading from '@/components/ui/SectionHeading';
import ScrollReveal from '@/components/ui/ScrollReveal';
import styles from './sections.module.css';

/** `banner` section type — a row of category / collection tiles. */
export default function CategoryTiles({ data = {} }) {
  const tiles = data.tiles ?? [];
  if (!tiles.length) return null;

  return (
    <section className={styles.section}>
      <div className={styles.featured}>
        <SectionHeading eyebrow={data.eyebrow} title={data.title} />
        <ScrollReveal className={styles.tiles}>
          {tiles.map((tile) => (
            <Link to={tile.href} className={styles.tile} key={tile.href + tile.label}>
              {tile.image ? <img src={tile.image} alt="" loading="lazy" decoding="async" /> : null}
              <span className={styles.tileLabel}>{tile.label}</span>
            </Link>
          ))}
        </ScrollReveal>
      </div>
    </section>
  );
}
