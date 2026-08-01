/**
 * Demo fixtures.
 *
 * Mirrors `server/src/scripts/seed.js` closely enough that the storefront is
 * representative: the same 24 pieces, the same taxonomy, the same shipping
 * options, discounts and price points. Editorial copy is reused from
 * `src/lib/fallbackContent.js` rather than rewritten.
 *
 * Rules that hold everywhere in here:
 *   · money is integer paise, never a float;
 *   · dates are ISO strings generated relative to `Date.now()` at module load,
 *     so the demo never looks stale;
 *   · ids look like Mongo ObjectIds and are derived deterministically from a
 *     seed string, so a reload produces the same store.
 */

import {
  FALLBACK_FAQS,
  FALLBACK_HOME_SECTIONS,
  FALLBACK_PAGES,
  FALLBACK_SETTINGS,
  RETURNS_POLICY,
  SHIPPING_ZONES,
} from '@/lib/fallbackContent';
import { SIZE_GUIDE } from '@/lib/constants';

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export const NOW = Date.now();
const DAY = 24 * 60 * 60 * 1000;

/** ISO timestamp `days` (and optionally `hours`) before the module loaded. */
export const daysAgo = (days, hours = 0) =>
  new Date(NOW - days * DAY - hours * 60 * 60 * 1000).toISOString();

export const rupees = (value) => Math.round(value * 100);

/** Deterministic 24-char hex, so ids survive a reload unchanged. */
export function oid(seed) {
  let hash = 2166136261;
  const text = String(seed);
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  let state = hash || 0x9e3779b9;
  let out = '';
  while (out.length < 24) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    out += state.toString(16).padStart(8, '0');
  }
  return out.slice(0, 24);
}

/** Deterministic pseudo-random integer in [min, max]. */
export function seededInt(seedText, min, max) {
  let hash = 0;
  const text = String(seedText);
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 100003;
  return min + (hash % (max - min + 1));
}

/* ------------------------------------------------------------------ */
/* Imagery — the same Unsplash set the server seed uses                */
/* ------------------------------------------------------------------ */

const IMAGE_IDS = [
  'photo-1595777457583-95e059d581b8', 'photo-1572804013309-59a88b7e92f1', 'photo-1490481651871-ab68de25d43d',
  'photo-1483985988355-763728e1935b', 'photo-1469334031218-e382a71b716b', 'photo-1441984904996-e0b6ba687e04',
  'photo-1539109136881-3be0616acf4b', 'photo-1515372039744-b8f02a3ae446', 'photo-1496747611176-843222e1e57c',
  'photo-1485462537746-965f33f7f6a7', 'photo-1487222477894-8943e31ef7b2', 'photo-1479064555552-3ef4979f8908',
  'photo-1502716119720-b23a93e5fe1b', 'photo-1594633312681-425c7b97ccd1', 'photo-1566174053879-31528523f8ae',
  'photo-1583846717393-dc2412c95ed7', 'photo-1551232864-3f0890e580d9', 'photo-1554568218-0f1715e72254',
  'photo-1518895949257-7621c3c786d7', 'photo-1508427953056-b00b8d78ebf5', 'photo-1525507119028-ed4c629a60a3',
  'photo-1516762689617-e1cffcef479d', 'photo-1503342217505-b0a15ec3261c', 'photo-1529903384028-929ae5dccdf1',
  'photo-1475180098004-ca77a66827be', 'photo-1546552768-9e3a94b38a59', 'photo-1509631179647-0177331693ae',
  'photo-1487412720507-e7ab37603c6f', 'photo-1533659124865-d6072dc035e1', 'photo-1524863479829-916d8e77f114',
];

export const img = (index, width = 1400) =>
  `https://images.unsplash.com/${IMAGE_IDS[index % IMAGE_IDS.length]}?auto=format&fit=crop&w=${width}&q=80`;

/* ------------------------------------------------------------------ */
/* Taxonomy — 6 categories (two nested under Tailoring), 4 collections */
/* ------------------------------------------------------------------ */

const CATEGORY_DEFS = [
  {
    name: 'Dresses',
    slug: 'dresses',
    description: 'Column silhouettes, bias cuts and quiet occasion pieces made to be worn for years.',
    image: img(0, 1200),
    position: 1,
  },
  {
    name: 'Tailoring',
    slug: 'tailoring',
    description: 'Soft-shouldered jackets and precisely cut trousers, made in our Mumbai atelier.',
    image: img(4, 1200),
    position: 2,
  },
  {
    name: 'Blazers & Jackets',
    slug: 'blazers-jackets',
    parent: 'tailoring',
    description: 'Unstructured tailoring with hand-finished lapels.',
    image: img(6, 1200),
    position: 1,
  },
  {
    name: 'Trousers',
    slug: 'trousers',
    parent: 'tailoring',
    description: 'High-waisted, wide-legged, cut to fall.',
    image: img(9, 1200),
    position: 2,
  },
  {
    name: 'Knitwear',
    slug: 'knitwear',
    description: 'Cashmere, merino and fine cotton knitted in small runs in Ludhiana.',
    image: img(12, 1200),
    position: 3,
  },
  {
    name: 'Outerwear',
    slug: 'outerwear',
    description: 'Coats built on a canvas front, meant to outlast the season.',
    image: img(15, 1200),
    position: 4,
  },
];

export const CATEGORIES = CATEGORY_DEFS.map((definition) => ({
  id: oid(`category:${definition.slug}`),
  name: definition.name,
  slug: definition.slug,
  description: definition.description,
  parentId: definition.parent ? oid(`category:${definition.parent}`) : null,
  image: definition.image,
  position: definition.position,
  isActive: true,
  seo: { title: `${definition.name} — Dayedes`, description: definition.description },
}));

const COLLECTION_DEFS = [
  {
    name: 'The Atelier Edit',
    slug: 'the-atelier-edit',
    description: 'The pieces our tailors are proudest of — hand-finished, made in limited runs.',
    image: img(2, 1600),
    isFeatured: true,
    position: 1,
  },
  {
    name: 'Resort 26',
    slug: 'resort-26',
    description: 'Light layers for warm cities: silk, linen and cotton poplin in a restrained palette.',
    image: img(8, 1600),
    isFeatured: true,
    position: 2,
  },
  {
    name: 'Icons',
    slug: 'icons',
    description: 'The eight pieces we remake every season because you keep asking for them.',
    image: img(14, 1600),
    isFeatured: true,
    position: 3,
  },
  {
    name: 'Made to Last',
    slug: 'made-to-last',
    description: 'Heavier weights, natural fibres and construction that takes repair kindly.',
    image: img(20, 1600),
    isFeatured: false,
    position: 4,
  },
];

