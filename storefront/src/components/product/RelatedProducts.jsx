import SectionHeading from '@/components/ui/SectionHeading';
import ProductGrid from './ProductGrid';
import { useRelatedProducts } from '@/lib/queries';

export default function RelatedProducts({ slug, title = 'You may also like', eyebrow = 'More from the collection' }) {
  const { data, isLoading, isError } = useRelatedProducts(slug);
  const products = data ?? [];

  if (isError || (!isLoading && !products.length)) return null;

  return (
    <section aria-label={title}>
      <SectionHeading eyebrow={eyebrow} title={title} />
      <ProductGrid products={products} loading={isLoading} skeletonCount={4} variant="compact" />
    </section>
  );
}
