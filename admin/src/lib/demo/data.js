/**
 * ---------------------------------------------------------------------------
 * DEMO FIXTURES
 * ---------------------------------------------------------------------------
 * A representative snapshot of the Dayedes store, mirroring
 * `server/src/scripts/seed.js` closely enough that every admin screen has
 * believable content. Nothing here is imported unless `VITE_DEMO=true`.
 *
 * Rules:
 *   - money is integer paise, everywhere;
 *   - dates are ISO strings generated relative to `Date.now()`, so the demo
 *     never looks stale;
 *   - the numbers are deterministic (seeded PRNG) so a reload gives the same
 *     store, but they carry real day-to-day variance so the charts have shape.
 */

/** Grep target for the bundle-purity check — must never appear in a normal build. */
export const DEMO_FIXTURE_SIGNATURE = 'dayedes-demo-fixture-v1'

/** Host the fake presigned uploads "go" to. Never actually contacted. */
export const DEMO_UPLOAD_ORIGIN = 'https://demo-uploads.dayedes.invalid'
export const DEMO_UPLOAD_PATH = '/__demo-upload'

const DAY = 24 * 60 * 60 * 1000
const HISTORY_DAYS = 90

export const rupees = (value) => Math.round(value * 100)

/* -------------------------------------------------------------------------- */
/* Deterministic randomness                                                   */
/* -------------------------------------------------------------------------- */

/** Mulberry32 — small, fast, deterministic. */
function makeRng(seed) {
  let state = seed >>> 0
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashString(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Stable pseudo-random integer derived from a string. */
function seededInt(text, min, max) {
  return min + (hashString(text) % (max - min + 1))
}

const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length]

const iso = (ms) => new Date(ms).toISOString()

/* -------------------------------------------------------------------------- */
/* Imagery                                                                    */
/* -------------------------------------------------------------------------- */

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
]

export const img = (index, width = 1400) =>
  `https://images.unsplash.com/${IMAGE_IDS[((index % IMAGE_IDS.length) + IMAGE_IDS.length) % IMAGE_IDS.length]}?auto=format&fit=crop&w=${width}&q=80`

/* -------------------------------------------------------------------------- */
/* Taxonomy                                                                   */
/* -------------------------------------------------------------------------- */

const CATEGORY_DEFS = [
  { name: 'Dresses', slug: 'dresses', description: 'Column silhouettes, bias cuts and quiet occasion pieces.', image: img(0, 1200) },
  { name: 'Tailoring', slug: 'tailoring', description: 'Soft-shouldered jackets and precisely cut trousers.', image: img(4, 1200) },
  { name: 'Blazers & Jackets', slug: 'blazers-jackets', parent: 'tailoring', description: 'Unstructured tailoring with hand-finished lapels.', image: img(6, 1200) },
  { name: 'Trousers', slug: 'trousers', parent: 'tailoring', description: 'High-waisted, wide-legged, cut to fall.', image: img(9, 1200) },
  { name: 'Knitwear', slug: 'knitwear', description: 'Cashmere, merino and fine cotton knitted in small runs in Ludhiana.', image: img(12, 1200) },
  { name: 'Outerwear', slug: 'outerwear', description: 'Coats built on a canvas front, meant to outlast the season.', image: img(15, 1200) },
]

const COLLECTION_DEFS = [
  { name: 'The Atelier Edit', slug: 'the-atelier-edit', description: 'The pieces our tailors are proudest of.', image: img(2, 1600), isFeatured: true },
  { name: 'Resort 26', slug: 'resort-26', description: 'Light layers for warm cities: silk, linen and cotton poplin.', image: img(8, 1600), isFeatured: true },
  { name: 'Icons', slug: 'icons', description: 'The pieces we remake every season.', image: img(18, 1600) },
  { name: 'Made to Last', slug: 'made-to-last', description: 'Built for repair, cut from cloth that improves with age.', image: img(22, 1600) },
]

/* -------------------------------------------------------------------------- */
/* Products                                                                   */
/* -------------------------------------------------------------------------- */

