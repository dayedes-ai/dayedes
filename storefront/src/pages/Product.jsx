import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import Accordion from '@/components/ui/Accordion';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import ErrorState from '@/components/ui/ErrorState';
import Icon from '@/components/ui/Icon';
import PriceDisplay from '@/components/ui/PriceDisplay';
import QuantityStepper from '@/components/ui/QuantityStepper';
import Rating from '@/components/ui/Rating';
import Skeleton from '@/components/ui/Skeleton';
import Gallery from '@/components/product/Gallery';
import RelatedProducts from '@/components/product/RelatedProducts';
import SizeGuideModal from '@/components/product/SizeGuideModal';
import StockNotice from '@/components/product/StockNotice';
import VariantSelector, { defaultSelection, findVariant } from '@/components/product/VariantSelector';
import { useCartState } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useContentPage, useProduct } from '@/lib/queries';
import { buildBreadcrumbJsonLd, buildProductJsonLd, useJsonLd, useSeo } from '@/lib/seo';
import styles from './pages.module.css';

const SHIPPING_COPY = `Dispatched from our Mumbai atelier within two business days. Metro addresses arrive in two to four business days, the rest of India in four to seven. Shipping is complimentary above ₹5,000, otherwise a flat ₹149.

Unworn pieces with tags attached can be returned within fourteen days — request a return from your order page and we will arrange the pickup.`;

function ProductSkeleton() {
  return (
    <div className={styles.pdp}>
      <Skeleton height="min(80vh, 720px)" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Skeleton width="60%" height={34} />
        <Skeleton width="35%" height={20} />
        <Skeleton width="100%" height={90} />
        <Skeleton width="100%" height={48} />
        <Skeleton width="100%" height={48} />
      </div>
    </div>
  );
}

