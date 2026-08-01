import Button from '@/components/ui/Button';
import SectionHeading from '@/components/ui/SectionHeading';
import ProductGrid from '@/components/product/ProductGrid';
import { useProducts } from '@/lib/queries';
import { useAuth } from '@/context/AuthContext';
import styles from './sections.module.css';

/**
 * `featured-products` section — the CMS supplies a `query` object which maps
 * straight onto GET /api/products.
 */
export default function FeaturedProducts({ data = {} }) {
  const { isApproved } = useAuth();
  const { eyebrow, title, description, cta, layout = 'grid', query = {} } = data;
  const { data: result, isLoading, isError } = useProducts(
    { limit: 8, ...query },
    { enabled: isApproved },
  );

  const products = result?.items ?? [];
  if (isError || (!isLoading && !products.length)) return null;

  return (
    <section className={styles.section}>
      <div className={styles.featured}>
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          description={description}
          action={
            cta ? (
              <Button to={cta.href} variant="link">
                {cta.label}
              </Button>
            ) : null
          }
        />
        <ProductGrid
          products={products}
          loading={isLoading}
          skeletonCount={layout === 'rail' ? 4 : 8}
          variant={layout === 'rail' ? 'rail' : 'grid'}
        />
      </div>
    </section>
  );
}