const PRODUCT_DEFS = [
  {
    title: 'Silk Column Dress', subtitle: 'Bias-cut mulberry silk', price: 18500, compareAt: 21500,
    category: 'dresses', collections: ['the-atelier-edit', 'icons'], colours: ['Indigo', 'Ivory'], sizes: ['XS', 'S', 'M'],
    material: '100% mulberry silk, 22 momme', care: 'Dry clean only. Steam on low; never press the bias seams flat.',
    fit: 'True to size with a fluid drape. Model is 175cm and wears S.', tags: ['ss26', 'silk', 'occasion'],
    featured: true, newArrival: true,
    description: 'Cut on the true bias from 22-momme mulberry silk so it falls rather than hangs. The neckline is finished with a single rouleau loop, the side seams are French-seamed by hand, and the hem is weighted to keep the column straight as you move.',
  },
  {
    title: 'Sculpted Wool Blazer', subtitle: 'Unstructured, hand-finished lapel', price: 24500, compareAt: null,
    category: 'blazers-jackets', collections: ['the-atelier-edit', 'made-to-last'], colours: ['Indigo', 'Charcoal'], sizes: ['XS', 'S', 'M', 'L'],
    material: '98% virgin wool, 2% elastane; cupro lining', care: 'Dry clean sparingly. Air after wearing and rest on a broad hanger.',
    fit: 'Relaxed through the shoulder, nipped at the waist. Size down for a sharper line.', tags: ['tailoring', 'core'],
    featured: true,
    description: 'A blazer with the shoulder softened and the canvas left floating, so it moulds to you over a season rather than holding its own shape. Lapels are pad-stitched by hand in our Mumbai atelier; horn buttons, working cuffs.',
  },
  {
    title: 'Wide-Leg Wool Trouser', subtitle: 'High waist, pressed crease', price: 14500, compareAt: null,
    category: 'trousers', collections: ['icons', 'made-to-last'], colours: ['Charcoal', 'Ink', 'Sage'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Italian wool crepe, 260gsm', care: 'Dry clean. Hang from the waistband to keep the crease honest.',
    fit: 'Sits at the natural waist, falls straight from the hip. Unfinished hem — we finish it to your height.', tags: ['tailoring', 'core'],
    description: 'The trouser we remake every season. A high waistband, two deep pleats and a leg wide enough to move in, cut from a wool crepe that resists creasing on long days.',
  },
  {
    title: 'Cashmere Crew Knit', subtitle: 'Two-ply Ludhiana cashmere', price: 16500, compareAt: 19000,
    category: 'knitwear', collections: ['made-to-last', 'icons'], colours: ['Ivory', 'Sage', 'Indigo'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% two-ply cashmere', care: 'Hand wash cool with a wool detergent. Dry flat, out of the sun.',
    fit: 'Easy through the body with a set-in sleeve. Take your usual size.', tags: ['knitwear', 'core', 'winter'],
    featured: true,
    description: 'Knitted in small runs in Ludhiana from two-ply cashmere, with a rolled neckline and full-fashioned shoulders that hold their shape through years of wear.',
  },
  {
    title: 'Canvas-Front Overcoat', subtitle: 'Full-length, double-faced wool', price: 38000, compareAt: null,
    category: 'outerwear', collections: ['the-atelier-edit', 'made-to-last'], colours: ['Indigo', 'Charcoal'], sizes: ['S', 'M', 'L'],
    material: 'Double-faced wool and cashmere, 720gsm', care: 'Dry clean at the end of each season. Brush after wear.',
    fit: 'Cut to layer over tailoring. Falls below the calf on most heights.', tags: ['outerwear', 'winter', 'limited'],
    newArrival: true,
    description: 'Our most considered piece: a floating canvas front, hand-felled facings and a double-faced wool that needs no lining. Eighteen hours of hand-finishing in every coat.',
  },
  {
    title: 'Poplin Shirt Dress', subtitle: 'Cotton poplin, belted', price: 12500, compareAt: null,
    category: 'dresses', collections: ['resort-26'], colours: ['Ivory', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Compact cotton poplin, 120gsm', care: 'Machine wash cool. Iron damp on the reverse.',
    fit: 'Loose through the body, defined by the belt. Take your usual size.', tags: ['resort', 'cotton'],
    description: 'A shirt dress cut long and full, in a compact poplin that holds a crease all day. Removable self belt, mother-of-pearl buttons and a split hem that walks well.',
  },
  {
    title: 'Silk Slip Skirt', subtitle: 'Bias, ankle length', price: 11500, compareAt: 13500,
    category: 'dresses', collections: ['resort-26', 'icons'], colours: ['Ink', 'Sage'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% sandwashed silk, 19 momme', care: 'Cold hand wash or dry clean. Line dry in shade.',
    fit: 'Skims the hip and falls to the ankle. Size up if you prefer more ease.', tags: ['silk', 'resort'],
    description: 'A bias skirt in sandwashed silk with a covered elastic back so it sits without a zip. Weighted hem, French seams throughout.',
  },
  {
    title: 'Merino Rib Turtleneck', subtitle: 'Fine gauge, second skin', price: 9500, compareAt: null,
    category: 'knitwear', collections: ['made-to-last'], colours: ['Ink', 'Ivory', 'Charcoal'], sizes: ['XS', 'S', 'M', 'L'],
    material: '100% extra-fine merino, 18.5 micron', care: 'Hand wash cool. Reshape and dry flat.',
    fit: 'Close to the body. Take your usual size, or size up to layer.', tags: ['knitwear', 'core'],
    description: 'A fine-gauge rib knitted to sit close without clinging, with a neck long enough to fold twice and cuffs that stay put.',
  },
  {
    title: 'Linen Wrap Dress', subtitle: 'Washed European linen', price: 13500, compareAt: null,
    category: 'dresses', collections: ['resort-26'], colours: ['Sage', 'Ivory', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Garment-washed European linen, 190gsm', care: 'Machine wash cool. Tumble low to soften; creases are the point.',
    fit: 'True wrap with an inner tie. Adjustable through the waist.', tags: ['resort', 'linen', 'ss26'],
    newArrival: true,
    description: 'A true wrap in linen washed until it feels lived in, with a deep inner tie so it stays closed and a skirt cut full enough to sit cross-legged in.',
  },
  {
    title: 'Double-Breasted Trench', subtitle: 'Cotton gabardine, storm flap', price: 29500, compareAt: 33000,
    category: 'outerwear', collections: ['made-to-last', 'icons'], colours: ['Warm Grey', 'Ink'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Densely woven cotton gabardine, water repellent', care: 'Dry clean. Re-proof every second season.',
    fit: 'Cut to belt at the natural waist. Sleeves are long by design.', tags: ['outerwear', 'core'],
    featured: true,
    description: 'The trench rebuilt in a gabardine woven to shed a Mumbai monsoon: storm flap, throat latch, deep back pleat and horn buckles on the cuff straps.',
  },
  {
    title: 'Pleated Midi Skirt', subtitle: 'Knife pleats, wool blend', price: 12800, compareAt: null,
    category: 'dresses', collections: ['icons'], colours: ['Charcoal', 'Indigo'], sizes: ['XS', 'S', 'M', 'L'],
    material: '70% wool, 30% polyester — permanent pleat', care: 'Dry clean. Hang by the waistband to keep the pleat.',
    fit: 'Sits at the waist, hits mid-calf.', tags: ['core', 'winter'],
    description: 'Knife pleats set permanently into a wool blend, so the skirt keeps its line through a full day of sitting. Concealed side zip, grosgrain waistband.',
  },
  {
    title: 'Cashmere Wrap Cardigan', subtitle: 'Belted, oversized', price: 21500, compareAt: null,
    category: 'knitwear', collections: ['the-atelier-edit', 'made-to-last'], colours: ['Ivory', 'Charcoal'], sizes: ['S', 'M', 'L'],
    material: '100% cashmere, 4-ply', care: 'Hand wash cool. Dry flat. De-pill with a comb, not a razor.',
    fit: 'Deliberately oversized. Size down if you want less volume.', tags: ['knitwear', 'winter'],
    description: 'Four-ply cashmere knitted heavy enough to wear as outerwear indoors, with a self belt, patch pockets and a shawl collar that stays flat.',
  },
  {
    title: 'Silk Camisole', subtitle: 'Adjustable strap, French seams', price: 7500, compareAt: null,
    category: 'dresses', collections: ['resort-26'], colours: ['Ivory', 'Ink', 'Sage'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% mulberry silk, 19 momme', care: 'Cold hand wash. Line dry in shade.',
    fit: 'Straight cut with a slight A-line. True to size.', tags: ['silk', 'core'],
    description: 'The layering piece: 19-momme silk, bias-bound edges, French seams and straps that actually adjust and hold.',
  },
  {
    title: 'Tapered Crepe Trouser', subtitle: 'Ankle length, flat front', price: 13500, compareAt: null,
    category: 'trousers', collections: ['icons'], colours: ['Ink', 'Charcoal'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Wool crepe, 240gsm', care: 'Dry clean. Steam rather than press.',
    fit: 'Flat front, tapered to a narrow ankle. Take your usual size.', tags: ['tailoring', 'core'],
    description: 'A flat-fronted trouser tapered to the ankle, cut from the same wool crepe as our blazers so the two read as a suit without matching exactly.',
  },
  {
    title: 'Boxy Linen Shirt', subtitle: 'Dropped shoulder', price: 8900, compareAt: null,
    category: 'dresses', collections: ['resort-26'], colours: ['Ivory', 'Sage'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'European linen, 160gsm', care: 'Machine wash cool. Iron damp or embrace the crease.',
    fit: 'Boxy with a dropped shoulder. Size down for a neater line.', tags: ['resort', 'linen'],
    description: 'A shirt with the shoulder dropped and the body cut square, in a linen light enough to wear closed in April.',
  },
  {
    title: 'Occasion Column Gown', subtitle: 'Silk crepe, open back', price: 34500, compareAt: null,
    category: 'dresses', collections: ['the-atelier-edit'], colours: ['Ink', 'Indigo'], sizes: ['XS', 'S', 'M'],
    material: 'Silk crepe, 100% mulberry silk', care: 'Dry clean only.',
    fit: 'Cut close to the body and long. Order early — each is finished to length.', tags: ['occasion', 'limited', 'silk'],
    featured: true,
    description: 'A floor-length column in silk crepe with a low, clean back and an invisible internal corselette that does the work so the fabric can stay still.',
  },
  {
    title: 'Quilted Liner Jacket', subtitle: 'Recycled wadding', price: 15500, compareAt: 17500,
    category: 'outerwear', collections: ['made-to-last'], colours: ['Sage', 'Ink'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Recycled polyester shell and wadding', care: 'Machine wash cool. Tumble low with a dryer ball.',
    fit: 'Slim enough to wear under a coat, easy enough to wear alone.', tags: ['outerwear', 'core'],
    description: 'A diamond-quilted liner that zips under the overcoat or stands alone on a cool morning, wadded with recycled fibre and finished with a jersey collar.',
  },
  {
    title: 'Cotton Poplin Shirt', subtitle: 'Classic collar, French cuff', price: 8500, compareAt: null,
    category: 'dresses', collections: ['icons'], colours: ['Ivory', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Two-ply cotton poplin, 110gsm', care: 'Machine wash cool. Iron on the reverse while damp.',
    fit: 'Neat through the shoulder with room at the hip.', tags: ['core', 'cotton'],
    description: 'A shirt cut from two-ply poplin with a collar that holds without fusing, single-needle side seams and a French cuff you can turn back.',
  },
  {
    title: 'Knitted Silk Tank', subtitle: 'Silk and cotton blend', price: 9900, compareAt: null,
    category: 'knitwear', collections: ['resort-26'], colours: ['Ivory', 'Sage', 'Ink'], sizes: ['XS', 'S', 'M', 'L'],
    material: '60% silk, 40% cotton', care: 'Hand wash cool. Dry flat.',
    fit: 'Close but not tight. True to size.', tags: ['knitwear', 'resort'],
    description: 'A fine-gauge tank knitted from a silk-cotton blend so it holds a dry hand in heat, with rolled edges rather than ribbing.',
  },
  {
    title: 'Belted Wool Coat', subtitle: 'Wrap front, no buttons', price: 27500, compareAt: null,
    category: 'outerwear', collections: ['the-atelier-edit'], colours: ['Charcoal', 'Warm Grey'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Virgin wool melton, 640gsm', care: 'Dry clean seasonally. Brush the nap after wear.',
    fit: 'Wraps deep at the front. Take your usual size.', tags: ['outerwear', 'winter'],
    description: 'A wrap coat with no closure but the belt, cut long from a melton dense enough to stand on its own and finished with bound pockets.',
  },
  {
    title: 'Cropped Tailored Vest', subtitle: 'Wool crepe, welt pockets', price: 11900, compareAt: null,
    category: 'blazers-jackets', collections: ['icons'], colours: ['Indigo', 'Ink'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Wool crepe, 240gsm; bemberg back', care: 'Dry clean. Steam to reset the front edge.',
    fit: 'Cropped at the high hip. Size up to layer over a shirt.', tags: ['tailoring', 'ss26'],
    newArrival: true,
    description: 'A vest cut from the blazer cloth and cropped at the high hip, with jetted welt pockets, a buckled back strap and a fully bound interior.',
  },
  {
    title: 'Fluid Satin Trouser', subtitle: 'Elastic waist, wide leg', price: 12900, compareAt: 14900,
    category: 'trousers', collections: ['resort-26'], colours: ['Ink', 'Indigo'], sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Viscose satin, 140gsm', care: 'Dry clean. Cool iron on the reverse.',
    fit: 'Sits high on a covered elastic. Falls straight and wide.', tags: ['resort', 'occasion'],
    description: 'A pull-on trouser in a viscose satin heavy enough to hang, with a covered elastic waist and a leg cut wide enough to read as a skirt.',
  },
  {
    title: 'Cashmere Travel Wrap', subtitle: 'Oversized, fringed edge', price: 19500, compareAt: null,
    category: 'knitwear', collections: ['made-to-last', 'the-atelier-edit'], colours: ['Charcoal', 'Ivory', 'Sage'], sizes: ['S', 'M', 'L'],
    material: '100% cashmere, brushed', care: 'Dry clean or hand wash cool. Comb the fringe straight.',
    fit: 'One generous size, offered in three weights.', tags: ['knitwear', 'winter', 'gift'],
    description: 'Two metres of brushed cashmere with a hand-knotted fringe — a blanket that passes for a scarf on a cold flight.',
  },
  {
    title: 'Structured Midi Dress', subtitle: 'Ponte knit, seamed bodice', price: 15900, compareAt: null,
    category: 'dresses', collections: ['icons', 'made-to-last'], colours: ['Ink', 'Indigo', 'Charcoal'], sizes: ['XS', 'S', 'M', 'L'],
    material: 'Italian ponte, 320gsm', care: 'Machine wash cool on a delicate cycle. Dry flat.',
    fit: 'Follows the body through the bodice, eases at the skirt.', tags: ['core', 'workwear'],
    featured: true,
    description: 'A ponte dress engineered like tailoring: princess seams through the bodice, a bonded neckline that never gapes and a hem weighted to hang square.',
  },
]

const COLOUR_ORDER = ['Indigo', 'Ink', 'Charcoal', 'Ivory', 'Sage', 'Warm Grey']

const skuCode = (title) =>
  title.split(/\s+/).filter(Boolean).slice(0, 3).map((word) => word[0]).join('').toUpperCase()

const colourCode = (colour) => colour.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()

export const slugify = (value = '') =>
  String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/* -------------------------------------------------------------------------- */
/* Content pages                                                              */
/* -------------------------------------------------------------------------- */

const CONTENT_PAGES = [
  {
    key: 'home',
    title: 'Dayedes — Quiet luxury, made in India',
    seo: { title: 'Dayedes — Contemporary womenswear, made in India', description: 'Considered womenswear cut and finished in our Mumbai atelier. By application only.' },
    sections: [
      { type: 'hero', data: { eyebrow: 'Spring/Summer 26', heading: 'Cloth that earns its keep', subheading: 'Cut in Mumbai, in runs small enough that we know every piece that leaves the atelier.', image: img(1, 2000), cta: { label: 'Enter the shop', href: '/shop' }, align: 'left' } },
      { type: 'featured-products', data: { heading: 'New this season', collectionSlug: 'resort-26', limit: 8, showPrices: true } },
      { type: 'editorial', data: { heading: 'Eighteen hours in every coat', body: 'Our overcoats are built on a floating canvas front, hand-felled at the facings and finished without a lining. It takes eighteen hours. It also takes twenty years off the pile.', image: img(5, 1600), reverse: false } },
      { type: 'quote', data: { quote: 'We would rather look after a smaller number of clients properly.', attribution: 'Aditi Raman, founder' } },
      { type: 'featured-products', data: { heading: 'The Atelier Edit', collectionSlug: 'the-atelier-edit', limit: 4, showPrices: true } },
      { type: 'newsletter', data: { heading: 'Two letters a season', body: 'Notes from the atelier when there is something worth saying. Nothing else.', buttonLabel: 'Subscribe' } },
    ],
  },
  {
    key: 'about',
    title: 'Our story',
    seo: { title: 'About Dayedes', description: 'A small house making considered womenswear in Mumbai since 2024.' },
    sections: [
      { type: 'hero', data: { eyebrow: 'The house', heading: 'A small house in Colaba', subheading: 'Founded in 2024 by Aditi Raman, after fifteen years spent watching good cloth wasted on bad construction.', image: img(11, 2000), cta: { label: '', href: '' }, align: 'center' } },
      { type: 'editorial', data: { heading: 'Makers & mills', body: 'Our wool comes from two mills in Biella, our cashmere is knitted in Ludhiana, and our linen is woven in Kerala. Everything is cut and finished in a single atelier on Sassoon Dock Lane by nineteen people we know by name.', image: img(14, 1600), reverse: true } },
      { type: 'split', data: { leftHeading: 'Responsibility', leftBody: 'We make to order wherever we can, repair for free in the first two years, and take back anything we made for recycling.', rightHeading: 'Pricing', rightBody: 'We publish our margin. A ₹24,500 blazer carries roughly ₹9,100 of cloth and labour; the rest is the studio, the shipping and the taxes.' } },
    ],
  },
  {
    key: 'faq',
    title: 'Frequently asked questions',
    seo: { title: 'FAQ — Dayedes', description: 'Answers on ordering, sizing, delivery, returns and care.' },
    sections: [
      { type: 'faq-list', data: { heading: 'Orders & account', category: 'Orders & account' } },
      { type: 'faq-list', data: { heading: 'Sizing & fit', category: 'Sizing & fit' } },
      { type: 'faq-list', data: { heading: 'Delivery', category: 'Delivery' } },
      { type: 'faq-list', data: { heading: 'Returns & care', category: 'Returns & care' } },
    ],
  },
  {
    key: 'contact',
    title: 'Contact',
    seo: { title: 'Contact Dayedes', description: 'Speak to our client team in Mumbai.' },
    sections: [
      { type: 'contact-form', data: { heading: 'Write to us', body: 'Our client team answers within one working day, Monday to Saturday, 10:00–18:30 IST.', showOrderNumber: true } },
      { type: 'split', data: { leftHeading: 'Atelier', leftBody: '14 Sassoon Dock Lane, Colaba, Mumbai 400005. Visits by appointment.', rightHeading: 'Client team', rightBody: 'clients@dayedes.com · +91 22 4890 1200' } },
    ],
  },
  {
    key: 'shipping-info',
    title: 'Shipping',
    seo: { title: 'Shipping — Dayedes', description: 'Delivery timelines and charges across India.' },
    sections: [
      { type: 'richtext', data: { heading: 'Within India', body: 'Standard delivery reaches most addresses in four to six working days and is complimentary above ₹5,000. Express reaches the eight metros in one to two working days for ₹299.' } },
      { type: 'richtext', data: { heading: 'White glove', body: 'In Mumbai, Delhi and Bengaluru we will hand-deliver, wait while you try, and take back anything that does not work. Choose it at checkout.' } },
      { type: 'richtext', data: { heading: 'International', body: 'On request. Write to clients@dayedes.com with the pieces and your address and we will quote duties and freight before you commit.' } },
    ],
  },
  {
    key: 'returns',
    title: 'Returns & exchanges',
    seo: { title: 'Returns — Dayedes', description: 'Fourteen days to change your mind, free of charge within India.' },
    sections: [
      { type: 'richtext', data: { heading: 'Fourteen days', body: 'Return anything unworn with its tags within fourteen days of delivery. Returns within India are free and collected from your address.' } },
      { type: 'richtext', data: { heading: 'Refunds', body: 'Five working days from the parcel reaching us, back to the original payment method. Cash-on-delivery orders are refunded by bank transfer.' } },
      { type: 'richtext', data: { heading: 'Repairs', body: 'The first repair within two years is free. After that we charge only what the work costs us.' } },
    ],
  },
  {
    key: 'size-guide',
    title: 'Size guide',
    seo: { title: 'Size guide — Dayedes', description: 'Measurements in centimetres, and how our pieces are meant to fit.' },
    sections: [
      { type: 'richtext', data: { heading: 'How we cut', body: 'Every piece is cut on a 175cm fit model. Tailoring is close through the waist and easy through the shoulder; knitwear skims. Between sizes, take the larger for tailoring and the smaller for knitwear.' } },
      { type: 'richtext', data: { heading: 'Body measurements (cm)', body: 'XS — bust 82, waist 64, hip 90. S — 86 / 68 / 94. M — 90 / 72 / 98. L — 96 / 78 / 104. XL — 102 / 84 / 110.' } },
    ],
  },
  {
    key: 'privacy-policy',
    title: 'Privacy policy',
    seo: { title: 'Privacy policy — Dayedes', description: 'What we collect, why, and how to have it removed.' },
    body: '<h2>What we collect</h2><p>Your name, contact details, delivery addresses and order history. Payment details are handled by our payment processor and never touch our servers.</p><h2>Why</h2><p>To review your application, take and deliver your order, and answer you when you write to us. We do not sell data and we do not run third-party advertising trackers.</p><h2>Your rights</h2><p>Write to privacy@dayedes.com to see, correct or delete everything we hold. We answer within thirty days.</p>',
    sections: [
      { type: 'richtext', data: { heading: 'What we collect', body: 'Your name, contact details, delivery addresses and order history. Payment details are handled by our payment processor and never touch our servers.' } },
      { type: 'richtext', data: { heading: 'Your rights', body: 'Write to privacy@dayedes.com to see, correct or delete everything we hold. We answer within thirty days.' } },
    ],
  },
  {
    key: 'terms-conditions',
    title: 'Terms & conditions',
    seo: { title: 'Terms & conditions — Dayedes', description: 'The terms on which we sell.' },
    body: '<h2>Accounts</h2><p>The Dayedes shop is open by application. We review each application by hand and may decline one without giving a reason.</p><h2>Prices and payment</h2><p>All prices are in Indian rupees and include GST at the prevailing rate.</p><h2>Governing law</h2><p>These terms are governed by the laws of India, and the courts at Mumbai have exclusive jurisdiction.</p>',
    sections: [
      { type: 'richtext', data: { heading: 'Accounts', body: 'The Dayedes shop is open by application. We review each application by hand and may decline one without giving a reason. Approved accounts are personal to you; please do not share your sign-in.' } },
      { type: 'richtext', data: { heading: 'Prices and payment', body: 'All prices are in Indian rupees and include GST at the prevailing rate. We take payment by card, UPI, netbanking or cash on delivery.' } },
      { type: 'richtext', data: { heading: 'Availability and errors', body: 'Our pieces are made in small runs and can sell out while you are at the checkout. If we cannot fulfil an order we will tell you within one working day and refund you in full.' } },
      { type: 'richtext', data: { heading: 'Governing law', body: 'These terms are governed by the laws of India, and the courts at Mumbai have exclusive jurisdiction.' } },
    ],
  },
]

const FAQS = [
  { category: 'Orders & account', question: 'Why do I need to apply for an account?', answer: 'We make in small runs, and we would rather look after a smaller number of clients properly. Every application is read by our client team, usually within one working day.' },
  { category: 'Orders & account', question: 'How long does approval take?', answer: 'One working day in almost every case. If we need to ask you something first, we will write to the address you registered with.' },
  { category: 'Orders & account', question: 'Can I change or cancel an order?', answer: 'Yes, while the order still reads pending or confirmed — cancel it from your account, or write to us. Once it is picked and packed we can no longer stop it, but you can still return it free of charge.' },
  { category: 'Orders & account', question: 'Do you take cash on delivery?', answer: 'We do, anywhere in India, on orders up to ₹50,000. Card, UPI and netbanking are also available at checkout.' },
  { category: 'Sizing & fit', question: 'How do your sizes run?', answer: 'True to size, cut on a 175cm fit model. Tailoring is close through the waist and easy through the shoulder; knitwear skims. Between sizes, take the larger for tailoring and the smaller for knitwear.' },
  { category: 'Sizing & fit', question: 'Will you alter something for me?', answer: 'Yes. Trousers arrive with an unfinished hem, and we will finish them to your height at no charge. For other alterations write to clients@dayedes.com and we will quote before we start.' },
  { category: 'Sizing & fit', question: 'Can I try before I buy?', answer: 'In Mumbai, Delhi and Bengaluru, choose the white-glove option at checkout. We hand-deliver, wait while you try, and take back anything that does not work.' },
  { category: 'Delivery', question: 'When will my order arrive?', answer: 'Standard delivery reaches most Indian addresses in four to six working days and is free above ₹5,000. Express reaches the eight metros in one to two working days.' },
  { category: 'Delivery', question: 'Do you ship internationally?', answer: 'On request. Write to clients@dayedes.com with the pieces and your address and we will quote duties and freight before you commit.' },
  { category: 'Delivery', question: 'Can I track my parcel?', answer: 'Yes — you will receive a tracking link when the parcel is collected, and you can follow it from your account at any time.' },
  { category: 'Returns & care', question: 'What is your returns window?', answer: 'Fourteen days from delivery, unworn and with tags attached. Returns within India are free and collected from your address.' },
  { category: 'Returns & care', question: 'How long do refunds take?', answer: 'Five working days from the parcel reaching us, back to the original payment method. Cash-on-delivery orders are refunded by bank transfer.' },
  { category: 'Returns & care', question: 'Do you repair your clothes?', answer: 'Always. The first repair within two years is free; after that we charge only what the work costs us. Write to us and we will arrange collection.' },
  { category: 'Returns & care', question: 'How should I care for cashmere and silk?', answer: 'Hand wash cashmere cool with a wool detergent and dry it flat, out of the sun. Silk prefers dry cleaning, though our 19-momme pieces take a cold hand wash well. Never wring either.' },
]

export const DEFAULT_SETTINGS = {
  storeName: 'Dayedes',
  tagline: 'Quiet luxury, made in India.',
  logoUrl: '/logo-dayedes.png',
  supportEmail: 'clients@dayedes.com',
  supportPhone: '+91 22 4890 1200',
  addressLines: ['Dayedes Atelier', '14 Sassoon Dock Lane, Colaba', 'Mumbai 400005, Maharashtra, India'],
  copyrightText: '© 2026 Dayedes. All rights reserved.',
  legalEntityName: 'Dayedes Atelier Private Limited',
  gstin: '27AAJCD4821K1ZP',
  cin: 'U18101MH2024PTC418902',
  socials: {
    instagram: 'https://instagram.com/dayedes',
    facebook: 'https://facebook.com/dayedes',
    pinterest: 'https://pinterest.com/dayedes',
    linkedin: 'https://linkedin.com/company/dayedes',
  },
  footerColumns: [
    { heading: 'Shop', links: [
      { label: 'New arrivals', href: '/shop?sort=newest' },
      { label: 'Dresses', href: '/shop/dresses' },
      { label: 'Tailoring', href: '/shop/tailoring' },
      { label: 'Knitwear', href: '/shop/knitwear' },
      { label: 'The Atelier Edit', href: '/collections/the-atelier-edit' },
    ] },
    { heading: 'Client care', links: [
      { label: 'Contact', href: '/contact' },
      { label: 'Shipping', href: '/shipping-info' },
      { label: 'Returns & exchanges', href: '/returns' },
      { label: 'Size guide', href: '/size-guide' },
      { label: 'FAQ', href: '/faq' },
    ] },
    { heading: 'House', links: [
      { label: 'Our story', href: '/about' },
      { label: 'Makers & mills', href: '/about#makers' },
      { label: 'Responsibility', href: '/about#responsibility' },
      { label: 'Careers', href: '/contact?subject=Careers' },
    ] },
    { heading: 'Legal', links: [
      { label: 'Privacy policy', href: '/privacy-policy' },
      { label: 'Terms & conditions', href: '/terms-conditions' },
      { label: 'Returns policy', href: '/returns' },
    ] },
  ],
  announcementBar: {
    enabled: true,
    text: 'Complimentary shipping on orders above ₹5,000 · Made to last, made in India',
    href: '/shop',
  },
  currency: 'INR',
  taxRatePercent: 18,
  freeShippingThreshold: 500000,
  registrationApprovalRequired: true,
  registrationPendingMessage:
    'Thank you for requesting access to Dayedes. Our client team reviews every application by hand — you will hear from us within one working day.',
}

export const PERMISSIONS = [
  { key: 'products.read', label: 'View products' },
  { key: 'products.write', label: 'Create & edit products' },
  { key: 'inventory.write', label: 'Adjust inventory' },
  { key: 'orders.read', label: 'View orders' },
  { key: 'orders.write', label: 'Update & refund orders' },
  { key: 'customers.read', label: 'View customers' },
  { key: 'customers.approve', label: 'Approve & reject customers' },
  { key: 'content.write', label: 'Edit content, FAQs & messages' },
  { key: 'discounts.write', label: 'Manage discounts' },
  { key: 'reports.read', label: 'View reports' },
  { key: 'settings.write', label: 'Edit store settings' },
  { key: 'users.write', label: 'Manage staff accounts' },
  { key: 'media.write', label: 'Upload & delete media' },
  { key: 'import.write', label: 'Run bulk imports' },
]

export const PERMISSION_KEYS = PERMISSIONS.map((permission) => permission.key)

export const ROLE_DEFINITIONS = [
  { key: 'staff', label: 'Staff', implicitAll: false },
  { key: 'admin', label: 'Admin', implicitAll: true },
  { key: 'superadmin', label: 'Superadmin', implicitAll: true },
]

/** The signed-in demo operator. */
export const DEMO_USER = {
  id: 'usr_demo_aarav',
  firstName: 'Aarav',
  lastName: 'Shah',
  email: 'aarav@dayedes.com',
  phone: '+91 98200 41180',
  company: 'Dayedes Atelier Private Limited',
  role: 'superadmin',
  status: 'approved',
  permissions: PERMISSION_KEYS.slice(),
  addresses: [],
  defaultAddressId: null,
  approvedAt: null,
  rejectionReason: null,
  createdAt: null,
  lastLoginAt: null,
}

const STAFF_DEFS = [
  { id: 'usr_demo_meera', firstName: 'Meera', lastName: 'Subramanian', email: 'meera@dayedes.com', role: 'staff', permissions: ['products.read', 'products.write', 'inventory.write', 'import.write', 'media.write', 'orders.read'] },
  { id: 'usr_demo_rohan', firstName: 'Rohan', lastName: 'Bhatt', email: 'rohan@dayedes.com', role: 'staff', permissions: ['orders.read', 'orders.write', 'customers.read', 'customers.approve', 'content.write', 'reports.read'] },
  { id: 'usr_demo_aditi', firstName: 'Aditi', lastName: 'Raman', email: 'aditi@dayedes.com', role: 'admin', permissions: [] },
]

const CUSTOMER_DEFS = [
  { firstName: 'Ananya', lastName: 'Krishnan', email: 'ananya.krishnan@example.com', city: 'Mumbai', state: 'Maharashtra', postalCode: '400026', status: 'approved', company: 'Krishnan & Co.', joinedDaysAgo: 240 },
  { firstName: 'Ishita', lastName: 'Mehra', email: 'ishita.mehra@example.com', city: 'New Delhi', state: 'Delhi', postalCode: '110024', status: 'approved', joinedDaysAgo: 168 },
  { firstName: 'Farah', lastName: 'Qureshi', email: 'farah.qureshi@example.com', city: 'Bengaluru', state: 'Karnataka', postalCode: '560025', status: 'approved', company: 'Studio Qureshi', joinedDaysAgo: 96 },
  { firstName: 'Nandini', lastName: 'Rao', email: 'nandini.rao@example.com', city: 'Hyderabad', state: 'Telangana', postalCode: '500034', status: 'approved', joinedDaysAgo: 61 },
  { firstName: 'Kavya', lastName: 'Iyer', email: 'kavya.iyer@example.com', city: 'Chennai', state: 'Tamil Nadu', postalCode: '600028', status: 'pending', joinedDaysAgo: 5, reason: 'I have been reading about the atelier for a year. I would like to start with the wide-leg wool trouser and the cashmere crew, and I am happy to be measured in person — I am in Chennai but travel to Mumbai monthly.' },
  { firstName: 'Simran', lastName: 'Gill', email: 'simran.gill@example.com', city: 'Chandigarh', state: 'Punjab', postalCode: '160009', status: 'pending', joinedDaysAgo: 3, reason: 'A friend wears the wide-leg trouser and I would like to order two, plus the belted wool coat before winter. I understand the made-to-order lead time.' },
  { firstName: 'Tara', lastName: 'Fernandes', email: 'tara.fernandes@example.com', city: 'Panaji', state: 'Goa', postalCode: '403001', status: 'pending', company: 'Assagao Studio', joinedDaysAgo: 1, reason: 'Buying for a small boutique in Assagao — six to eight pieces per season, resort-weight only. Happy to share our GST registration and previous stockist references.' },
  { firstName: 'Vaishnavi', lastName: 'Desai', email: 'vaishnavi.desai@example.com', city: 'Surat', state: 'Gujarat', postalCode: '395007', status: 'rejected', joinedDaysAgo: 26, reason: 'Bulk purchase for resale on a marketplace.', rejectionReason: 'Application appears to be for wholesale resale; please contact our trade team at trade@dayedes.com.' },
]

const GUEST_NAMES = [
  ['Riya', 'Malhotra'], ['Sanya', 'Kapoor'], ['Prisha', 'Nair'], ['Diya', 'Sen'],
  ['Aisha', 'Rahman'], ['Neha', 'Bose'], ['Anjali', 'Pillai'], ['Meher', 'Kaur'],
  ['Sara', 'Dhawan'], ['Trisha', 'Menon'], ['Zoya', 'Ansari'], ['Rhea', 'Chatterjee'],
]

const CITIES = [
  { city: 'Mumbai', state: 'Maharashtra', postalCode: '400026' },
  { city: 'New Delhi', state: 'Delhi', postalCode: '110024' },
  { city: 'Bengaluru', state: 'Karnataka', postalCode: '560025' },
  { city: 'Hyderabad', state: 'Telangana', postalCode: '500034' },
  { city: 'Chennai', state: 'Tamil Nadu', postalCode: '600028' },
  { city: 'Pune', state: 'Maharashtra', postalCode: '411001' },
  { city: 'Kolkata', state: 'West Bengal', postalCode: '700019' },
  { city: 'Ahmedabad', state: 'Gujarat', postalCode: '380009' },
]

const CARRIERS = ['Delhivery', 'Bluedart', 'DTDC', 'Ecom Express', 'Shiprocket']

const SHIPPING_OPTIONS = [
  { id: 'standard', name: 'Standard delivery', amount: 0 },
  { id: 'express', name: 'Express delivery', amount: 29900 },
  { id: 'white-glove', name: 'White glove', amount: 99900 },
]

const DISCOUNT_DEFS = [
  { code: 'WELCOME10', description: 'Ten per cent for a first order, on orders above ₹8,000.', type: 'percentage', value: 10, minSubtotal: rupees(8000), perCustomerLimit: 1, usageLimit: 500, isActive: true },
  { code: 'ATELIER1500', description: '₹1,500 off The Atelier Edit, above ₹20,000.', type: 'fixed', value: rupees(1500), minSubtotal: rupees(20000), perCustomerLimit: null, usageLimit: 100, isActive: true },
  { code: 'SHIPFREE', description: 'Complimentary express delivery, any order.', type: 'free_shipping', value: 0, minSubtotal: 0, perCustomerLimit: null, usageLimit: null, isActive: false },
]

/** The 12 hand-shaped orders that guarantee every status is represented. */
const ORDER_PLAN = [
  { status: 'pending', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', method: 'cod', daysAgo: 0 },
  { status: 'pending', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', method: 'cod', daysAgo: 1 },
  { status: 'confirmed', paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled', method: 'razorpay', daysAgo: 2 },
  { status: 'confirmed', paymentStatus: 'authorized', fulfillmentStatus: 'unfulfilled', method: 'razorpay', daysAgo: 4 },
  { status: 'processing', paymentStatus: 'paid', fulfillmentStatus: 'partially_fulfilled', method: 'razorpay', daysAgo: 6 },
  { status: 'shipped', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'razorpay', daysAgo: 9, tracking: true },
  { status: 'shipped', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'cod', daysAgo: 12, tracking: true },
  { status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'razorpay', daysAgo: 18, tracking: true },
  { status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'cod', daysAgo: 25, tracking: true },
  { status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'razorpay', daysAgo: 33, tracking: true },
  { status: 'cancelled', paymentStatus: 'failed', fulfillmentStatus: 'unfulfilled', method: 'cod', daysAgo: 40 },
  { status: 'refunded', paymentStatus: 'refunded', fulfillmentStatus: 'returned', method: 'razorpay', daysAgo: 52 },
]

/** Status mix for the generated background history, by age in days. */
function backgroundStatus(rng, daysAgo) {
  const roll = rng()
  if (daysAgo <= 2) {
    if (roll < 0.45) return { status: 'pending', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled' }
    return { status: 'confirmed', paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled' }
  }
  if (daysAgo <= 5) {
    if (roll < 0.2) return { status: 'confirmed', paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled' }
    if (roll < 0.75) return { status: 'processing', paymentStatus: 'paid', fulfillmentStatus: 'partially_fulfilled' }
    return { status: 'cancelled', paymentStatus: 'failed', fulfillmentStatus: 'unfulfilled' }
  }
  if (daysAgo <= 12) {
    if (roll < 0.7) return { status: 'shipped', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled' }
    if (roll < 0.9) return { status: 'processing', paymentStatus: 'paid', fulfillmentStatus: 'partially_fulfilled' }
    return { status: 'cancelled', paymentStatus: 'failed', fulfillmentStatus: 'unfulfilled' }
  }
  if (roll < 0.88) return { status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled' }
  if (roll < 0.95) return { status: 'refunded', paymentStatus: 'refunded', fulfillmentStatus: 'returned' }
  return { status: 'cancelled', paymentStatus: 'failed', fulfillmentStatus: 'unfulfilled' }
}

/* -------------------------------------------------------------------------- */
/* Builders                                                                   */
/* -------------------------------------------------------------------------- */

function buildTaxonomy() {
  const categories = CATEGORY_DEFS.map((def, index) => ({
    id: `cat_${def.slug.replace(/-/g, '_')}`,
    name: def.name,
    slug: def.slug,
    description: def.description,
    image: def.image,
    parentSlug: def.parent || null,
    position: index + 1,
    productCount: 0,
  }))
  for (const category of categories) {
    category.parentId = category.parentSlug
      ? categories.find((c) => c.slug === category.parentSlug)?.id || null
      : null
  }

  const collections = COLLECTION_DEFS.map((def, index) => ({
    id: `col_${def.slug.replace(/-/g, '_')}`,
    name: def.name,
    slug: def.slug,
    description: def.description,
    image: def.image,
    isFeatured: !!def.isFeatured,
    position: index + 1,
    productCount: 0,
  }))

  return { categories, collections }
}

function buildProducts(categories, collections, now) {
  return PRODUCT_DEFS.map((def, index) => {
    const slug = slugify(def.title)
    const id = `prd_${slug.replace(/-/g, '_')}`
    const category = categories.find((c) => c.slug === def.category) || null
    const productCollections = collections.filter((c) => def.collections.includes(c.slug))

    const combos = []
    for (const colour of def.colours) for (const size of def.sizes) combos.push({ colour, size })
    const cap = 3 + (index % 4) // 3–6 variants per product
    const chosen = combos.slice(0, Math.max(3, Math.min(cap, combos.length)))

    const variants = chosen.map((combo, variantIndex) => {
      const sku = `DYD-${skuCode(def.title)}-${colourCode(combo.colour)}-${combo.size}`
      // A deliberate handful of sold-out and low-stock variants.
      const raw = seededInt(sku, 0, 26)
      const quantity = (index + variantIndex) % 11 === 0 ? 0 : (index + variantIndex) % 7 === 0 ? seededInt(`${sku}-low`, 1, 4) : raw
      return {
        id: `var_${id}_${variantIndex}`,
        sku,
        title: `${combo.colour} / ${combo.size}`,
        options: { Size: combo.size, Colour: combo.colour },
        price: rupees(def.price),
        compareAtPrice: def.compareAt ? rupees(def.compareAt) : null,
        inventoryQuantity: quantity,
        reserved: quantity > 3 ? seededInt(`${sku}-r`, 0, 3) : 0,
        incoming: quantity <= 4 ? seededInt(`${sku}-i`, 0, 18) : 0,
        lowStockThreshold: 4,
        allowBackorder: false,
        weightGrams: seededInt(`${sku}-w`, 180, 1400),
        barcode: `890${seededInt(sku, 1000000000, 9999999999)}`,
        image: null,
      }
    })

    const imageCount = 3 + (index % 2)
    const images = Array.from({ length: imageCount }, (_, imageIndex) => ({
      id: `img_${id}_${imageIndex}`,
      key: `products/${slug}-${imageIndex + 1}.jpg`,
      url: img(index * 3 + imageIndex),
      alt: `${def.title} — view ${imageIndex + 1}`,
      position: imageIndex,
      isPrimary: imageIndex === 0,
    }))

    const prices = variants.map((variant) => variant.price)
    const createdAt = now - (HISTORY_DAYS + 30 - index * 3) * DAY
    const status = index === 22 ? 'draft' : index === 23 ? 'archived' : 'published'

    return {
      id,
      slug,
      handle: slug,
      title: def.title,
      subtitle: def.subtitle,
      description: def.description,
      status,
      categoryId: category?.id || null,
      category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
      collections: productCollections.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
      images,
      thumbnail: images[0].url,
      priceRange: { min: Math.min(...prices), max: Math.max(...prices) },
      currency: 'INR',
      compareAtPrice: def.compareAt ? rupees(def.compareAt) : null,
      options: [
        { name: 'Size', values: [...new Set(chosen.map((c) => c.size))] },
        { name: 'Colour', values: [...new Set(chosen.map((c) => c.colour))].sort((a, b) => COLOUR_ORDER.indexOf(a) - COLOUR_ORDER.indexOf(b)) },
      ],
      variants,
      material: def.material,
      careInstructions: def.care,
      fitNotes: def.fit,
      sizeGuideKey: 'womens-apparel',
      tags: def.tags,
      isFeatured: !!def.featured,
      isNewArrival: !!def.newArrival,
      rating: { average: 4 + (seededInt(slug, 0, 9) / 10), count: seededInt(`${slug}-c`, 4, 48) },
      seo: { title: `${def.title} — Dayedes`, description: def.description.slice(0, 155) },
      createdAt: iso(createdAt),
      updatedAt: iso(now - seededInt(`${slug}-u`, 0, 40) * DAY),
    }
  })
}

function buildAddress(person, place) {
  return {
    id: `adr_${slugify(person.email || person.firstName)}`,
    label: 'Home',
    firstName: person.firstName,
    lastName: person.lastName,
    line1: `${seededInt(`${person.email}-h`, 2, 88)} ${pickStatic(person.email, ['Altamount Road', 'Sassoon Dock Lane', 'Golf Links', 'Lavelle Road', 'Boat Club Road', 'Banjara Hills Road No. 2'])}`,
    line2: pickStatic(`${person.email}-2`, ['Apartment 4B', 'Second floor', '', 'Flat 11', '']),
    city: place.city,
    state: place.state,
    postalCode: place.postalCode,
    country: 'IN',
    phone: `+91 9${seededInt(`${person.email}-p`, 100000000, 899999999)}`,
    isDefault: true,
  }
}

function pickStatic(seed, list) {
  return list[hashString(seed) % list.length]
}

function buildCustomers(now) {
  return CUSTOMER_DEFS.map((def, index) => {
    const place = { city: def.city, state: def.state, postalCode: def.postalCode }
    const createdAt = now - def.joinedDaysAgo * DAY
    const approvedAt =
      def.status === 'approved' ? createdAt + seededInt(`${def.email}-a`, 3, 30) * 3600000
        : def.status === 'rejected' ? createdAt + seededInt(`${def.email}-r`, 4, 40) * 3600000
          : null
    return {
      id: `cus_${slugify(def.email.split('@')[0])}`,
      firstName: def.firstName,
      lastName: def.lastName,
      email: def.email,
      phone: `+91 9${seededInt(`${def.email}-ph`, 100000000, 899999999)}`,
      company: def.company || '',
      role: 'customer',
      status: def.status,
      permissions: [],
      reason: def.reason || '',
      rejectionReason: def.rejectionReason || null,
      approvedAt: approvedAt ? iso(approvedAt) : null,
      createdAt: iso(createdAt),
      lastLoginAt: def.status === 'approved' ? iso(now - seededInt(`${def.email}-l`, 1, 14) * DAY) : null,
      tags: def.status === 'approved' && index === 0 ? ['vip', 'mumbai'] : def.company ? ['trade'] : [],
      internalNotes: index === 0 ? 'Long-standing client. Prefers a call before a made-to-order piece ships.' : '',
      customerGroup: def.company ? 'Trade' : 'Standard',
      addresses: [buildAddress(def, place)],
      defaultAddressId: `adr_${slugify(def.email)}`,
    }
  })
}

function buildStaff(now) {
  const operator = {
    ...DEMO_USER,
    createdAt: iso(now - 420 * DAY),
    lastLoginAt: iso(now - 2 * 3600000),
    approvedAt: iso(now - 420 * DAY),
  }
  const rest = STAFF_DEFS.map((def, index) => ({
    ...def,
    phone: '',
    company: '',
    status: 'approved',
    addresses: [],
    defaultAddressId: null,
    approvedAt: iso(now - (300 - index * 40) * DAY),
    rejectionReason: null,
    createdAt: iso(now - (300 - index * 40) * DAY),
    lastLoginAt: iso(now - seededInt(`${def.email}-login`, 1, 96) * 3600000),
  }))
  return [operator, ...rest]
}

function buildDiscounts(now) {
  return DISCOUNT_DEFS.map((def, index) => ({
    id: `dsc_${def.code.toLowerCase()}`,
    code: def.code,
    description: def.description,
    type: def.type,
    value: def.value,
    minSubtotal: def.minSubtotal,
    startsAt: iso(now - (120 - index * 20) * DAY),
    endsAt: index === 1 ? iso(now + 21 * DAY) : null,
    usageLimit: def.usageLimit,
    usageCount: 0,
    perCustomerLimit: def.perCustomerLimit,
    appliesTo: index === 1 ? { type: 'categories', ids: [] } : { type: 'all', ids: [] },
    isActive: def.isActive,
    createdAt: iso(now - (120 - index * 20) * DAY),
    updatedAt: iso(now - (30 - index * 5) * DAY),
  }))
}

function orderTimeline(order, now) {
  const entries = [{ type: 'placed', message: `Order placed · ${order.paymentMethod === 'cod' ? 'cash on delivery' : 'Razorpay'}`, at: order.placedAt, by: 'Storefront' }]
  const placed = new Date(order.placedAt).getTime()
  const step = (hours, type, message, by) => {
    const at = placed + hours * 3600000
    if (at <= now) entries.push({ type, message, at: iso(at), by })
  }
  if (order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') {
    step(0.2, 'payment', `Payment captured — ${order.payment?.paymentId || 'cash on delivery'}`, 'Razorpay')
  }
  if (order.paymentStatus === 'authorized') step(0.1, 'payment', 'Payment authorised, awaiting capture', 'Razorpay')
  if (order.paymentStatus === 'failed') step(0.3, 'payment', 'Payment attempt failed', 'Razorpay')
  if (['processing', 'shipped', 'delivered', 'refunded'].includes(order.status)) {
    step(6, 'status', 'Status changed to processing — picked in the atelier', 'Meera Subramanian')
  }
  if (['shipped', 'delivered', 'refunded'].includes(order.status)) {
    step(28, 'fulfilment', `Parcel collected by ${order.carrier || 'Delhivery'}${order.trackingNumber ? ` · ${order.trackingNumber}` : ''}`, 'Rohan Bhatt')
  }
  if (['delivered', 'refunded'].includes(order.status)) {
    step(96, 'status', 'Delivered and signed for', order.carrier || 'Delhivery')
  }
  if (order.status === 'refunded') {
    step(150, 'refund', `Refund of ₹${Math.round(order.total / 100).toLocaleString('en-IN')} issued — returned, unworn`, 'Aarav Shah')
  }
  if (order.status === 'cancelled') {
    step(3, 'status', 'Cancelled by the client before dispatch', 'Client')
  }
  return entries
}

function buildOrder({ id, sequence, plan, products, discounts, settings, rng, now }) {
  const placedAtMs = now - plan.daysAgo * DAY - Math.floor(rng() * 12 * 3600000)
  const buyer = plan.customer
  const place = buyer.addresses?.[0]
    ? { city: buyer.addresses[0].city, state: buyer.addresses[0].state, postalCode: buyer.addresses[0].postalCode }
    : pick(rng, CITIES)
  const address = buyer.addresses?.[0] || buildAddress(buyer, place)

  const itemCount = 1 + Math.floor(rng() * 2.6)
  const items = []
  const used = new Set()
  for (let i = 0; i < itemCount; i += 1) {
    const product = products[Math.floor(rng() * products.length)]
    if (!product || used.has(product.id)) continue
    used.add(product.id)
    const variant = product.variants[Math.floor(rng() * product.variants.length)]
    const quantity = rng() < 0.82 ? 1 : 2
    items.push({
      productId: product.id,
      variantId: variant.id,
      sku: variant.sku,
      title: product.title,
      variantTitle: variant.title,
      thumbnail: product.thumbnail,
      unitPrice: variant.price,
      quantity,
      lineTotal: variant.price * quantity,
    })
  }
  if (!items.length) {
    const product = products[0]
    const variant = product.variants[0]
    items.push({
      productId: product.id, variantId: variant.id, sku: variant.sku, title: product.title,
      variantTitle: variant.title, thumbnail: product.thumbnail, unitPrice: variant.price,
      quantity: 1, lineTotal: variant.price,
    })
  }

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0)
  const discount = rng() < 0.28 ? discounts[Math.floor(rng() * discounts.length)] : null
  let discountTotal = 0
  if (discount && subtotal >= (discount.minSubtotal || 0)) {
    if (discount.type === 'percentage') discountTotal = Math.round((subtotal * discount.value) / 100)
    else if (discount.type === 'fixed') discountTotal = Math.min(discount.value, subtotal)
  }
  const shippingOption = rng() < 0.12 ? SHIPPING_OPTIONS[2] : rng() < 0.3 ? SHIPPING_OPTIONS[1] : SHIPPING_OPTIONS[0]
  const freeShipping =
    subtotal - discountTotal >= settings.freeShippingThreshold || discount?.type === 'free_shipping'
  const shippingTotal = freeShipping ? 0 : shippingOption.amount
  const taxableBase = subtotal - discountTotal
  const taxTotal = Math.round((taxableBase * settings.taxRatePercent) / 100)
  const total = taxableBase + shippingTotal + taxTotal

  const order = {
    id,
    orderNumber: `DYD-${260000 + sequence}`,
    userId: buyer.id || null,
    email: buyer.email,
    customerName: `${buyer.firstName} ${buyer.lastName}`,
    status: plan.status,
    paymentStatus: plan.paymentStatus,
    fulfillmentStatus: plan.fulfillmentStatus,
    items,
    subtotal,
    discountTotal,
    shippingTotal,
    taxTotal,
    total,
    taxRatePercent: settings.taxRatePercent,
    currency: 'INR',
    discount: discountTotal || discount?.type === 'free_shipping'
      ? { code: discount.code, type: discount.type, value: discount.value }
      : null,
    shippingAddress: address,
    billingAddress: address,
    shippingMethod: { id: shippingOption.id, name: shippingOption.name, amount: shippingTotal },
    paymentMethod: plan.method,
    payment: plan.method === 'razorpay'
      ? { provider: 'razorpay', paymentId: `pay_${hashString(id).toString(36).toUpperCase().padStart(9, 'K')}`, orderId: `order_${hashString(`${id}o`).toString(36).toUpperCase()}` }
      : { provider: 'cod', paymentId: null },
    carrier: plan.tracking ? pick(rng, CARRIERS) : '',
    trackingNumber: plan.tracking ? `${seededInt(id, 1000000000, 9999999999)}` : '',
    trackingUrl: '',
    refunds: [],
    notes: [],
    guest: !buyer.id,
    placedAt: iso(placedAtMs),
    createdAt: iso(placedAtMs),
    updatedAt: iso(placedAtMs),
  }
  if (order.trackingNumber) {
    order.trackingUrl = `https://track.example.com/${order.carrier.toLowerCase().replace(/\s+/g, '')}/${order.trackingNumber}`
  }
  if (order.status === 'refunded') {
    order.refunds = [{ id: `ref_${id}`, amount: order.total, reason: 'Returned, unworn, within the fourteen-day window', at: iso(placedAtMs + 150 * 3600000), by: 'Aarav Shah' }]
  }
  order.timeline = orderTimeline(order, now)
  return order
}

function buildOrders(products, customers, discounts, settings, now) {
  const rng = makeRng(0x5eed1234)
  const approved = customers.filter((customer) => customer.status === 'approved')
  const guests = GUEST_NAMES.map(([firstName, lastName], index) => ({
    id: null,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
    addresses: [buildAddress({ firstName, lastName, email: `${firstName}${lastName}` }, CITIES[index % CITIES.length])],
  }))

  const orders = []
  let sequence = 1

  // Hand-shaped orders first: every status, payment state and fulfilment state.
  ORDER_PLAN.forEach((plan, index) => {
    orders.push(
      buildOrder({
        id: `ord_plan_${index}`,
        sequence: sequence++,
        plan: { ...plan, customer: approved[index % approved.length] },
        products,
        discounts,
        settings,
        rng,
        now,
      }),
    )
  })

  // Background history: one bucket per day for 90 days, with weekday/weekend
  // seasonality, a campaign spike and per-day noise so the charts have shape.
  for (let daysAgo = HISTORY_DAYS - 1; daysAgo >= 0; daysAgo -= 1) {
    const date = new Date(now - daysAgo * DAY)
    const weekday = date.getDay()
    const weekendBoost = weekday === 0 || weekday === 6 ? 1.45 : 1
    const payday = date.getDate() <= 3 ? 1.5 : 1
    const campaign = daysAgo >= 28 && daysAgo <= 34 ? 2.1 : 1
    const trend = 0.8 + ((HISTORY_DAYS - daysAgo) / HISTORY_DAYS) * 0.55
    const noise = 0.35 + rng() * 1.5
    const count = Math.max(0, Math.round(1.25 * weekendBoost * payday * campaign * trend * noise))
    for (let i = 0; i < count; i += 1) {
      const useRegistered = rng() < 0.55
      const customer = useRegistered
        ? approved[Math.floor(rng() * approved.length)]
        : guests[Math.floor(rng() * guests.length)]
      const statuses = backgroundStatus(rng, daysAgo)
      orders.push(
        buildOrder({
          id: `ord_h_${daysAgo}_${i}`,
          sequence: sequence++,
          plan: {
            ...statuses,
            daysAgo,
            method: rng() < 0.35 ? 'cod' : 'razorpay',
            tracking: ['shipped', 'delivered', 'refunded'].includes(statuses.status),
            customer,
          },
          products,
          discounts,
          settings,
          rng,
          now,
        }),
      )
    }
  }

  orders.sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt))
  // Renumber so the newest order carries the highest order number.
  const total = orders.length
  orders.forEach((order, index) => {
    order.orderNumber = `DYD-${260000 + total - index}`
  })
  return orders
}

function buildMedia(products, now) {
  const media = []
  products.forEach((product, productIndex) => {
    product.images.forEach((image, imageIndex) => {
      media.push({
        key: image.key,
        url: image.url,
        filename: image.key.split('/').pop(),
        size: seededInt(image.key, 180000, 2400000),
        contentType: 'image/jpeg',
        createdAt: iso(now - (productIndex * 2 + imageIndex) * 8 * 3600000),
      })
    })
  })
  // A few library-only assets (lookbook, campaign) so the grid is not just products.
  const extras = ['lookbook-ss26-01', 'lookbook-ss26-02', 'campaign-resort-01', 'campaign-resort-02', 'atelier-colaba-01', 'atelier-colaba-02', 'fabric-swatches-01', 'press-kit-cover']
  extras.forEach((name, index) => {
    media.push({
      key: `library/${name}.jpg`,
      url: img(index * 4 + 3, 1600),
      filename: `${name}.jpg`,
      size: seededInt(name, 400000, 3200000),
      contentType: 'image/jpeg',
      createdAt: iso(now - (index + 1) * 26 * 3600000),
    })
  })
  return media.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

function buildContentPages(now) {
  return CONTENT_PAGES.map((page, index) => ({
    key: page.key,
    title: page.title,
    published: true,
    body: page.body || '',
    seo: page.seo,
    sections: (page.sections || []).map((section, position) => ({
      id: `sec_${page.key}_${position}`,
      type: section.type,
      position,
      visible: true,
      data: section.data,
    })),
    updatedAt: iso(now - (index + 1) * 3 * DAY),
  }))
}

function buildFaqs(now) {
  const byCategory = new Map()
  return FAQS.map((faq, index) => {
    const position = byCategory.get(faq.category) ?? 0
    byCategory.set(faq.category, position + 1)
    return {
      id: `faq_${index + 1}`,
      category: faq.category,
      question: faq.question,
      answer: faq.answer,
      position: index,
      createdAt: iso(now - (60 - index) * DAY),
      updatedAt: iso(now - (30 - Math.min(index, 29)) * DAY),
    }
  })
}

function buildMessages(customers, orders, now) {
  const [first, second] = customers
  const recentOrder = orders.find((order) => order.status === 'delivered')
  return [
    { id: 'msg_1', name: `${first.firstName} ${first.lastName}`, email: first.email, subject: 'Sizing on the wide-leg trouser', message: 'I am between S and M on your chart — which would you suggest for the wide-leg wool trouser? I am 168cm and usually take a 28 in denim.', orderNumber: '', status: 'new', internalNote: '', createdAt: iso(now - 5 * 3600000) },
    { id: 'msg_2', name: `${second.firstName} ${second.lastName}`, email: second.email, subject: 'Repair request', message: 'The belt loop on my trench has come loose after two winters. Can you repair it? I bought it in 2024.', orderNumber: recentOrder?.orderNumber || '', status: 'new', internalNote: '', createdAt: iso(now - 19 * 3600000) },
    { id: 'msg_3', name: 'Press — The Voice of Fashion', email: 'features@example.com', subject: 'Press enquiry', message: 'We are writing a piece on Indian ateliers and would love to include Dayedes. Who should we speak to, and could we photograph the Colaba studio?', orderNumber: '', status: 'read', internalNote: 'Aditi to call Thursday.', createdAt: iso(now - 3 * DAY) },
    { id: 'msg_4', name: 'Kabir Sethi', email: 'kabir.sethi@example.com', subject: 'Gift wrapping', message: 'Is gift wrapping available, and can you leave the invoice out of the parcel?', orderNumber: '', status: 'read', internalNote: '', createdAt: iso(now - 6 * DAY) },
    { id: 'msg_5', name: 'Leela Varma', email: 'leela.varma@example.com', subject: 'Delayed delivery', message: 'My parcel has said "out for delivery" for two days. Could you chase the courier?', orderNumber: '', status: 'resolved', internalNote: 'Delhivery re-attempted 14:20, delivered. Client happy.', createdAt: iso(now - 11 * DAY) },
    { id: 'msg_6', name: 'Studio Assagao', email: 'hello@assagao.example.com', subject: 'Stockist enquiry', message: 'We run a small resort-wear boutique in Goa and would like to carry six to eight Dayedes pieces per season.', orderNumber: '', status: 'resolved', internalNote: 'Routed to trade@; Tara has also applied for an account.', createdAt: iso(now - 17 * DAY) },
  ]
}

const ACTIVITY_ACTIONS = [
  { action: 'product.updated', entity: 'product' },
  { action: 'product.created', entity: 'product' },
  { action: 'order.status_changed', entity: 'order' },
  { action: 'order.refunded', entity: 'order' },
  { action: 'customer.approved', entity: 'customer' },
  { action: 'customer.rejected', entity: 'customer' },
  { action: 'inventory.adjusted', entity: 'variant' },
  { action: 'content.page_saved', entity: 'page' },
  { action: 'discount.created', entity: 'discount' },
  { action: 'settings.updated', entity: 'settings' },
  { action: 'import.committed', entity: 'import' },
  { action: 'media.uploaded', entity: 'media' },
]

function buildActivity(staff, products, orders, customers, now) {
  const rng = makeRng(0xa11cef)
  const entries = []
  for (let index = 0; index < 48; index += 1) {
    const actor = staff[Math.floor(rng() * staff.length)]
    const template = ACTIVITY_ACTIONS[Math.floor(rng() * ACTIVITY_ACTIONS.length)]
    let entityId = ''
    let changes = null
    if (template.entity === 'product') {
      const product = products[Math.floor(rng() * products.length)]
      entityId = product.id
      changes = { title: product.title, status: product.status }
    } else if (template.entity === 'order') {
      const order = orders[Math.floor(rng() * Math.min(orders.length, 40))]
      entityId = order.id
      changes = { orderNumber: order.orderNumber, status: order.status, total: order.total }
    } else if (template.entity === 'customer') {
      const customer = customers[Math.floor(rng() * customers.length)]
      entityId = customer.id
      changes = { email: customer.email, status: customer.status }
    } else if (template.entity === 'variant') {
      const product = products[Math.floor(rng() * products.length)]
      const variant = product.variants[Math.floor(rng() * product.variants.length)]
      entityId = variant.id
      changes = { sku: variant.sku, delta: Math.floor(rng() * 20) - 8, reason: 'Stock count correction' }
    } else if (template.entity === 'page') {
      entityId = pickStatic(`page-${index}`, ['home', 'about', 'returns', 'size-guide'])
      changes = { sections: 3 + Math.floor(rng() * 4) }
    } else if (template.entity === 'discount') {
      entityId = pickStatic(`dsc-${index}`, ['WELCOME10', 'ATELIER1500', 'SHIPFREE'])
      changes = { code: entityId, isActive: true }
    } else if (template.entity === 'import') {
      entityId = `imp_${1000 + index}`
      changes = { created: Math.floor(rng() * 12), updated: Math.floor(rng() * 20) }
    } else if (template.entity === 'media') {
      entityId = `library/upload-${index}.jpg`
      changes = { files: 1 + Math.floor(rng() * 5) }
    } else {
      entityId = 'store'
      changes = { taxRatePercent: 18 }
    }
    entries.push({
      id: `act_${index + 1}`,
      actor: { id: actor.id, name: `${actor.firstName} ${actor.lastName}`, email: actor.email, role: actor.role },
      action: template.action,
      entity: template.entity,
      entityId,
      changes,
      at: iso(now - Math.floor(rng() * 45 * DAY)),
    })
  }
  return entries.sort((a, b) => new Date(b.at) - new Date(a.at))
}

function buildImportJobs(now) {
  return [
    {
      id: 'imp_2601',
      type: 'products',
      filename: 'resort-26-dropthree.csv',
      status: 'completed',
      totals: { created: 6, updated: 11, skipped: 2, failed: 0 },
      createdBy: { id: DEMO_USER.id, name: 'Aarav Shah' },
      createdAt: iso(now - 9 * DAY),
    },
    {
      id: 'imp_2602',
      type: 'inventory',
      filename: 'stock-count-july.csv',
      status: 'completed_with_errors',
      totals: { created: 0, updated: 74, skipped: 0, failed: 3 },
      createdBy: { id: 'usr_demo_meera', name: 'Meera Subramanian' },
      createdAt: iso(now - 3 * DAY),
    },
  ]
}

function buildCarts(products, customers, now) {
  const rng = makeRng(0xbadca47)
  const approved = customers.filter((customer) => customer.status === 'approved')
  return Array.from({ length: 7 }, (_, index) => {
    const customer = index < approved.length ? approved[index] : null
    const items = Array.from({ length: 1 + Math.floor(rng() * 3) }, () => {
      const product = products[Math.floor(rng() * products.length)]
      const variant = product.variants[Math.floor(rng() * product.variants.length)]
      return { productId: product.id, variantId: variant.id, price: variant.price, quantity: 1 + Math.floor(rng() * 2) }
    })
    return {
      id: `crt_${index + 1}`,
      userId: customer?.id || null,
      customer: customer ? `${customer.firstName} ${customer.lastName}` : 'Guest',
      email: customer?.email || `${GUEST_NAMES[index % GUEST_NAMES.length][0].toLowerCase()}.guest@example.com`,
      items,
      status: 'active',
      updatedAt: iso(now - (index + 1) * 14 * 3600000 - Math.floor(rng() * 20 * 3600000)),
    }
  })
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Builds the entire fixture graph. Called once by the store; everything is
 * generated relative to `now` so the demo never looks stale.
 */
export function buildFixtures(now = Date.now()) {
  const { categories, collections } = buildTaxonomy()
  const products = buildProducts(categories, collections, now)

  for (const category of categories) {
    category.productCount = products.filter((product) => product.categoryId === category.id).length
  }
  for (const collection of collections) {
    collection.productCount = products.filter((product) =>
      product.collections.some((entry) => entry.id === collection.id),
    ).length
  }

  const settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
  const customers = buildCustomers(now)
  const staff = buildStaff(now)
  const discounts = buildDiscounts(now)
  const orders = buildOrders(products, customers, discounts, settings, now)

  // Discount usage counts derived from the orders that actually used them.
  for (const discount of discounts) {
    discount.usageCount = orders.filter(
      (order) => order.discount?.code === discount.code && order.status !== 'cancelled',
    ).length
  }

  return {
    signature: DEMO_FIXTURE_SIGNATURE,
    generatedAt: iso(now),
    settings,
    categories,
    collections,
    products,
    customers,
    staff,
    discounts,
    orders,
    media: buildMedia(products, now),
    pages: buildContentPages(now),
    faqs: buildFaqs(now),
    messages: buildMessages(customers, orders, now),
    activity: buildActivity(staff, products, orders, customers, now),
    importJobs: buildImportJobs(now),
    carts: buildCarts(products, customers, now),
  }
}

export { DAY, HISTORY_DAYS, iso, makeRng, hashString, seededInt }