export default function Product() {
  const { slug } = useParams();
  const { data: product, isLoading, isError, error, refetch } = useProduct(slug);
  const { data: shippingPage } = useContentPage('shipping-info');
  const { addItem, isMutating } = useCartState();
  const { has, toggle } = useWishlist();

  const [selection, setSelection] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    if (product) {
      setSelection(defaultSelection(product));
      setQuantity(1);
    }
  }, [product]);

  const variant = useMemo(() => (product ? findVariant(product, selection) : null), [product, selection]);

  const price = variant?.price ?? product?.priceRange?.min ?? 0;
  const compareAtPrice = variant?.compareAtPrice ?? product?.compareAtPrice ?? null;
  const maxQuantity = variant?.inventoryQuantity > 0 ? variant.inventoryQuantity : 99;
  const canBuy = Boolean(variant) && (variant.inventoryQuantity > 0 || variant.allowBackorder);

  useSeo({
    title: product?.seo?.title || product?.title || null,
    description:
      product?.seo?.description ||
      product?.subtitle ||
      (product?.description ? product.description.slice(0, 155) : undefined),
    image: product?.thumbnail || product?.images?.[0]?.url,
  });

  const breadcrumbs = useMemo(
    () =>
      product
        ? [
            { label: 'Home', href: '/' },
            { label: 'Shop', href: '/shop' },
            ...(product.category
              ? [{ label: product.category.name, href: `/shop/${product.category.slug}` }]
              : []),
            { label: product.title },
          ]
        : [],
    [product],
  );

  const productJsonLd = useMemo(() => (product ? buildProductJsonLd(product) : null), [product]);
  const breadcrumbJsonLd = useMemo(
    () => (breadcrumbs.length ? buildBreadcrumbJsonLd(breadcrumbs) : null),
    [breadcrumbs],
  );
  useJsonLd(productJsonLd, 'dyd-product-jsonld');
  useJsonLd(breadcrumbJsonLd, 'dyd-breadcrumb-jsonld');

  if (isLoading) {
    return (
      <div className={`${styles.page} ${styles.pad}`}>
        <ProductSkeleton />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className={`${styles.page} ${styles.pad}`}>
        <ErrorState
          title="We could not find that piece"
          description={
            error?.status === 404
              ? 'This style may have sold through or been archived. Browse the current collection instead.'
              : error?.message
          }
          onRetry={error?.status === 404 ? undefined : refetch}
        />
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-5)' }}>
          <Button to="/shop" variant="secondary">
            Back to the collection
          </Button>
        </div>
      </div>
    );
  }

  const images = product.images?.length
    ? product.images
    : product.thumbnail
      ? [{ url: product.thumbnail, alt: product.title }]
      : [];

  const accordionItems = [
    {
      id: 'description',
      title: 'Description',
      content: <p className={styles.pdpDescription}>{product.description || product.subtitle}</p>,
    },
    ...(product.material || product.careInstructions
      ? [
          {
            id: 'material',
            title: 'Material & care',
            content: (
              <>
                {product.material ? <p>{product.material}</p> : null}
                {product.careInstructions ? <p>{product.careInstructions}</p> : null}
              </>
            ),
          },
        ]
      : []),
    {
      id: 'fit',
      title: 'Fit & sizing',
      content: (
        <>
          <p>
            {product.fitNotes ||
              'Cut on our Indian size block, XS to XXL. Shirting and dresses sit with a relaxed shoulder; trousers run close at the waist.'}
          </p>
          <p>
            <button
              type="button"
              onClick={() => setSizeGuideOpen(true)}
              style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}
            >
              Open the size guide
            </button>
          </p>
        </>
      ),
    },
    {
      id: 'shipping',
      title: 'Shipping & returns',
      content: (
        <>
          {shippingPage?.body ? (
            <div className="dyd-prose" dangerouslySetInnerHTML={{ __html: shippingPage.body }} />
          ) : (
            <p style={{ whiteSpace: 'pre-line' }}>{SHIPPING_COPY}</p>
          )}
          <p>
            <Link to="/shipping-info" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Full delivery and returns detail
            </Link>
          </p>
        </>
      ),
    },
  ];

  const saved = has(product.id);

  return (
    <div className={styles.page}>
      <Breadcrumbs items={breadcrumbs} />

      <div className={styles.pdp}>
        <Gallery images={images} title={product.title} />

        <div className={styles.pdpInfo}>
          <div>
            {product.isNewArrival ? <Badge tone="accent">New arrival</Badge> : null}
            <h1 className={styles.pdpTitle} style={{ marginTop: 'var(--space-3)' }}>
              {product.title}
            </h1>
            {product.subtitle ? <p className={styles.pdpSubtitle}>{product.subtitle}</p> : null}
          </div>

          <div className={styles.pdpMetaRow}>
            <PriceDisplay amount={price} compareAtPrice={compareAtPrice} size="lg" />
            {product.rating?.count ? (
              <Rating value={product.rating.average} count={product.rating.count} />
            ) : null}
          </div>

          <VariantSelector
            product={product}
            selection={selection}
            onChange={(name, value) => setSelection((current) => ({ ...current, [name]: value }))}
            onOpenSizeGuide={() => setSizeGuideOpen(true)}
          />

          <StockNotice variant={variant} />

          <div className={styles.pdpActions}>
            <div className={styles.pdpBuyRow}>
              <QuantityStepper
                value={quantity}
                min={1}
                max={maxQuantity}
                onChange={setQuantity}
                label="Quantity"
              />
              <Button
                size="lg"
                disabled={!canBuy}
                loading={isMutating}
                onClick={() =>
                  addItem({ variantId: variant.id, quantity, title: product.title })
                }
              >
                {canBuy ? 'Add to bag' : 'Sold out'}
              </Button>
            </div>
            <Button variant="secondary" onClick={() => toggle(product)}>
              <Icon name="heart" size={16} />
              {saved ? 'Saved to wishlist' : 'Save to wishlist'}
            </Button>
          </div>

          <div className={styles.pdpAssurance}>
            <span className={styles.pdpAssuranceRow}>
              <Icon name="truck" size={16} />
              Complimentary shipping above ₹5,000 · dispatched in 2 business days
            </span>
            <span className={styles.pdpAssuranceRow}>
              <Icon name="refresh" size={16} />
              Fourteen-day returns · free size exchanges
            </span>
            <span className={styles.pdpAssuranceRow}>
              <Icon name="package" size={16} />
              Repairs at cost, for the lifetime of the piece
            </span>
          </div>

          <Accordion items={accordionItems} defaultOpenIds={['description']} />
        </div>
      </div>

      <div className={styles.padBottom} style={{ paddingTop: 'var(--space-9)' }}>
        <RelatedProducts slug={slug} />
      </div>

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        sizeGuideKey={product.sizeGuideKey}
      />
    </div>
  );
}