export const COLLECTIONS = COLLECTION_DEFS.map((definition) => ({
  id: oid(`collection:${definition.slug}`),
  name: definition.name,
  slug: definition.slug,
  description: definition.description,
  image: definition.image,
  position: definition.position,
  isActive: true,
  isFeatured: definition.isFeatured,
  seo: { title: `${definition.name} — Dayedes`, description: definition.description },
}));

/* ------------------------------------------------------------------ */
/* Products — 24 pieces, ₹6,500 – ₹38,000                              */
/* ------------------------------------------------------------------ */

const PRODUCT_DEFS = [
  {
    title: 'Silk Column Dress', subtitle: 'Bias-cut mulberry silk', price: 18500, compareAt: 21500,
    category: 'dresses', collections: ['the-atelier-edit', 'icons'],
    colours: ['Indigo', 'Ivory'], sizes: ['XS', 'S', 'M'],
    material: '100% mulberry silk, 22 momme',
    care: 'Dry clean only. Steam on low; never press the bias seams flat.',
    fit: 'True to size with a fluid drape. Model is 175cm and wears S.',
    tags: ['ss26', 'silk', 'occasion'], featured: true, newArrival: true,
    description:
      'Cut on the true bias from 22-momme mulberry silk so it falls rather than hangs. The neckline is finished with a single rouleau loop, the side seams are French-seamed by hand, and the hem is weighted to keep the column straight as you move.',
  },
  {
    title: 'Sculpted Wool Blazer', subtitle: 'Unstructured, hand-finished lapel', price: 24500, compareAt: null,
    category: 'blazers-jackets', collections: ['the-atelier-edit', 'made-to-last'],
    colours: ['Indigo', 'Charcoal'], sizes: ['XS', 'S', 'M', 'L'],
    material: '98% virgin wool, 2% elastane; cupro lining',
    care: 'Dry clean sparingly. Air after wearing and rest on a broad hanger.',
    fit: 'Relaxed through the shoulder, nipped at the waist. Size down for a sharper line.',
    tags: ['tailoring', 'core'], featured: true,
    description:
      'A blazer with the shoulder softened and the canvas left floating, so it moulds to you over a season rather than holding its own shape. Lapels are pad-stitched by hand in our Mumbai atelier; horn buttons, working cuffs.',
  },
  {
    title: 'Wide-Leg Wool Trouser', subtitle: 'High waist, pressed crease', price: 14500, compareAt: null,
    category: 'trousers', collections: ['icons', 'made-to-last'],
    colours: ['Charcoal', 'Ink', 'Sage'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Italian wool crepe, 260gsm',
    care: 'Dry clean. Hang from the waistband to keep the crease honest.',
    fit: 'Sits at the natural waist, falls straight from the hip. Unfinished hem — we finish it to your height.',
    tags: ['tailoring', 'core'],
    description:
      'The trouser we remake every season. A high waistband, two deep pleats and a leg wide enough to move in, cut from a wool crepe that resists creasing on long days.',
  },
  {
    title: 'Cashmere Crew Knit', subtitle: 'Two-ply Ludhiana cashmere', price: 16500, compareAt: 19000,
    category: 'knitwear', collections: ['made-to-last', 'icons'],
    colours: ['Ivory', 'Sage', 'Indigo'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% two-ply cashmere',
    care: 'Hand wash cool with a wool detergent. Dry flat, out of the sun.',
    fit: 'Easy through the body with a set-in sleeve. Take your usual size.',
    tags: ['knitwear', 'core', 'winter'], featured: true,
    description:
      'Knitted in small runs in Ludhiana from two-ply cashmere, with a rolled neckline and full-fashioned shoulders that hold their shape through years of wear.',
  },
  {
    title: 'Canvas-Front Overcoat', subtitle: 'Full-length, double-faced wool', price: 38000, compareAt: null,
    category: 'outerwear', collections: ['the-atelier-edit', 'made-to-last'],
    colours: ['Indigo', 'Charcoal'], sizes: ['S', 'M', 'L'],
    material: 'Double-faced wool and cashmere, 720gsm',
    care: 'Dry clean at the end of each season. Brush after wear.',
    fit: 'Cut to layer over tailoring. Falls below the calf on most heights.',
    tags: ['outerwear', 'winter', 'limited'], newArrival: true,
    description:
      'Our most considered piece: a floating canvas front, hand-felled facings and a double-faced wool that needs no lining. Eighteen hours of hand-finishing in every coat.',
  },
  {
    title: 'Poplin Shirt Dress', subtitle: 'Cotton poplin, belted', price: 12500, compareAt: null,
    category: 'dresses', collections: ['resort-26'],
    colours: ['Ivory', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% long-staple cotton poplin',
    care: 'Machine wash cold on a gentle cycle. Warm iron.',
    fit: 'Loose, gathered from the yoke, cinched by a self belt.',
    tags: ['resort', 'cotton'],
    description:
      'A shirt dress that behaves like a shirt: a proper collar stand, a two-piece sleeve and a placket that lies flat all day. Woven from long-staple cotton that softens with every wash.',
  },
  {
    title: 'Silk Slip Skirt', subtitle: 'Bias, ankle length', price: 9500, compareAt: 11500,
    category: 'dresses', collections: ['resort-26', 'icons'],
    colours: ['Sage', 'Ink', 'Ivory'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% mulberry silk, 19 momme',
    care: 'Dry clean or hand wash cold with silk detergent. Line dry.',
    fit: 'Cut on the bias to skim. Elasticated back for ease.',
    tags: ['silk', 'resort'],
    description:
      'The bias slip skirt, cut long so it moves against the ankle. A concealed side zip and an elasticated back panel mean it sits without pulling.',
  },
  {
    title: 'Merino Rib Turtleneck', subtitle: 'Fine gauge, second skin', price: 8500, compareAt: null,
    category: 'knitwear', collections: ['made-to-last'],
    colours: ['Ink', 'Ivory', 'Indigo'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% extrafine merino wool, 18.5 micron',
    care: 'Hand wash cool. Reshape while damp and dry flat.',
    fit: 'Close to the body. Size up for an easier line.',
    tags: ['knitwear', 'core', 'winter'],
    description:
      'A fine-gauge rib that lies flat under tailoring and keeps its shape at the neck — knitted from 18.5-micron merino that does not itch.',
  },
  {
    title: 'Linen Wrap Dress', subtitle: 'Washed European linen', price: 11500, compareAt: null,
    category: 'dresses', collections: ['resort-26'],
    colours: ['Sage', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% washed European linen',
    care: 'Machine wash cold. Line dry; the creases are the point.',
    fit: 'True wrap with an inner tie. Adjustable through the waist.',
    tags: ['resort', 'linen'], newArrival: true,
    description:
      'A true wrap in washed linen — no hidden fastenings, just an inner tie and a generous overlap so it stays closed while you move.',
  },
  {
    title: 'Double-Breasted Trench', subtitle: 'Cotton gabardine, storm flap', price: 28500, compareAt: 32000,
    category: 'outerwear', collections: ['icons', 'made-to-last'],
    colours: ['Warm Grey', 'Ink'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Water-resistant cotton gabardine, 300gsm',
    care: 'Dry clean. Re-proof every second season.',
    fit: 'Cut to belt at the waist, falls below the knee.',
    tags: ['outerwear', 'core'],
    description:
      'The trench, rebuilt: a storm flap that actually sheds water, a raglan sleeve that lets you layer a knit underneath, and a belt heavy enough to hold a knot.',
  },
  {
    title: 'Pleated Midi Skirt', subtitle: 'Knife pleats, wool blend', price: 10500, compareAt: null,
    category: 'trousers', collections: ['the-atelier-edit'],
    colours: ['Charcoal', 'Sage'], sizes: ['XS', 'S', 'M', 'L'],
    material: '70% wool, 30% viscose',
    care: 'Dry clean only, to keep the pleats sharp.',
    fit: 'Sits high, swings from the hip. Concealed zip.',
    tags: ['core'],
    description:
      'Knife pleats set by hand and heat-fixed so they survive a season of wear. Cut long enough to move, short enough to walk quickly in.',
  },
  {
    title: 'Cashmere Wrap Cardigan', subtitle: 'Belted, oversized', price: 21500, compareAt: null,
    category: 'knitwear', collections: ['made-to-last', 'the-atelier-edit'],
    colours: ['Ivory', 'Warm Grey'], sizes: ['S', 'M', 'L'],
    material: '100% cashmere, four-ply',
    care: 'Hand wash cool. Dry flat. Depill gently with a comb.',
    fit: 'Deliberately oversized. One size down still reads generous.',
    tags: ['knitwear', 'winter', 'limited'], featured: true,
    description:
      'Four-ply cashmere with a self belt and pockets deep enough to be useful — the piece our clients tell us they live in from November onwards.',
  },
  {
    title: 'Silk Camisole', subtitle: 'Adjustable strap, French seams', price: 6500, compareAt: null,
    category: 'dresses', collections: ['resort-26', 'icons'],
    colours: ['Ivory', 'Ink', 'Sage'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% mulberry silk, 19 momme',
    care: 'Hand wash cold. Line dry away from direct sun.',
    fit: 'Straight through the body with a slight bias flare.',
    tags: ['silk', 'core'],
    description:
      'French-seamed throughout, with straps that adjust from the back so the neckline sits exactly where you want it.',
  },
  {
    title: 'Tapered Crepe Trouser', subtitle: 'Ankle length, flat front', price: 12500, compareAt: null,
    category: 'trousers', collections: ['icons'],
    colours: ['Ink', 'Indigo', 'Charcoal'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Wool crepe, 240gsm',
    care: 'Dry clean. Hang immediately after wear.',
    fit: 'Flat front, tapered from the knee, breaks at the ankle.',
    tags: ['tailoring', 'core'],
    description:
      'A cleaner, narrower cousin to the wide-leg — flat-fronted, tapered from the knee and finished to sit exactly at the ankle bone.',
  },
  {
    title: 'Boxy Linen Shirt', subtitle: 'Dropped shoulder', price: 8500, compareAt: null,
    category: 'blazers-jackets', collections: ['resort-26'],
    colours: ['Ivory', 'Sage', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% washed European linen',
    care: 'Machine wash cold. Tumble low or line dry.',
    fit: 'Boxy with a dropped shoulder. Take your usual size.',
    tags: ['resort', 'linen', 'core'],
    description:
      'Cut square with a dropped shoulder and a curved hem, in a linen washed twice before it is cut so it never shrinks on you.',
  },
  {
    title: 'Occasion Column Gown', subtitle: 'Silk crepe, open back', price: 34500, compareAt: null,
    category: 'dresses', collections: ['the-atelier-edit'],
    colours: ['Ink', 'Indigo'], sizes: ['XS', 'S', 'M'],
    material: 'Silk crepe with silk georgette lining',
    care: 'Dry clean only, by a specialist.',
    fit: 'Sculpted through the bodice, straight to the floor.',
    tags: ['occasion', 'limited', 'ss26'], featured: true, newArrival: true,
    description:
      'A floor-length column in double-faced silk crepe with an open back finished in a single hand-rolled edge. Made to order in runs of twelve.',
  },
  {
    title: 'Quilted Liner Jacket', subtitle: 'Recycled wadding', price: 15500, compareAt: 17500,
    category: 'outerwear', collections: ['made-to-last'],
    colours: ['Sage', 'Charcoal'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Cotton shell, recycled polyester wadding',
    care: 'Machine wash cold, gentle. Tumble dry low to loft the wadding.',
    fit: 'Slim enough to wear under a coat, warm enough to wear alone.',
    tags: ['outerwear', 'winter'],
    description:
      'The layer between layers: a quilted liner light enough to live under the overcoat and considered enough to wear on its own.',
  },
  {
    title: 'Cotton Poplin Shirt', subtitle: 'Classic collar, French cuff', price: 7500, compareAt: null,
    category: 'blazers-jackets', collections: ['icons'],
    colours: ['Ivory', 'Indigo'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% long-staple cotton poplin, 120s',
    care: 'Machine wash warm. Iron damp.',
    fit: 'Neat through the body with a proper armhole.',
    tags: ['core', 'cotton'],
    description:
      'A shirt cut with a real armhole so you can lift your arms without lifting the hem, in a 120s poplin that presses crisply and stays that way.',
  },
  {
    title: 'Knitted Silk Tank', subtitle: 'Silk and cotton blend', price: 7500, compareAt: null,
    category: 'knitwear', collections: ['resort-26'],
    colours: ['Sage', 'Ivory', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L'],
    material: '70% silk, 30% cotton',
    care: 'Hand wash cool. Dry flat.',
    fit: 'Skims the body with a high armhole.',
    tags: ['knitwear', 'resort'],
    description:
      'Knitted from a silk-cotton yarn that keeps its cool in a Mumbai summer, with a high armhole that works under a jacket.',
  },
  {
    title: 'Belted Wool Coat', subtitle: 'Wrap front, no buttons', price: 32500, compareAt: null,
    category: 'outerwear', collections: ['the-atelier-edit', 'icons'],
    colours: ['Warm Grey', 'Indigo'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Virgin wool with alpaca, 650gsm',
    care: 'Dry clean seasonally. Brush the nap after rain.',
    fit: 'Generous wrap, closes with the belt alone.',
    tags: ['outerwear', 'winter', 'core'],
    description:
      'No buttons, no hooks — a wrap coat that closes with the belt alone, in a wool-alpaca that holds warmth without weight.',
  },
  {
    title: 'Cropped Tailored Vest', subtitle: 'Wool crepe, welt pockets', price: 11500, compareAt: null,
    category: 'blazers-jackets', collections: ['resort-26'],
    colours: ['Charcoal', 'Ink', 'Sage'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Wool crepe, 260gsm',
    care: 'Dry clean.',
    fit: 'Cropped at the hip, fitted through the waist.',
    tags: ['tailoring', 'ss26'], newArrival: true,
    description:
      'A tailored vest with true welt pockets and a fully finished back — made to be worn as a top, not as half a suit.',
  },
  {
    title: 'Fluid Satin Trouser', subtitle: 'Elastic waist, wide leg', price: 10500, compareAt: 12500,
    category: 'trousers', collections: ['resort-26'],
    colours: ['Ink', 'Sage'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Viscose satin with a matte face',
    care: 'Dry clean, or hand wash cold and line dry.',
    fit: 'Pull-on with a covered elastic waist. Very wide through the leg.',
    tags: ['resort', 'evening'],
    description:
      'The trouser you can travel in: a covered elastic waist, a matte satin face and a leg wide enough to read as a skirt when you stand still.',
  },
  {
    title: 'Cashmere Travel Wrap', subtitle: 'Oversized, fringed edge', price: 19500, compareAt: null,
    category: 'knitwear', collections: ['made-to-last', 'icons'],
    colours: ['Warm Grey', 'Indigo', 'Ivory'], sizes: ['S', 'M'],
    material: '100% cashmere, brushed',
    care: 'Hand wash cool. Dry flat. Shake to lift the nap.',
    fit: 'One generous size, offered in two weights.',
    tags: ['knitwear', 'gift', 'winter'],
    description:
      'Two metres of brushed cashmere with a hand-knotted fringe — the piece our clients pack first and unpack last.',
  },
  {
    title: 'Structured Midi Dress', subtitle: 'Ponte knit, seamed bodice', price: 13500, compareAt: null,
    category: 'dresses', collections: ['icons', 'made-to-last'],
    colours: ['Ink', 'Charcoal', 'Indigo'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Italian ponte knit, 320gsm',
    care: 'Machine wash cold on a gentle cycle. Do not tumble dry.',
    fit: 'Seamed through the bodice, straight through the skirt.',
    tags: ['core', 'workwear'],
    description:
      'A dress with the structure of tailoring and the comfort of a knit: a heavy Italian ponte, princess-seamed through the bodice and finished with a covered zip.',
  },
];

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const skuCode = (title) =>
  title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

const colourCode = (colour) => colour.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();

/**
 * 3–6 variants per product, matching the server's `buildVariants`. A handful of
 * combinations are forced to zero or single-digit stock so sold-out swatches and
 * "only 2 left" notices are visible without hunting.
 */
function buildVariants(definition, index) {
  const cap = 3 + (index % 4);
  const combos = [];
  for (const colour of definition.colours) {
    for (const size of definition.sizes) combos.push({ colour, size });
  }
  const chosen = combos.slice(0, Math.max(3, Math.min(cap, combos.length)));

  return chosen.map(({ colour, size }, variantIndex) => {
    const sku = `DYD-${skuCode(definition.title)}-${colourCode(colour)}-${size}`;
    let inventoryQuantity = seededInt(sku, 0, 24);
    // Guarantee a spread the reviewer can actually see.
    if (index % 6 === 3 && variantIndex === 0) inventoryQuantity = 0;
    if (index % 5 === 1 && variantIndex === 1) inventoryQuantity = 2;
    if (index % 7 === 2 && variantIndex === 2) inventoryQuantity = 1;

    return {
      id: oid(`variant:${sku}`),
      sku,
      title: `${colour} / ${size}`,
      options: { Size: size, Colour: colour },
      price: rupees(definition.price),
      compareAtPrice: definition.compareAt ? rupees(definition.compareAt) : null,
      inventoryQuantity,
      reserved: 0,
      incoming: 0,
      lowStockThreshold: 4,
      allowBackorder: false,
      weightGrams: seededInt(`${sku}-w`, 180, 1400),
      barcode: `890${seededInt(sku, 1000000000, 9999999999)}`,
      image: null,
    };
  });
}

function buildImages(definition, index) {
  const count = 3 + (index % 2); // 3–4 images per product
  return Array.from({ length: count }, (_, position) => ({
    id: oid(`image:${definition.title}:${position}`),
    url: img(index * 3 + position * 7, 1400),
    alt: `${definition.title} — view ${position + 1}`,
    position,
    isPrimary: position === 0,
  }));
}

export const PRODUCTS = PRODUCT_DEFS.map((definition, index) => {
  const slug = slugify(definition.title);
  const category = CATEGORIES.find((row) => row.slug === definition.category) ?? null;
  const collections = definition.collections
    .map((collectionSlug) => COLLECTIONS.find((row) => row.slug === collectionSlug))
    .filter(Boolean);
  const variants = buildVariants(definition, index);
  const images = buildImages(definition, index);
  const prices = variants.map((variant) => variant.price);

  const options = [
    { name: 'Size', values: [...new Set(variants.map((variant) => variant.options.Size))] },
    { name: 'Colour', values: [...new Set(variants.map((variant) => variant.options.Colour))] },
  ];

  return {
    id: oid(`product:${slug}`),
    slug,
    handle: slug,
    title: definition.title,
    subtitle: definition.subtitle,
    description: definition.description,
    status: 'published',
    category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
    categoryId: category?.id ?? null,
    collections: collections.map((row) => ({ id: row.id, name: row.name, slug: row.slug })),
    images,
    thumbnail: images[0]?.url ?? '',
    priceRange: { min: Math.min(...prices), max: Math.max(...prices) },
    currency: 'INR',
    compareAtPrice: definition.compareAt ? rupees(definition.compareAt) : null,
    options,
    variants,
    material: definition.material,
    careInstructions: definition.care,
    fitNotes: definition.fit,
    sizeGuideKey: 'womens-apparel',
    tags: definition.tags,
    isFeatured: Boolean(definition.featured),
    isNewArrival: Boolean(definition.newArrival),
    rating: {
      average: seededInt(`${slug}-rating`, 41, 50) / 10,
      count: seededInt(`${slug}-reviews`, 6, 84),
    },
    totalInventory: variants.reduce((sum, variant) => sum + variant.inventoryQuantity, 0),
    salesCount: definition.featured
      ? seededInt(`${slug}-sales`, 90, 240)
      : seededInt(`${slug}-sales`, 8, 120),
    seo: {
      title: `${definition.title} — Dayedes`,
      description: definition.description.slice(0, 155),
    },
    createdAt: daysAgo(definition.newArrival ? 4 + index : 34 + index * 7),
    updatedAt: daysAgo(1 + (index % 9)),
  };
});

/* ------------------------------------------------------------------ */
/* Shipping, discounts, payment methods                                */
/* ------------------------------------------------------------------ */

export const SHIPPING_OPTIONS = [
  {
    id: 'standard',
    name: 'Standard delivery',
    description: 'Complimentary on orders above the free-shipping threshold.',
    amount: 15000,
    estimatedDays: '4–6 working days',
  },
  {
    id: 'express',
    name: 'Express delivery',
    description: 'Priority dispatch, metro cities.',
    amount: 45000,
    estimatedDays: '1–2 working days',
  },
  {
    id: 'white-glove',
    name: 'White-glove appointment',
    description: 'Hand delivered with fitting appointment. Selected cities.',
    amount: 120000,
    estimatedDays: 'Scheduled with our client team',
  },
];

/**
 * WELCOME10 and SHIPFREE always work. ATELIER1500 needs a ₹20,000 subtotal and
 * RESORT25 has expired, so both failure paths are reachable from the bag.
 */
export const DISCOUNTS = [
  {
    id: oid('discount:WELCOME10'),
    code: 'WELCOME10',
    description: 'Ten per cent for a first order, on orders above ₹8,000.',
    type: 'percentage',
    value: 10,
    minSubtotal: rupees(8000),
    startsAt: null,
    endsAt: null,
    usageLimit: 500,
    usageCount: 143,
    perCustomerLimit: null,
    appliesTo: { type: 'all', ids: [] },
    isActive: true,
  },
  {
    id: oid('discount:ATELIER1500'),
    code: 'ATELIER1500',
    description: '₹1,500 off The Atelier Edit, above ₹20,000.',
    type: 'fixed',
    value: rupees(1500),
    minSubtotal: rupees(20000),
    startsAt: null,
    endsAt: null,
    usageLimit: 100,
    usageCount: 21,
    perCustomerLimit: null,
    appliesTo: { type: 'all', ids: [] },
    isActive: true,
  },
  {
    id: oid('discount:SHIPFREE'),
    code: 'SHIPFREE',
    description: 'Complimentary express delivery, any order.',
    type: 'free_shipping',
    value: 0,
    minSubtotal: 0,
    startsAt: null,
    endsAt: null,
    usageLimit: null,
    usageCount: 68,
    perCustomerLimit: null,
    appliesTo: { type: 'all', ids: [] },
    isActive: true,
  },
  {
    id: oid('discount:RESORT25'),
    code: 'RESORT25',
    description: 'Resort 25 archive release — closed.',
    type: 'percentage',
    value: 25,
    minSubtotal: 0,
    startsAt: daysAgo(210),
    endsAt: daysAgo(120),
    usageLimit: null,
    usageCount: 402,
    perCustomerLimit: null,
    appliesTo: { type: 'all', ids: [] },
    isActive: true,
  },
];

export const PAYMENT_METHODS = [
  { id: 'cod', label: 'Cash on delivery', enabled: true },
  { id: 'razorpay', label: 'Card / UPI / Netbanking', enabled: false },
];

/* ------------------------------------------------------------------ */
/* Personas — the switcher in the demo banner swaps between these       */
/* ------------------------------------------------------------------ */

const APPROVED_ADDRESSES = [
  {
    id: oid('address:ananya:home'),
    label: 'Home',
    firstName: 'Ananya',
    lastName: 'Krishnan',
    line1: '18 Sagar Villa, Nepean Sea Road',
    line2: 'Malabar Hill',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400026',
    country: 'IN',
    phone: '+91 98200 41172',
    isDefault: true,
  },
  {
    id: oid('address:ananya:studio'),
    label: 'Studio',
    firstName: 'Ananya',
    lastName: 'Krishnan',
    line1: 'Krishnan & Co., 4th floor, Raja Bahadur Mansion',
    line2: 'Ambalal Doshi Marg, Fort',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400001',
    country: 'IN',
    phone: '+91 22 4890 3311',
    isDefault: false,
  },
];

export const PERSONAS = [
  {
    key: 'approved',
    label: 'Approved',
    hint: 'Full catalogue, bag and checkout',
    route: '/',
    user: {
      id: oid('user:ananya'),
      firstName: 'Ananya',
      lastName: 'Krishnan',
      email: 'ananya.krishnan@example.com',
      phone: '+91 98200 41172',
      company: 'Krishnan & Co.',
      role: 'customer',
      status: 'approved',
      permissions: [],
      addresses: APPROVED_ADDRESSES,
      defaultAddressId: APPROVED_ADDRESSES[0].id,
      approvedAt: daysAgo(212),
      rejectionReason: null,
      createdAt: daysAgo(214),
      lastLoginAt: daysAgo(0, 2),
    },
  },
  {
    key: 'pending',
    label: 'Pending',
    hint: 'Waiting room — application under review',
    route: '/register/pending',
    user: {
      id: oid('user:simran'),
      firstName: 'Simran',
      lastName: 'Gill',
      email: 'simran.gill@example.com',
      phone: '+91 98765 20114',
      company: '',
      role: 'customer',
      status: 'pending',
      permissions: [],
      addresses: [],
      defaultAddressId: null,
      approvedAt: null,
      rejectionReason: null,
      applicationReason:
        'A friend wears the wide-leg trouser and I would like to order two before the run closes.',
      createdAt: daysAgo(1, 6),
      lastLoginAt: daysAgo(0, 1),
    },
  },
  {
    key: 'rejected',
    label: 'Rejected',
    hint: 'Blocked screen with the reason we gave',
    route: '/account-unavailable',
    user: {
      id: oid('user:vaishnavi'),
      firstName: 'Vaishnavi',
      lastName: 'Desai',
      email: 'vaishnavi.desai@example.com',
      phone: '+91 99043 88210',
      company: 'Desai Retail',
      role: 'customer',
      status: 'rejected',
      permissions: [],
      addresses: [],
      defaultAddressId: null,
      approvedAt: null,
      rejectionReason:
        'This application appears to be for wholesale resale. Our trade team looks after stockists — write to trade@dayedes.com and they will take it from there.',
      createdAt: daysAgo(31),
      lastLoginAt: daysAgo(0, 3),
    },
  },
];

/* ------------------------------------------------------------------ */
/* Orders — 12, across every status, spread over the last 90 days      */
/* ------------------------------------------------------------------ */

const ORDER_DEFS = [
  { daysBack: 2, status: 'pending', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', paymentMethod: 'cod', shipping: 'standard', lines: [[0, 1, 2], [12, 0, 1]] },
  { daysBack: 6, status: 'confirmed', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', paymentMethod: 'cod', shipping: 'express', lines: [[3, 1, 1]] },
  { daysBack: 10, status: 'processing', paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled', paymentMethod: 'razorpay', shipping: 'standard', lines: [[7, 2, 1], [17, 0, 2]], discount: 'WELCOME10' },
  { daysBack: 15, status: 'shipped', paymentStatus: 'paid', fulfillmentStatus: 'partially_fulfilled', paymentMethod: 'razorpay', shipping: 'express', lines: [[1, 1, 1], [13, 3, 1]], tracking: true },
  { daysBack: 21, status: 'shipped', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', paymentMethod: 'cod', shipping: 'standard', lines: [[6, 0, 1]], tracking: true },
  { daysBack: 28, status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', paymentMethod: 'razorpay', shipping: 'white-glove', lines: [[15, 1, 1]], tracking: true },
  { daysBack: 36, status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', paymentMethod: 'cod', shipping: 'standard', lines: [[11, 0, 1], [19, 2, 1]], discount: 'ATELIER1500', tracking: true },
  { daysBack: 45, status: 'delivered', paymentStatus: 'partially_refunded', fulfillmentStatus: 'returned', paymentMethod: 'razorpay', shipping: 'standard', lines: [[9, 1, 1], [22, 0, 1]], tracking: true },
  { daysBack: 54, status: 'cancelled', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', paymentMethod: 'cod', shipping: 'standard', lines: [[4, 0, 1]] },
  { daysBack: 63, status: 'refunded', paymentStatus: 'refunded', fulfillmentStatus: 'returned', paymentMethod: 'razorpay', shipping: 'express', lines: [[20, 2, 1]], tracking: true },
  { daysBack: 74, status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', paymentMethod: 'cod', shipping: 'standard', lines: [[2, 1, 2], [18, 0, 1]], discount: 'SHIPFREE', tracking: true },
  { daysBack: 87, status: 'confirmed', paymentStatus: 'authorized', fulfillmentStatus: 'unfulfilled', paymentMethod: 'razorpay', shipping: 'standard', lines: [[23, 4, 1]] },
];

const CARRIERS = ['Blue Dart', 'Delhivery', 'DTDC'];

const TIMELINE_STEPS = {
  pending: [['created', 'Order placed (cash on delivery)']],
  confirmed: [
    ['created', 'Order placed'],
    ['confirmed', 'Order confirmed by the client team'],
  ],
  processing: [
    ['created', 'Order placed'],
    ['confirmed', 'Order confirmed by the client team'],
    ['processing', 'Picked and being pressed in the atelier'],
  ],
  shipped: [
    ['created', 'Order placed'],
    ['confirmed', 'Order confirmed by the client team'],
    ['processing', 'Picked and being pressed in the atelier'],
    ['shipped', 'Handed to the courier'],
  ],
  delivered: [
    ['created', 'Order placed'],
    ['confirmed', 'Order confirmed by the client team'],
    ['processing', 'Picked and being pressed in the atelier'],
    ['shipped', 'Handed to the courier'],
    ['delivered', 'Delivered and signed for'],
  ],
  cancelled: [
    ['created', 'Order placed'],
    ['cancelled', 'Cancelled at the client’s request — stock returned to the run'],
  ],
  refunded: [
    ['created', 'Order placed'],
    ['confirmed', 'Order confirmed by the client team'],
    ['shipped', 'Handed to the courier'],
    ['delivered', 'Delivered and signed for'],
    ['returned', 'Returned to the atelier'],
    ['refunded', 'Refunded in full to the original method'],
  ],
};

/**
 * Builds an order from a definition. Money is recomputed from live variant
 * prices exactly the way the cart engine does it, so nothing is hand-typed.
 */
function buildOrder(definition, index, user) {
  const settings = STORE_SETTINGS;
  const items = definition.lines.map(([productIndex, variantIndex, quantity]) => {
    const product = PRODUCTS[productIndex];
    const variant = product.variants[Math.min(variantIndex, product.variants.length - 1)];
    return {
      id: oid(`orderitem:${index}:${variant.sku}`),
      productId: product.id,
      variantId: variant.id,
      title: product.title,
      variantTitle: variant.title,
      sku: variant.sku,
      slug: product.slug,
      thumbnail: product.thumbnail,
      unitPrice: variant.price,
      quantity,
      lineTotal: variant.price * quantity,
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const discountRecord = definition.discount
    ? DISCOUNTS.find((row) => row.code === definition.discount)
    : null;

  let discountTotal = 0;
  let freeShipping = false;
  if (discountRecord?.type === 'percentage') {
    discountTotal = Math.round((subtotal * discountRecord.value) / 100);
  } else if (discountRecord?.type === 'fixed') {
    discountTotal = Math.min(discountRecord.value, subtotal);
  } else if (discountRecord?.type === 'free_shipping') {
    freeShipping = true;
  }

  const afterDiscount = Math.max(0, subtotal - discountTotal);
  const option = SHIPPING_OPTIONS.find((row) => row.id === definition.shipping) ?? SHIPPING_OPTIONS[0];
  const qualifiesFree =
    option.id === 'standard' && afterDiscount >= settings.freeShippingThreshold;
  const shippingTotal = freeShipping || qualifiesFree ? 0 : option.amount;
  const taxTotal = Math.round((afterDiscount * settings.taxRatePercent) / 100);
  const total = afterDiscount + shippingTotal + taxTotal;

  const steps = TIMELINE_STEPS[definition.status] ?? TIMELINE_STEPS.pending;
  const span = Math.max(1, Math.min(definition.daysBack - 1, steps.length * 2));
  const timeline = steps.map(([type, message], step) => ({
    id: oid(`timeline:${index}:${step}`),
    at: daysAgo(definition.daysBack - (span / Math.max(1, steps.length - 1 || 1)) * step),
    type,
    message,
    by: type === 'created' || type === 'cancelled' ? 'customer' : 'Meera Subramanian',
  }));

  const address = user.addresses[index % Math.max(1, user.addresses.length)] ?? APPROVED_ADDRESSES[0];
  const refundedTotal =
    definition.paymentStatus === 'refunded'
      ? total
      : definition.paymentStatus === 'partially_refunded'
        ? items[items.length - 1].lineTotal
        : 0;

  return {
    id: oid(`order:${index}`),
    orderNumber: `DYD-${100042 + (ORDER_DEFS.length - 1 - index)}`,
    userId: user.id,
    email: user.email,
    items,
    subtotal,
    discountTotal,
    shippingTotal,
    taxTotal,
    total,
    refundedTotal,
    taxRatePercent: settings.taxRatePercent,
    currency: 'INR',
    discount: discountRecord
      ? {
          code: discountRecord.code,
          type: discountRecord.type,
          value: discountRecord.value,
          amount: discountTotal,
        }
      : null,
    status: definition.status,
    paymentStatus: definition.paymentStatus,
    fulfillmentStatus: definition.fulfillmentStatus,
    paymentMethod: definition.paymentMethod,
    payment: {
      provider: definition.paymentMethod === 'razorpay' ? 'razorpay' : 'cod',
      orderId: definition.paymentMethod === 'razorpay' ? `order_Q${seededInt(`rp:${index}`, 100000, 999999)}` : '',
      paymentId: definition.paymentMethod === 'razorpay' ? `pay_Q${seededInt(`rpp:${index}`, 100000, 999999)}` : '',
      signature: definition.paymentMethod === 'razorpay' ? 'verified' : '',
    },
    shippingAddress: { ...address },
    billingAddress: { ...address },
    shippingMethod: { id: option.id, name: option.name, amount: shippingTotal },
    trackingNumber: definition.tracking ? `${seededInt(`trk:${index}`, 60000000000, 69999999999)}` : null,
    trackingUrl: definition.tracking ? 'https://www.bluedart.com/tracking' : null,
    carrier: definition.tracking ? CARRIERS[index % CARRIERS.length] : null,
    notes: index % 4 === 0 ? 'Please call before delivery — the gate closes at 8pm.' : '',
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    timeline,
    refunds:
      refundedTotal > 0
        ? [
            {
              id: oid(`refund:${index}`),
              amount: refundedTotal,
              reason: 'Returned within the fourteen-day window.',
              at: daysAgo(definition.daysBack - 4),
              by: 'Meera Subramanian',
            },
          ]
        : [],
    placedAt: daysAgo(definition.daysBack),
    createdAt: daysAgo(definition.daysBack),
    updatedAt: daysAgo(Math.max(0, definition.daysBack - span)),
  };
}

/* ------------------------------------------------------------------ */
/* Content / CMS                                                       */
/* ------------------------------------------------------------------ */

/**
 * Store settings, reusing the editorial fallbacks but repointing every link at
 * a slug that exists in the demo catalogue — a reviewer clicking the footer
 * should never land on an empty grid.
 */
export const STORE_SETTINGS = {
  ...FALLBACK_SETTINGS,
  gstin: '27AAJCD4821K1ZP',
  cin: 'U18109MH2023PTC401882',
  socials: { ...FALLBACK_SETTINGS.socials, facebook: 'https://facebook.com/dayedes' },
  announcementBar: {
    enabled: true,
    text: 'Complimentary shipping on orders above ₹5,000 · Members-only atelier access',
    href: '/shop',
  },
  footerColumns: [
    {
      heading: 'Shop',
      links: [
        { label: 'New Arrivals', href: '/shop?sort=newest' },
        { label: 'Dresses', href: '/shop/dresses' },
        { label: 'Tailoring', href: '/shop/tailoring' },
        { label: 'Knitwear', href: '/shop/knitwear' },
        { label: 'All Pieces', href: '/shop' },
      ],
    },
    {
      heading: 'The House',
      links: [
        { label: 'Our Story', href: '/about' },
        { label: 'The Atelier Edit', href: '/collections/the-atelier-edit' },
        { label: 'Resort 26', href: '/collections/resort-26' },
        { label: 'Made to Last', href: '/collections/made-to-last' },
      ],
    },
    {
      heading: 'Client Care',
      links: [
        { label: 'Contact Us', href: '/contact' },
        { label: 'Shipping & Delivery', href: '/shipping-info' },
        { label: 'Returns & Exchanges', href: '/shipping-info' },
        { label: 'FAQ', href: '/faq' },
      ],
    },
    {
      heading: 'Account',
      links: [
        { label: 'My Account', href: '/account' },
        { label: 'Order History', href: '/account/orders' },
        { label: 'Address Book', href: '/account/addresses' },
        { label: 'Wishlist', href: '/wishlist' },
      ],
    },
  ],
  updatedAt: daysAgo(3),
};

/** The home sections from `fallbackContent`, with real imagery and live links. */
const HOME_SECTIONS = FALLBACK_HOME_SECTIONS.map((section) => {
  if (section.id === 'hero') {
    return { ...section, data: { ...section.data, image: img(0, 2000), imageAlt: 'Resort SS26 campaign' } };
  }
  if (section.id === 'editorial') {
    return { ...section, data: { ...section.data, image: img(11, 1600), imageAlt: 'Inside the Mumbai atelier' } };
  }
  if (section.id === 'categories') {
    return {
      ...section,
      data: {
        ...section.data,
        tiles: [
          { label: 'Dresses', href: '/shop/dresses', image: img(0, 900) },
          { label: 'Tailoring', href: '/shop/tailoring', image: img(4, 900) },
          { label: 'Knitwear', href: '/shop/knitwear', image: img(12, 900) },
          { label: 'Outerwear', href: '/shop/outerwear', image: img(15, 900) },
        ],
      },
    };
  }
  return section;
});

const zonesToHtml = () => `
<table>
  <thead><tr><th>Where</th><th>Dispatch</th><th>Delivery</th><th>Charge</th></tr></thead>
  <tbody>
    ${SHIPPING_ZONES.map(
      (zone) =>
        `<tr><td>${zone.zone}</td><td>${zone.dispatch}</td><td>${zone.delivery}</td><td>${zone.charge}</td></tr>`,
    ).join('')}
  </tbody>
</table>`;

const returnsToHtml = () =>
  RETURNS_POLICY.map((entry) => `<h2>${entry.title}</h2><p>${entry.body}</p>`).join('');

const sizeGuideToHtml = () => {
  const guide = SIZE_GUIDE['womens-apparel'];
  return `<p>${guide.intro}</p>
<table>
  <thead><tr>${guide.columns.map((column) => `<th>${column}</th>`).join('')}</tr></thead>
  <tbody>${guide.rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
</table>
<ul>${guide.notes.map((note) => `<li>${note}</li>`).join('')}</ul>`;
};

/** All nine CMS keys the contract defines. */
export const CONTENT_PAGES = {
  home: {
    key: 'home',
    title: 'Dayedes — Quiet luxury, made in India',
    published: true,
    sections: HOME_SECTIONS,
    seo: {
      title: 'Dayedes — Contemporary womenswear, made in India',
      description:
        'Considered womenswear in natural fibres, cut and finished in our Mumbai atelier. By application.',
    },
    updatedAt: daysAgo(2),
  },
  about: { ...FALLBACK_PAGES.about, published: true, updatedAt: daysAgo(9) },
  faq: { ...FALLBACK_PAGES.faq, published: true, updatedAt: daysAgo(5) },
  contact: { ...FALLBACK_PAGES.contact, published: true, updatedAt: daysAgo(5) },
  'shipping-info': {
    ...FALLBACK_PAGES['shipping-info'],
    published: true,
    body: `<p>${FALLBACK_PAGES['shipping-info'].body}</p>${zonesToHtml()}${returnsToHtml()}`,
    updatedAt: daysAgo(7),
  },
  'privacy-policy': { ...FALLBACK_PAGES['privacy-policy'], published: true, updatedAt: daysAgo(41) },
  'terms-conditions': { ...FALLBACK_PAGES['terms-conditions'], published: true, updatedAt: daysAgo(41) },
  returns: {
    key: 'returns',
    title: 'Returns & Exchanges',
    published: true,
    seo: {
      title: 'Returns & Exchanges',
      description: 'Fourteen days to change your mind, free of charge within India.',
    },
    body: `<p>Fourteen days from delivery, unworn and with tags attached. Returns within India are free and collected from your address.</p>${returnsToHtml()}`,
    updatedAt: daysAgo(12),
  },
  'size-guide': {
    key: 'size-guide',
    title: 'Size Guide',
    published: true,
    seo: {
      title: 'Size guide',
      description: 'Measurements in centimetres, and how our pieces are meant to fit.',
    },
    body: sizeGuideToHtml(),
    updatedAt: daysAgo(18),
  },
};

export const FAQS = FALLBACK_FAQS.map((faq) => ({ ...faq, isActive: true }));

/* ------------------------------------------------------------------ */
/* Seed factory                                                        */
/* ------------------------------------------------------------------ */

/** A deep-ish clone so the mutable store never writes back into the fixtures. */
const clone = (value) => JSON.parse(JSON.stringify(value));

export function seedOrders(user) {
  return ORDER_DEFS.map((definition, index) => buildOrder(definition, index, user));
}

export function seedState() {
  const personas = clone(PERSONAS.map((persona) => persona.user));
  const approved = personas[0];

  return {
    personaKey: 'approved',
    users: {
      approved: personas[0],
      pending: personas[1],
      rejected: personas[2],
    },
    products: clone(PRODUCTS),
    categories: clone(CATEGORIES),
    collections: clone(COLLECTIONS),
    discounts: clone(DISCOUNTS),
    settings: clone(STORE_SETTINGS),
    pages: clone(CONTENT_PAGES),
    faqs: clone(FAQS),
    orders: seedOrders(approved),
    contactMessages: [],
    checkouts: new Map(),
    cart: {
      id: oid('cart:demo'),
      lines: [],
      discountCode: null,
      shippingMethodId: null,
      shippingAddress: null,
    },
    orderSequence: 100042 + ORDER_DEFS.length,
  };
}
