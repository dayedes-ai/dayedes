/**
 * The seed defines the store the whole platform is demoed with, so its shape is
 * asserted here. No database is touched — seed.js only runs when invoked directly.
 */
import { describe, it, expect } from 'vitest';
import {
  CATEGORIES,
  COLLECTIONS,
  PRODUCTS,
  CONTENT_PAGES,
  FAQS,
  DISCOUNTS,
  STAFF,
  CUSTOMERS,
  ORDER_PLAN,
  buildVariants,
  rupees,
} from '../src/scripts/seed.js';
import { CONTENT_PAGE_KEYS, ORDER_STATUS, SECTION_TYPES, SIZES, BRAND_COLOURS } from '../src/config/constants.js';
import { toSlug } from '../src/utils/slug.js';

describe('taxonomy', () => {
  it('has six categories, including a nested pair', () => {
    expect(CATEGORIES).toHaveLength(6);
    const slugs = CATEGORIES.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(6);
    const children = CATEGORIES.filter((c) => c.parent);
    expect(children.length).toBeGreaterThan(0);
    children.forEach((child) => expect(slugs).toContain(child.parent));
  });

  it('has four collections', () => {
    expect(COLLECTIONS).toHaveLength(4);
    expect(new Set(COLLECTIONS.map((c) => c.slug)).size).toBe(4);
  });
});

describe('products', () => {
  it('ships 24 womenswear pieces with unique slugs', () => {
    expect(PRODUCTS).toHaveLength(24);
    const slugs = PRODUCTS.map((p) => toSlug(p.title));
    expect(new Set(slugs).size).toBe(24);
  });

  it('prices everything between ₹4,500 and ₹38,000', () => {
    for (const product of PRODUCTS) {
      expect(product.price).toBeGreaterThanOrEqual(4500);
      expect(product.price).toBeLessThanOrEqual(38000);
      expect(rupees(product.price) % 100).toBe(0);
    }
  });

  it('builds three to six variants per product from sizes and brand colours', () => {
    const skus = new Set();
    PRODUCTS.forEach((product, index) => {
      const variants = buildVariants(product, index);
      expect(variants.length).toBeGreaterThanOrEqual(3);
      expect(variants.length).toBeLessThanOrEqual(6);
      for (const variant of variants) {
        expect(SIZES).toContain(variant.options.Size);
        expect(BRAND_COLOURS).toContain(variant.options.Colour);
        expect(variant.price).toBe(rupees(product.price));
        expect(variant.inventoryQuantity).toBeGreaterThanOrEqual(0);
        expect(variant.lowStockThreshold).toBeGreaterThan(0);
        expect(skus.has(variant.sku)).toBe(false);
        skus.add(variant.sku);
      }
      // Deterministic: the same seed run twice produces the same store.
      expect(buildVariants(product, index)).toEqual(variants);
    });
  });

  it('references only categories and collections that exist, with editorial copy', () => {
    const categorySlugs = CATEGORIES.map((c) => c.slug);
    const collectionSlugs = COLLECTIONS.map((c) => c.slug);
    for (const product of PRODUCTS) {
      expect(categorySlugs).toContain(product.category);
      (product.collections || []).forEach((slug) => expect(collectionSlugs).toContain(slug));
      expect(product.description.length).toBeGreaterThan(80);
      expect(product.material).toBeTruthy();
      expect(product.care).toBeTruthy();
      expect(product.fit).toBeTruthy();
    }
  });
});

describe('content', () => {
  it('writes all nine content pages with valid section types', () => {
    const pages = CONTENT_PAGES();
    expect(pages).toHaveLength(9);
    expect(pages.map((p) => p.key).sort()).toEqual([...CONTENT_PAGE_KEYS].sort());
    for (const page of pages) {
      expect(page.title).toBeTruthy();
      expect(page.sections.length).toBeGreaterThan(0);
      page.sections.forEach((section) => {
        expect(SECTION_TYPES).toContain(section.type);
        expect(section.data).toBeTruthy();
      });
    }
  });

  it('has fourteen FAQs across four categories', () => {
    expect(FAQS).toHaveLength(14);
    expect(new Set(FAQS.map((f) => f.category)).size).toBe(4);
    FAQS.forEach((faq) => {
      expect(faq.question.length).toBeGreaterThan(10);
      expect(faq.answer.length).toBeGreaterThan(30);
    });
  });

  it('has three discounts, one of each type', () => {
    expect(DISCOUNTS).toHaveLength(3);
    expect(DISCOUNTS.map((d) => d.type).sort()).toEqual(['fixed', 'free_shipping', 'percentage']);
    expect(new Set(DISCOUNTS.map((d) => d.code)).size).toBe(3);
  });
});

describe('people and orders', () => {
  it('has two staff accounts with scoped permissions and eight customers in mixed states', () => {
    expect(STAFF).toHaveLength(2);
    STAFF.forEach((person) => expect(person.permissions.length).toBeGreaterThan(0));

    expect(CUSTOMERS).toHaveLength(8);
    const statuses = new Set(CUSTOMERS.map((c) => c.status));
    expect(statuses).toContain('pending');
    expect(statuses).toContain('approved');
    expect(statuses).toContain('rejected');
  });

  it('plans twelve orders covering every order status', () => {
    expect(ORDER_PLAN).toHaveLength(12);
    const covered = new Set(ORDER_PLAN.map((o) => o.status));
    ORDER_STATUS.forEach((status) => expect(covered).toContain(status));
  });
});
