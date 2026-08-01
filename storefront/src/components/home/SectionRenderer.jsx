import Hero from './Hero';
import Editorial from './Editorial';
import Split from './Split';
import Quote from './Quote';
import Logos from './Logos';
import CategoryTiles from './CategoryTiles';
import FeaturedProducts from './FeaturedProducts';
import NewsletterBlock from './NewsletterBlock';
import RichText from './RichText';

const REGISTRY = {
  hero: Hero,
  banner: CategoryTiles,
  'featured-products': FeaturedProducts,
  editorial: Editorial,
  split: Split,
  quote: Quote,
  logos: Logos,
  newsletter: NewsletterBlock,
  richtext: RichText,
};

/** Maps a CMS `sections[]` array onto components. Unknown types are skipped. */
export default function SectionRenderer({ sections = [] }) {
  return (
    <>
      {[...sections]
        .filter((section) => section?.visible !== false)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((section, index) => {
          const Component = REGISTRY[section.type];
          if (!Component) return null;
          return <Component key={section.id || `${section.type}-${index}`} data={section.data || {}} />;
        })}
    </>
  );
}
