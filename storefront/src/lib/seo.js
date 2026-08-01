import { useEffect } from 'react';

const SITE_NAME = 'Dayedes';
const DEFAULT_DESCRIPTION =
  'Dayedes — contemporary womenswear. Considered silhouettes, natural fibres, made in small runs.';

function setMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  return el;
}

export function setDocumentTitle(title) {
  document.title = title ? `${title} — ${SITE_NAME}` : `${SITE_NAME} — Contemporary Womenswear`;
}

/**
 * Per-route document title + meta description + canonical + og tags.
 * Pass `title: null` while data is loading to keep the previous title.
 */
export function useSeo({ title, description, image, noIndex = false, canonical } = {}) {
  useEffect(() => {
    if (title !== undefined && title !== null) setDocumentTitle(title);

    const resolvedDescription = description || DEFAULT_DESCRIPTION;
    setMeta('meta[name="description"]', { name: 'description', content: resolvedDescription });
    setMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: resolvedDescription,
    });
    setMeta('meta[property="og:title"]', {
      property: 'og:title',
      content: title ? `${title} — ${SITE_NAME}` : SITE_NAME,
    });
    if (image) {
      setMeta('meta[property="og:image"]', { property: 'og:image', content: image });
    }
    setMeta('meta[name="robots"]', {
      name: 'robots',
      content: noIndex ? 'noindex, nofollow' : 'index, follow',
    });

    const href = canonical || window.location.href.split('?')[0];
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }, [title, description, image, noIndex, canonical]);
}

/** Injects a JSON-LD <script> for the lifetime of the component. */
export function useJsonLd(data, id = 'dyd-jsonld') {
  useEffect(() => {
    if (!data) return undefined;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    script.text = JSON.stringify(data);
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [data, id]);
}

export function buildProductJsonLd(product) {
  if (!product) return null;
  const price = product.priceRange?.min ?? product.variants?.[0]?.price ?? 0;
  const inStock = (product.variants || []).some(
    (v) => v.inventoryQuantity > 0 || v.allowBackorder,
  );
  return {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product.title,
    description: product.seo?.description || product.description || product.subtitle,
    image: (product.images || []).map((img) => img.url).filter(Boolean),
    sku: product.variants?.[0]?.sku,
    brand: { '@type': 'Brand', name: SITE_NAME },
    ...(product.rating?.count
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.rating.average,
            reviewCount: product.rating.count,
          },
        }
      : {}),
    offers: {
      '@type': 'Offer',
      url: `${window.location.origin}/product/${product.slug}`,
      priceCurrency: product.currency || 'INR',
      price: (price / 100).toFixed(2),
      availability: inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };
}

export function buildBreadcrumbJsonLd(items) {
  if (!items?.length) return null;
  return {
    '@context': 'https://schema.org/',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: `${window.location.origin}${item.href}` } : {}),
    })),
  };
}
