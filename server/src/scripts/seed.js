/**
 * Dayedes — database seed.
 *
 *   npm run seed -w server            idempotent: upserts everything by key
 *   npm run seed -w server -- --fresh wipes the collections first
 *
 * Creates a store that looks like a real one: 24 womenswear products with
 * multi-variant size/colour matrices, editorial copy for all nine content
 * pages, FAQs, discounts, staff, customers in every approval state and a
 * spread of orders across every status so the dashboard and reports have data.
 */
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import env from '../config/env.js';
import logger from '../config/logger.js';
import { connectDb, disconnectDb } from '../config/db.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Discount from '../models/Discount.js';
import ContentPage from '../models/ContentPage.js';
import Faq from '../models/Faq.js';
import ContactMessage from '../models/ContactMessage.js';
import Setting from '../models/Setting.js';
import Media from '../models/Media.js';
import ActivityLog from '../models/ActivityLog.js';
import Counter from '../models/Counter.js';
import RefreshToken from '../models/RefreshToken.js';
import ImportJob from '../models/ImportJob.js';
import { toSlug } from '../utils/slug.js';
import { percentOf } from '../utils/money.js';
import { ORDER_NUMBER_BASE, ORDER_COUNTER_KEY } from '../utils/orderNumber.js';
import { PERMISSION_KEYS, SHIPPING_OPTIONS, USER_STATUS, ROLES } from '../config/constants.js';

const FRESH = process.argv.includes('--fresh');
export const rupees = (value) => Math.round(value * 100);

const IMAGES = [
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
const img = (index, width = 1400) =>
  `https://images.unsplash.com/${IMAGES[index % IMAGES.length]}?auto=format&fit=crop&w=${width}&q=80`;

/* -------------------------------------------------------------------------- */
/* Taxonomy                                                                   */
/* -------------------------------------------------------------------------- */

export const CATEGORIES = [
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

export const COLLECTIONS = [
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

/* -------------------------------------------------------------------------- */
/* Products                                                                   */
/* -------------------------------------------------------------------------- */

export const PRODUCTS = [
  {
    title: 'Silk Column Dress',
    subtitle: 'Bias-cut mulberry silk',
    price: 18500,
    compareAt: 21500,
    category: 'dresses',
    collections: ['the-atelier-edit', 'icons'],
    colours: ['Indigo', 'Ivory'],
    sizes: ['XS', 'S', 'M'],
    material: '100% mulberry silk, 22 momme',
    care: 'Dry clean only. Steam on low; never press the bias seams flat.',
    fit: 'True to size with a fluid drape. Model is 175cm and wears S.',
    tags: ['ss26', 'silk', 'occasion'],
    featured: true,
    newArrival: true,
    description:
      'Cut on the true bias from 22-momme mulberry silk so it falls rather than hangs. The neckline is finished with a single rouleau loop, the side seams are French-seamed by hand, and the hem is weighted to keep the column straight as you move.',
  },
  {
    title: 'Sculpted Wool Blazer',
    subtitle: 'Unstructured, hand-finished lapel',
    price: 24500,
    compareAt: null,
    category: 'blazers-jackets',
    collections: ['the-atelier-edit', 'made-to-last'],
    colours: ['Indigo', 'Charcoal'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '98% virgin wool, 2% elastane; cupro lining',
    care: 'Dry clean sparingly. Air after wearing and rest on a broad hanger.',
    fit: 'Relaxed through the shoulder, nipped at the waist. Size down for a sharper line.',
    tags: ['tailoring', 'core'],
    featured: true,
    description:
      'A blazer with the shoulder softened and the canvas left floating, so it moulds to you over a season rather than holding its own shape. Lapels are pad-stitched by hand in our Mumbai atelier; horn buttons, working cuffs.',
  },
  {
    title: 'Wide-Leg Wool Trouser',
    subtitle: 'High waist, pressed crease',
    price: 14500,
    compareAt: null,
    category: 'trousers',
    collections: ['icons', 'made-to-last'],
    colours: ['Charcoal', 'Ink', 'Sage'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Italian wool crepe, 260gsm',
    care: 'Dry clean. Hang from the waistband to keep the crease honest.',
    fit: 'Sits at the natural waist, falls straight from the hip. Unfinished hem — we finish it to your height.',
    tags: ['tailoring', 'core'],
    description:
      'The trouser we remake every season. A high waistband, two deep pleats and a leg wide enough to move in, cut from a wool crepe that resists creasing on long days.',
  },
  {
    title: 'Cashmere Crew Knit',
    subtitle: 'Two-ply Ludhiana cashmere',
    price: 16500,
    compareAt: 19000,
    category: 'knitwear',
    collections: ['made-to-last', 'icons'],
    colours: ['Ivory', 'Sage', 'Indigo'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '100% two-ply cashmere',
    care: 'Hand wash cool with a wool detergent. Dry flat, out of the sun.',
    fit: 'Easy through the body with a set-in sleeve. Take your usual size.',
    tags: ['knitwear', 'core', 'winter'],
    featured: true,
    description:
      'Knitted in small runs in Ludhiana from two-ply cashmere, with a rolled neckline and full-fashioned shoulders that hold their shape through years of wear.',
  },
  {
    title: 'Canvas-Front Overcoat',
    subtitle: 'Full-length, double-faced wool',
    price: 38000,
    compareAt: null,
    category: 'outerwear',
    collections: ['the-atelier-edit', 'made-to-last'],
    colours: ['Indigo', 'Charcoal'],
    sizes: ['S', 'M', 'L'],
    material: 'Double-faced wool and cashmere, 720gsm',
    care: 'Dry clean at the end of each season. Brush after wear.',
    fit: 'Cut to layer over tailoring. Falls below the calf on most heights.',
    tags: ['outerwear', 'winter', 'limited'],
    newArrival: true,
    description:
      'Our most considered piece: a floating canvas front, hand-felled facings and a double-faced wool that needs no lining. Eighteen hours of hand-finishing in every coat.',
  },
  {
    title: 'Poplin Shirt Dress',
    subtitle: 'Cotton poplin, belted',
    price: 12500,
    compareAt: null,
    category: 'dresses',
    collections: ['resort-26'],
    colours: ['Ivory', 'Warm Grey'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '100% long-staple cotton poplin',
    care: 'Machine wash cold on a gentle cycle. Warm iron.',
    fit: 'Loose, gathered from the yoke, cinched by a self belt.',
    tags: ['resort', 'cotton'],
    description:
      'A shirt dress that behaves like a shirt: a proper collar stand, a two-piece sleeve and a placket that lies flat all day. Woven from long-staple cotton that softens with every wash.',
  },
  {
    title: 'Silk Slip Skirt',
    subtitle: 'Bias, ankle length',
    price: 9500,
    compareAt: 11500,
    category: 'dresses',
    collections: ['resort-26', 'icons'],
    colours: ['Sage', 'Ink', 'Ivory'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '100% mulberry silk, 19 momme',
    care: 'Dry clean or hand wash cold with silk detergent. Line dry.',
    fit: 'Cut on the bias to skim. Elasticated back for ease.',
    tags: ['silk', 'resort'],
    description:
      'The bias slip skirt, cut long so it moves against the ankle. A concealed side zip and an elasticated back panel mean it sits without pulling.',
  },
  {
    title: 'Merino Rib Turtleneck',
    subtitle: 'Fine gauge, second skin',
    price: 8500,
    compareAt: null,
    category: 'knitwear',
    collections: ['made-to-last'],
    colours: ['Ink', 'Ivory', 'Indigo'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% extrafine merino wool, 18.5 micron',
    care: 'Hand wash cool. Reshape while damp and dry flat.',
    fit: 'Close to the body. Size up for an easier line.',
    tags: ['knitwear', 'core', 'winter'],
    description:
      'A fine-gauge rib that lies flat under tailoring and keeps its shape at the neck — knitted from 18.5-micron merino that does not itch.',
  },
  {
    title: 'Linen Wrap Dress',
    subtitle: 'Washed European linen',
    price: 11500,
    compareAt: null,
    category: 'dresses',
    collections: ['resort-26'],
    colours: ['Sage', 'Warm Grey'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '100% washed European linen',
    care: 'Machine wash cold. Line dry; the creases are the point.',
    fit: 'True wrap with an inner tie. Adjustable through the waist.',
    tags: ['resort', 'linen'],
    newArrival: true,
    description:
      'A true wrap in washed linen — no hidden fastenings, just an inner tie and a generous overlap so it stays closed while you move.',
  },
  {
    title: 'Double-Breasted Trench',
    subtitle: 'Cotton gabardine, storm flap',
    price: 28500,
    compareAt: 32000,
    category: 'outerwear',
    collections: ['icons', 'made-to-last'],
    colours: ['Warm Grey', 'Ink'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: 'Water-resistant cotton gabardine, 300gsm',
    care: 'Dry clean. Re-proof every second season.',
    fit: 'Cut to belt at the waist, falls below the knee.',
    tags: ['outerwear', 'core'],
    description:
      'The trench, rebuilt: a storm flap that actually sheds water, a raglan sleeve that lets you layer a knit underneath, and a belt heavy enough to hold a knot.',
  },
  {
    title: 'Pleated Midi Skirt',
    subtitle: 'Knife pleats, wool blend',
    price: 10500,
    compareAt: null,
    category: 'trousers',
    collections: ['the-atelier-edit'],
    colours: ['Charcoal', 'Sage'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '70% wool, 30% viscose',
    care: 'Dry clean only, to keep the pleats sharp.',
    fit: 'Sits high, swings from the hip. Concealed zip.',
    tags: ['core'],
    description:
      'Knife pleats set by hand and heat-fixed so they survive a season of wear. Cut long enough to move, short enough to walk quickly in.',
  },
  {
    title: 'Cashmere Wrap Cardigan',
    subtitle: 'Belted, oversized',
    price: 21500,
    compareAt: null,
    category: 'knitwear',
    collections: ['made-to-last', 'the-atelier-edit'],
    colours: ['Ivory', 'Warm Grey'],
    sizes: ['S', 'M', 'L'],
    material: '100% cashmere, four-ply',
    care: 'Hand wash cool. Dry flat. Depill gently with a comb.',
    fit: 'Deliberately oversized. One size down still reads generous.',
    tags: ['knitwear', 'winter', 'limited'],
    featured: true,
    description:
      'Four-ply cashmere with a self belt and pockets deep enough to be useful — the piece our clients tell us they live in from November onwards.',
  },
  {
    title: 'Silk Camisole',
    subtitle: 'Adjustable strap, French seams',
    price: 6500,
    compareAt: null,
    category: 'dresses',
    collections: ['resort-26', 'icons'],
    colours: ['Ivory', 'Ink', 'Sage'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '100% mulberry silk, 19 momme',
    care: 'Hand wash cold. Line dry away from direct sun.',
    fit: 'Straight through the body with a slight bias flare.',
    tags: ['silk', 'core'],
    description:
      'French-seamed throughout, with straps that adjust from the back so the neckline sits exactly where you want it.',
  },
  {
    title: 'Tapered Crepe Trouser',
    subtitle: 'Ankle length, flat front',
    price: 12500,
    compareAt: null,
    category: 'trousers',
    collections: ['icons'],
    colours: ['Ink', 'Indigo', 'Charcoal'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Wool crepe, 240gsm',
    care: 'Dry clean. Hang immediately after wear.',
    fit: 'Flat front, tapered from the knee, breaks at the ankle.',
    tags: ['tailoring', 'core'],
    description:
      'A cleaner, narrower cousin to the wide-leg — flat-fronted, tapered from the knee and finished to sit exactly at the ankle bone.',
  },
  {
    title: 'Boxy Linen Shirt',
    subtitle: 'Dropped shoulder',
    price: 8500,
    compareAt: null,
    category: 'blazers-jackets',
    collections: ['resort-26'],
    colours: ['Ivory', 'Sage', 'Warm Grey'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '100% washed European linen',
    care: 'Machine wash cold. Tumble low or line dry.',
    fit: 'Boxy with a dropped shoulder. Take your usual size.',
    tags: ['resort', 'linen', 'core'],
    description:
      'Cut square with a dropped shoulder and a curved hem, in a linen washed twice before it is cut so it never shrinks on you.',
  },
  {
    title: 'Occasion Column Gown',
    subtitle: 'Silk crepe, open back',
    price: 34500,
    compareAt: null,
    category: 'dresses',
    collections: ['the-atelier-edit'],
    colours: ['Ink', 'Indigo'],
    sizes: ['XS', 'S', 'M'],
    material: 'Silk crepe with silk georgette lining',
    care: 'Dry clean only, by a specialist.',
    fit: 'Sculpted through the bodice, straight to the floor.',
    tags: ['occasion', 'limited', 'ss26'],
    featured: true,
    newArrival: true,
    description:
      'A floor-length column in double-faced silk crepe with an open back finished in a single hand-rolled edge. Made to order in runs of twelve.',
  },
  {
    title: 'Quilted Liner Jacket',
    subtitle: 'Recycled wadding',
    price: 15500,
    compareAt: 17500,
    category: 'outerwear',
    collections: ['made-to-last'],
    colours: ['Sage', 'Charcoal'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: 'Cotton shell, recycled polyester wadding',
    care: 'Machine wash cold, gentle. Tumble dry low to loft the wadding.',
    fit: 'Slim enough to wear under a coat, warm enough to wear alone.',
    tags: ['outerwear', 'winter'],
    description:
      'The layer between layers: a quilted liner light enough to live under the overcoat and considered enough to wear on its own.',
  },
  {
    title: 'Cotton Poplin Shirt',
    subtitle: 'Classic collar, French cuff',
    price: 7500,
    compareAt: null,
    category: 'blazers-jackets',
    collections: ['icons'],
    colours: ['Ivory', 'Indigo'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% long-staple cotton poplin, 120s',
    care: 'Machine wash warm. Iron damp.',
    fit: 'Neat through the body with a proper armhole.',
    tags: ['core', 'cotton'],
    description:
      'A shirt cut with a real armhole so you can lift your arms without lifting the hem, in a 120s poplin that presses crisply and stays that way.',
  },
  {
    title: 'Knitted Silk Tank',
    subtitle: 'Silk and cotton blend',
    price: 7500,
    compareAt: null,
    category: 'knitwear',
    collections: ['resort-26'],
    colours: ['Sage', 'Ivory', 'Warm Grey'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: '70% silk, 30% cotton',
    care: 'Hand wash cool. Dry flat.',
    fit: 'Skims the body with a high armhole.',
    tags: ['knitwear', 'resort'],
    description:
      'Knitted from a silk-cotton yarn that keeps its cool in a Mumbai summer, with a high armhole that works under a jacket.',
  },
  {
    title: 'Belted Wool Coat',
    subtitle: 'Wrap front, no buttons',
    price: 32500,
    compareAt: null,
    category: 'outerwear',
    collections: ['the-atelier-edit', 'icons'],
    colours: ['Warm Grey', 'Indigo'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: 'Virgin wool with alpaca, 650gsm',
    care: 'Dry clean seasonally. Brush the nap after rain.',
    fit: 'Generous wrap, closes with the belt alone.',
    tags: ['outerwear', 'winter', 'core'],
    description:
      'No buttons, no hooks — a wrap coat that closes with the belt alone, in a wool-alpaca that holds warmth without weight.',
  },
  {
    title: 'Cropped Tailored Vest',
    subtitle: 'Wool crepe, welt pockets',
    price: 11500,
    compareAt: null,
    category: 'blazers-jackets',
    collections: ['resort-26'],
    colours: ['Charcoal', 'Ink', 'Sage'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: 'Wool crepe, 260gsm',
    care: 'Dry clean.',
    fit: 'Cropped at the hip, fitted through the waist.',
    tags: ['tailoring', 'ss26'],
    newArrival: true,
    description:
      'A tailored vest with true welt pockets and a fully finished back — made to be worn as a top, not as half a suit.',
  },
  {
    title: 'Fluid Satin Trouser',
    subtitle: 'Elastic waist, wide leg',
    price: 10500,
    compareAt: 12500,
    category: 'trousers',
    collections: ['resort-26'],
    colours: ['Ink', 'Sage'],
    sizes: ['XS', 'S', 'M', 'L'],
    material: 'Viscose satin with a matte face',
    care: 'Dry clean, or hand wash cold and line dry.',
    fit: 'Pull-on with a covered elastic waist. Very wide through the leg.',
    tags: ['resort', 'evening'],
    description:
      'The trouser you can travel in: a covered elastic waist, a matte satin face and a leg wide enough to read as a skirt when you stand still.',
  },
  {
    title: 'Cashmere Travel Wrap',
    subtitle: 'Oversized, fringed edge',
    price: 19500,
    compareAt: null,
    category: 'knitwear',
    collections: ['made-to-last', 'icons'],
    colours: ['Warm Grey', 'Indigo', 'Ivory'],
    sizes: ['S', 'M'],
    material: '100% cashmere, brushed',
    care: 'Hand wash cool. Dry flat. Shake to lift the nap.',
    fit: 'One generous size, offered in two weights.',
    tags: ['knitwear', 'gift', 'winter'],
    description:
      'Two metres of brushed cashmere with a hand-knotted fringe — the piece our clients pack first and unpack last.',
  },
  {
    title: 'Structured Midi Dress',
    subtitle: 'Ponte knit, seamed bodice',
    price: 13500,
    compareAt: null,
    category: 'dresses',
    collections: ['icons', 'made-to-last'],
    colours: ['Ink', 'Charcoal', 'Indigo'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: 'Italian ponte knit, 320gsm',
    care: 'Machine wash cold on a gentle cycle. Do not tumble dry.',
    fit: 'Seamed through the bodice, straight through the skirt.',
    tags: ['core', 'workwear'],
    description:
      'A dress with the structure of tailoring and the comfort of a knit: a heavy Italian ponte, princess-seamed through the bodice and finished with a covered zip.',
  },
];

/* -------------------------------------------------------------------------- */
/* Content                                                                    */
/* -------------------------------------------------------------------------- */

export const CONTENT_PAGES = () => [
  {
    key: 'home',
    title: 'Dayedes — Quiet luxury, made in India',
    seo: {
      title: 'Dayedes — Contemporary womenswear, made in India',
      description: 'Considered womenswear in natural fibres, cut and finished in our Mumbai atelier. By application.',
    },
    sections: [
      {
        type: 'hero',
        position: 0,
        data: {
          eyebrow: 'Spring / Summer 26',
          heading: 'Clothes that stay',
          body: 'Cut in small runs from natural fibres, finished by hand in Mumbai, and made to be repaired rather than replaced.',
          ctaLabel: 'Enter the shop',
          ctaHref: '/shop',
          image: img(0, 2000),
          align: 'left',
        },
      },
      {
        type: 'featured-products',
        position: 1,
        data: { heading: 'The Atelier Edit', subheading: 'Hand-finished, made in limited runs.', collection: 'the-atelier-edit', limit: 4 },
      },
      {
        type: 'split',
        position: 2,
        data: {
          heading: 'Made where it is designed',
          body: 'Every Dayedes piece is cut, sewn and finished within twelve kilometres of our studio in Colaba. Our tailors are salaried, named on the label, and have been with the house since the first collection.',
          image: img(11, 1600),
          ctaLabel: 'Our makers',
          ctaHref: '/about#makers',
          imageSide: 'right',
        },
      },
      {
        type: 'quote',
        position: 3,
        data: { quote: 'We would rather make eight things properly than eighty things quickly.', attribution: 'Aditi Rao, Founder' },
      },
      {
        type: 'editorial',
        position: 4,
        data: {
          heading: 'Resort 26',
          body: 'Light layers for warm cities — silk, linen and cotton poplin in a palette drawn from the Konkan coast.',
          image: img(8, 1800),
          ctaLabel: 'View the collection',
          ctaHref: '/collections/resort-26',
        },
      },
      {
        type: 'newsletter',
        position: 5,
        data: {
          heading: 'The letter',
          body: 'Occasional notes on what we are making, and first access to limited runs. Never more than twice a month.',
          ctaLabel: 'Subscribe',
        },
      },
    ],
  },
  {
    key: 'about',
    title: 'Our story',
    seo: { title: 'About Dayedes', description: 'A small house making considered womenswear in Mumbai since 2024.' },
    sections: [
      {
        type: 'hero',
        position: 0,
        data: { eyebrow: 'The house', heading: 'Dayedes', body: 'Founded in Mumbai in 2024 to make the clothes we could not find.', image: img(3, 2000) },
      },
      {
        type: 'richtext',
        position: 1,
        data: {
          heading: 'Why we began',
          body: 'Dayedes began with a frustration: everything in the wardrobe was either beautifully made and unaffordable, or affordable and gone within a season. We wanted a third answer — pieces cut properly from good cloth, priced honestly because they are made here, and built to be worn for a decade.\n\nWe work in small runs. A style is made in twelve to sixty pieces, and when it is gone we either remake it because you asked, or we let it go. That discipline keeps our cutting table honest and our fabric waste under six per cent.',
        },
      },
      {
        type: 'split',
        position: 2,
        data: {
          heading: 'Our makers',
          anchor: 'makers',
          body: 'Fourteen tailors, three pattern cutters and two finishers, all salaried, all named on the garment label. Our mills are in Ludhiana, Bhilwara and Kanchipuram; our wool crepe comes from a family mill in Biella that has supplied Indian houses for forty years.',
          image: img(16, 1600),
          imageSide: 'left',
        },
      },
      {
        type: 'richtext',
        position: 3,
        data: {
          heading: 'Responsibility',
          anchor: 'responsibility',
          body: 'We use natural and recycled fibres wherever the construction allows. Off-cuts above twenty centimetres go to our accessories line; everything smaller goes to a recycler in Panipat. Our packaging is unbleached, uncoated and recyclable, and we will repair any Dayedes piece for as long as we are trading.',
        },
      },
    ],
  },
  {
    key: 'faq',
    title: 'Frequently asked questions',
    seo: { title: 'FAQ — Dayedes', description: 'Answers on ordering, sizing, delivery, returns and care.' },
    sections: [
      { type: 'hero', position: 0, data: { eyebrow: 'Client care', heading: 'Questions, answered', body: 'If your question is not here, write to us — a person replies.' } },
      { type: 'faq-list', position: 1, data: { heading: 'Everything else', showCategories: true } },
    ],
  },
  {
    key: 'contact',
    title: 'Contact',
    seo: { title: 'Contact Dayedes', description: 'Speak to our client team in Mumbai.' },
    sections: [
      {
        type: 'hero',
        position: 0,
        data: { eyebrow: 'Client care', heading: 'Talk to us', body: 'Our client team answers within one working day, Monday to Saturday, 10am–7pm IST.' },
      },
      { type: 'contact-form', position: 1, data: { heading: 'Write to us', subjects: ['An order', 'Sizing & fit', 'Returns', 'Repairs', 'Press', 'Careers', 'Something else'] } },
    ],
  },
  {
    key: 'shipping-info',
    title: 'Shipping',
    seo: { title: 'Shipping — Dayedes', description: 'Delivery timelines and charges across India.' },
    sections: [
      {
        type: 'richtext',
        position: 0,
        data: {
          heading: 'Delivery',
          body: 'Orders placed before 2pm IST on a working day leave the atelier the same day. Standard delivery reaches most Indian addresses in four to six working days and is complimentary on orders above ₹5,000. Express delivery reaches the eight metros in one to two working days.\n\nEvery order travels insured and requires a signature. You will receive a tracking link the moment the parcel is collected.',
        },
      },
      {
        type: 'richtext',
        position: 1,
        data: {
          heading: 'White-glove appointment',
          body: 'In Mumbai, Delhi and Bengaluru we can hand-deliver your order and stay while you try it, taking anything that does not work back with us. Select the white-glove option at checkout and our client team will call to arrange a time.',
        },
      },
      {
        type: 'richtext',
        position: 2,
        data: {
          heading: 'International',
          body: 'We ship internationally on request. Write to clients@dayedes.com with the pieces you would like and your address, and we will quote duties and freight before you commit.',
        },
      },
    ],
  },
  {
    key: 'returns',
    title: 'Returns & exchanges',
    seo: { title: 'Returns — Dayedes', description: 'Fourteen days to change your mind, free of charge within India.' },
    sections: [
      {
        type: 'richtext',
        position: 0,
        data: {
          heading: 'Fourteen days',
          body: 'You have fourteen days from delivery to return anything unworn, with its tags attached, for a full refund. Within India the return is free — request it from your account and a courier will collect from your address within two working days.\n\nRefunds are issued to the original payment method within five working days of the parcel reaching us. Cash-on-delivery orders are refunded by bank transfer to an account of your choosing.',
        },
      },
      {
        type: 'richtext',
        position: 1,
        data: {
          heading: 'Exchanges',
          body: 'For a different size in the same style, tell us when you request the return and we will hold your replacement while the first piece travels back. If the size you want has sold out, we will tell you honestly rather than leave you waiting.',
        },
      },
      {
        type: 'richtext',
        position: 2,
        data: {
          heading: 'What we cannot take back',
          body: 'Made-to-order and altered pieces, and anything that has been worn or washed, cannot be returned. This does not affect your rights if a piece arrives faulty — in that case write to us and we will collect, repair or replace at our cost.',
        },
      },
      {
        type: 'richtext',
        position: 3,
        data: {
          heading: 'Repairs, always',
          body: 'We will repair any Dayedes piece for as long as we are trading. The first repair in the first two years is free; after that we charge only what the work costs us.',
        },
      },
    ],
  },
  {
    key: 'size-guide',
    title: 'Size guide',
    seo: { title: 'Size guide — Dayedes', description: 'Measurements in centimetres, and how our pieces are meant to fit.' },
    sections: [
      {
        type: 'richtext',
        position: 0,
        data: {
          heading: 'How we cut',
          body: 'Our sizes run from XS to XL and are cut on a 175cm fit model. Tailoring is cut close through the waist and easy through the shoulder; knitwear is cut to skim; dresses are cut on the bias wherever the cloth allows, which means they fall rather than cling.',
        },
      },
      {
        type: 'richtext',
        position: 1,
        data: {
          heading: 'Body measurements (cm)',
          table: {
            columns: ['Size', 'Bust', 'Waist', 'Hip'],
            rows: [
              ['XS', '80–84', '62–66', '88–92'],
              ['S', '84–88', '66–70', '92–96'],
              ['M', '88–92', '70–74', '96–100'],
              ['L', '92–98', '74–80', '100–106'],
              ['XL', '98–104', '80–86', '106–112'],
            ],
          },
          body: 'Measure over your underwear, with the tape level and comfortably close. If you fall between two sizes, take the larger for tailoring and the smaller for knitwear.',
        },
      },
      {
        type: 'richtext',
        position: 2,
        data: {
          heading: 'Alterations',
          body: 'Trousers are sent with an unfinished hem so your tailor — or ours — can finish them to your height. Write to clients@dayedes.com and we will arrange a fitting in Mumbai at no charge.',
        },
      },
    ],
  },
  {
    key: 'privacy-policy',
    title: 'Privacy policy',
    seo: { title: 'Privacy policy — Dayedes', description: 'What we collect, why, and how to have it removed.' },
    sections: [
      {
        type: 'richtext',
        position: 0,
        data: {
          heading: 'What we collect',
          body: 'We collect only what an order needs: your name, email, telephone number, delivery address and order history. If you apply for an account we also keep the reason you gave, so our client team can review the application. We do not collect card details — payments are handled by our payment provider and the card never touches our servers.',
        },
      },
      {
        type: 'richtext',
        position: 1,
        data: {
          heading: 'How we use it',
          body: 'To fulfil orders, to answer you when you write, and — only if you have asked for it — to send the letter. We do not sell data, we do not share it with advertisers, and we do not run third-party trackers on this site.',
        },
      },
      {
        type: 'richtext',
        position: 2,
        data: {
          heading: 'How long we keep it',
          body: 'Order records are kept for eight years because Indian tax law requires it. Everything else is deleted within thirty days of you asking. Write to privacy@dayedes.com and we will confirm in writing once it is done.',
        },
      },
      {
        type: 'richtext',
        position: 3,
        data: {
          heading: 'Cookies',
          body: 'We set one cookie, to keep you signed in. It is httpOnly, it expires in thirty days, and it carries no advertising identifier.',
        },
      },
    ],
  },
  {
    key: 'terms-conditions',
    title: 'Terms & conditions',
    seo: { title: 'Terms & conditions — Dayedes', description: 'The terms on which we sell.' },
    sections: [
      {
        type: 'richtext',
        position: 0,
        data: {
          heading: 'These terms',
          body: 'These terms govern every sale made by Dayedes Atelier Private Limited (CIN U18101MH2024PTC418902), registered at 14 Sassoon Dock Lane, Colaba, Mumbai 400005. By placing an order you accept them.',
        },
      },
      {
        type: 'richtext',
        position: 1,
        data: {
          heading: 'Accounts',
          body: 'The Dayedes shop is open by application. We review each application by hand and may decline one without giving a reason. Approved accounts are personal to you; please do not share your sign-in.',
        },
      },
      {
        type: 'richtext',
        position: 2,
        data: {
          heading: 'Prices and payment',
          body: 'All prices are in Indian rupees and include GST at the prevailing rate. We take payment by card, UPI, netbanking or cash on delivery. Title in the goods passes to you on full payment; risk passes on delivery.',
        },
      },
      {
        type: 'richtext',
        position: 3,
        data: {
          heading: 'Availability and errors',
          body: 'Our pieces are made in small runs and can sell out while you are at the checkout. If we cannot fulfil an order we will tell you within one working day and refund you in full. If a price is listed in obvious error we may cancel the order and refund you rather than honour it.',
        },
      },
      {
        type: 'richtext',
        position: 4,
        data: {
          heading: 'Governing law',
          body: 'These terms are governed by the laws of India, and the courts at Mumbai have exclusive jurisdiction.',
        },
      },
    ],
  },
];

export const FAQS = [
  { category: 'Orders & account', question: 'Why do I need to apply for an account?', answer: 'We make in small runs, and we would rather look after a smaller number of clients properly. Every application is read by our client team, usually within one working day.', position: 1 },
  { category: 'Orders & account', question: 'How long does approval take?', answer: 'One working day in almost every case. If we need to ask you something first, we will write to the address you registered with.', position: 2 },
  { category: 'Orders & account', question: 'Can I change or cancel an order?', answer: 'Yes, while the order still reads pending or confirmed — cancel it from your account, or write to us. Once it is picked and packed we can no longer stop it, but you can still return it free of charge.', position: 3 },
  { category: 'Orders & account', question: 'Do you take cash on delivery?', answer: 'We do, anywhere in India, on orders up to ₹50,000. Card, UPI and netbanking are also available at checkout.', position: 4 },
  { category: 'Sizing & fit', question: 'How do your sizes run?', answer: 'True to size, cut on a 175cm fit model. Tailoring is close through the waist and easy through the shoulder; knitwear skims. Between sizes, take the larger for tailoring and the smaller for knitwear.', position: 1 },
  { category: 'Sizing & fit', question: 'Will you alter something for me?', answer: 'Yes. Trousers arrive with an unfinished hem, and we will finish them to your height at no charge. For other alterations write to clients@dayedes.com and we will quote before we start.', position: 2 },
  { category: 'Sizing & fit', question: 'Can I try before I buy?', answer: 'In Mumbai, Delhi and Bengaluru, choose the white-glove option at checkout. We hand-deliver, wait while you try, and take back anything that does not work.', position: 3 },
  { category: 'Delivery', question: 'When will my order arrive?', answer: 'Standard delivery reaches most Indian addresses in four to six working days and is free above ₹5,000. Express reaches the eight metros in one to two working days.', position: 1 },
  { category: 'Delivery', question: 'Do you ship internationally?', answer: 'On request. Write to clients@dayedes.com with the pieces and your address and we will quote duties and freight before you commit.', position: 2 },
  { category: 'Delivery', question: 'Can I track my parcel?', answer: 'Yes — you will receive a tracking link when the parcel is collected, and you can follow it from your account at any time.', position: 3 },
  { category: 'Returns & care', question: 'What is your returns window?', answer: 'Fourteen days from delivery, unworn and with tags attached. Returns within India are free and collected from your address.', position: 1 },
  { category: 'Returns & care', question: 'How long do refunds take?', answer: 'Five working days from the parcel reaching us, back to the original payment method. Cash-on-delivery orders are refunded by bank transfer.', position: 2 },
  { category: 'Returns & care', question: 'Do you repair your clothes?', answer: 'Always. The first repair within two years is free; after that we charge only what the work costs us. Write to us and we will arrange collection.', position: 3 },
  { category: 'Returns & care', question: 'How should I care for cashmere and silk?', answer: 'Hand wash cashmere cool with a wool detergent and dry it flat, out of the sun. Silk prefers dry cleaning, though our 19-momme pieces take a cold hand wash well. Never wring either.', position: 4 },
];

export const DISCOUNTS = [
  {
    code: 'WELCOME10',
    description: 'Ten per cent for a first order, on orders above ₹8,000.',
    type: 'percentage',
    value: 10,
    minSubtotal: rupees(8000),
    perCustomerLimit: 1,
    usageLimit: 500,
    isActive: true,
  },
  {
    code: 'ATELIER1500',
    description: '₹1,500 off The Atelier Edit, above ₹20,000.',
    type: 'fixed',
    value: rupees(1500),
    minSubtotal: rupees(20000),
    usageLimit: 100,
    isActive: true,
  },
  {
    code: 'SHIPFREE',
    description: 'Complimentary express delivery, any order.',
    type: 'free_shipping',
    value: 0,
    minSubtotal: 0,
    isActive: true,
  },
];

export const STAFF = [
  {
    firstName: 'Meera',
    lastName: 'Subramanian',
    email: 'meera@dayedes.com',
    role: ROLES.STAFF,
    permissions: ['products.read', 'products.write', 'inventory.write', 'import.write', 'media.write', 'orders.read'],
    password: 'Dayedes@Staff1',
  },
  {
    firstName: 'Rohan',
    lastName: 'Bhatt',
    email: 'rohan@dayedes.com',
    role: ROLES.STAFF,
    permissions: ['orders.read', 'orders.write', 'customers.read', 'customers.approve', 'content.write', 'reports.read'],
    password: 'Dayedes@Staff2',
  },
];

export const CUSTOMERS = [
  { firstName: 'Ananya', lastName: 'Krishnan', email: 'ananya.krishnan@example.com', city: 'Mumbai', state: 'Maharashtra', postalCode: '400026', status: USER_STATUS.APPROVED, company: 'Krishnan & Co.' },
  { firstName: 'Ishita', lastName: 'Mehra', email: 'ishita.mehra@example.com', city: 'New Delhi', state: 'Delhi', postalCode: '110024', status: USER_STATUS.APPROVED },
  { firstName: 'Farah', lastName: 'Qureshi', email: 'farah.qureshi@example.com', city: 'Bengaluru', state: 'Karnataka', postalCode: '560025', status: USER_STATUS.APPROVED, company: 'Studio Qureshi' },
  { firstName: 'Nandini', lastName: 'Rao', email: 'nandini.rao@example.com', city: 'Hyderabad', state: 'Telangana', postalCode: '500034', status: USER_STATUS.APPROVED },
  { firstName: 'Kavya', lastName: 'Iyer', email: 'kavya.iyer@example.com', city: 'Chennai', state: 'Tamil Nadu', postalCode: '600028', status: USER_STATUS.APPROVED },
  { firstName: 'Simran', lastName: 'Gill', email: 'simran.gill@example.com', city: 'Chandigarh', state: 'Punjab', postalCode: '160009', status: USER_STATUS.PENDING, reason: 'A friend wears the wide-leg trouser and I would like to order two.' },
  { firstName: 'Tara', lastName: 'Fernandes', email: 'tara.fernandes@example.com', city: 'Panaji', state: 'Goa', postalCode: '403001', status: USER_STATUS.PENDING, reason: 'Buying for a boutique in Assagao.' },
  { firstName: 'Vaishnavi', lastName: 'Desai', email: 'vaishnavi.desai@example.com', city: 'Surat', state: 'Gujarat', postalCode: '395007', status: USER_STATUS.REJECTED, rejectionReason: 'Application appears to be for wholesale resale; please contact our trade team.' },
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** Deterministic pseudo-random so repeated seeds produce the same store. */
function seededInt(seedText, min, max) {
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) hash = (hash * 31 + seedText.charCodeAt(i)) % 100003;
  return min + (hash % (max - min + 1));
}

const skuCode = (title) =>
  title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

const colourCode = (colour) => colour.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();

export function buildVariants(product, index) {
  const cap = 3 + (index % 4); // 3–6 variants per product
  const combos = [];
  for (const colour of product.colours) {
    for (const size of product.sizes) combos.push({ colour, size });
  }
  const chosen = combos.slice(0, Math.max(3, Math.min(cap, combos.length)));
  return chosen.map(({ colour, size }) => {
    const sku = `DYD-${skuCode(product.title)}-${colourCode(colour)}-${size}`;
    return {
      sku,
      title: `${colour} / ${size}`,
      options: { Size: size, Colour: colour },
      price: rupees(product.price),
      compareAtPrice: product.compareAt ? rupees(product.compareAt) : null,
      inventoryQuantity: seededInt(sku, 0, 24),
      lowStockThreshold: 4,
      allowBackorder: false,
      weightGrams: seededInt(`${sku}-w`, 180, 1400),
      barcode: `890${seededInt(sku, 1000000000, 9999999999)}`,
    };
  });
}

async function upsertUser({ email, password, ...rest }) {
  let user = await User.findOne({ email });
  if (!user) user = new User({ email });
  Object.assign(user, rest);
  if (password) await user.setPassword(password);
  await user.save();
  return user;
}

/* -------------------------------------------------------------------------- */
/* Seed                                                                       */
/* -------------------------------------------------------------------------- */

async function wipe() {
  logger.info('--fresh: clearing collections');
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Collection.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({}),
    Cart.deleteMany({}),
    Discount.deleteMany({}),
    ContentPage.deleteMany({}),
    Faq.deleteMany({}),
    ContactMessage.deleteMany({}),
    Setting.deleteMany({}),
    Media.deleteMany({}),
    ActivityLog.deleteMany({}),
    Counter.deleteMany({}),
    RefreshToken.deleteMany({}),
    ImportJob.deleteMany({}),
  ]);
}

async function seedSettings() {
  const settings = await Setting.getSingleton();
  await settings.save();
  return settings;
}

async function seedTaxonomy() {
  const categoryBySlug = new Map();
  for (const definition of CATEGORIES) {
    const { parent, ...fields } = definition;
    const category = await Category.findOneAndUpdate(
      { slug: definition.slug },
      { $set: { ...fields, isActive: true } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    categoryBySlug.set(definition.slug, { category, parent });
  }
  for (const [, entry] of categoryBySlug) {
    const parentSlug = entry.parent;
    entry.category.parentId = parentSlug ? categoryBySlug.get(parentSlug).category._id : null;
    await entry.category.save();
  }

  const collectionBySlug = new Map();
  for (const definition of COLLECTIONS) {
    const collection = await Collection.findOneAndUpdate(
      { slug: definition.slug },
      { $set: { ...definition, isActive: true } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    collectionBySlug.set(definition.slug, collection);
  }

  return {
    categories: new Map([...categoryBySlug].map(([slug, entry]) => [slug, entry.category])),
    collections: collectionBySlug,
  };
}

async function seedProducts({ categories, collections }) {
  const products = [];
  for (const [index, definition] of PRODUCTS.entries()) {
    const slug = toSlug(definition.title);
    const images = [img(index * 2), img(index * 2 + 1), img(index * 2 + 7)].map((url, position) => ({
      url,
      alt: `${definition.title} — Dayedes`,
      position,
      isPrimary: position === 0,
    }));

    let product = await Product.findOne({ slug });
    if (!product) product = new Product({ slug, handle: slug });

    product.title = definition.title;
    product.handle = slug;
    product.subtitle = definition.subtitle;
    product.description = definition.description;
    product.status = 'published';
    product.category = categories.get(definition.category)?._id || null;
    product.collections = (definition.collections || []).map((s) => collections.get(s)?._id).filter(Boolean);
    product.images = images;
    product.variants = buildVariants(definition, index);
    product.material = definition.material;
    product.careInstructions = definition.care;
    product.fitNotes = definition.fit;
    product.sizeGuideKey = 'womens-apparel';
    product.tags = definition.tags || [];
    product.isFeatured = Boolean(definition.featured);
    product.isNewArrival = Boolean(definition.newArrival);
    product.rating = { average: seededInt(slug, 42, 50) / 10, count: seededInt(`${slug}-c`, 4, 60) };
    product.salesCount = seededInt(`${slug}-s`, 0, 90);
    product.seo = {
      title: `${definition.title} — Dayedes`,
      description: definition.subtitle ? `${definition.subtitle}. ${definition.description.slice(0, 120)}…` : definition.description.slice(0, 150),
    };
    await product.save();
    products.push(product);
  }
  return products;
}

async function seedMedia(products, uploader) {
  for (const product of products.slice(0, 12)) {
    for (const [index, image] of product.images.entries()) {
      const key = `products/seed/${product.slug}-${index + 1}.jpg`;
      await Media.findOneAndUpdate(
        { key },
        {
          key,
          url: image.url,
          filename: `${product.slug}-${index + 1}.jpg`,
          folder: 'products',
          size: 480000,
          contentType: 'image/jpeg',
          storage: 'local',
          uploadedBy: uploader?._id || null,
          status: 'available',
        },
        { upsert: true, setDefaultsOnInsert: true },
      );
    }
  }
}

async function seedContent(admin) {
  for (const page of CONTENT_PAGES()) {
    await ContentPage.findOneAndUpdate(
      { key: page.key },
      {
        $set: {
          key: page.key,
          title: page.title,
          seo: page.seo,
          published: true,
          updatedBy: admin?._id || null,
          sections: (page.sections || []).map((section, index) => ({
            type: section.type,
            position: section.position ?? index,
            visible: true,
            data: section.data || {},
          })),
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  for (const faq of FAQS) {
    await Faq.findOneAndUpdate({ question: faq.question }, { $set: { ...faq, isActive: true } }, { upsert: true, setDefaultsOnInsert: true });
  }

  for (const discount of DISCOUNTS) {
    await Discount.findOneAndUpdate(
      { code: discount.code },
      { $set: { ...discount, appliesTo: { type: 'all', ids: [] } } },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }
}

async function seedPeople() {
  const admin = await upsertUser({
    email: env.SEED_ADMIN_EMAIL.toLowerCase(),
    password: env.SEED_ADMIN_PASSWORD,
    firstName: 'Aditi',
    lastName: 'Rao',
    role: ROLES.SUPERADMIN,
    status: USER_STATUS.APPROVED,
    permissions: PERMISSION_KEYS,
    approvedAt: new Date(),
    phone: '+91 98200 11223',
  });

  const staff = [];
  for (const person of STAFF) {
    staff.push(
      await upsertUser({
        ...person,
        status: USER_STATUS.APPROVED,
        approvedAt: new Date(),
        approvedBy: admin._id,
      }),
    );
  }

  const customers = [];
  for (const [index, person] of CUSTOMERS.entries()) {
    const { city, state, postalCode, ...rest } = person;
    const customer = await upsertUser({
      ...rest,
      password: 'Dayedes@2026',
      role: ROLES.CUSTOMER,
      phone: `+91 9${seededInt(person.email, 100000000, 899999999)}`,
      customerGroup: index % 3 === 0 ? 'private-client' : 'retail',
      tags: index % 3 === 0 ? ['private-client'] : [],
      approvedAt: person.status === USER_STATUS.APPROVED ? new Date(Date.now() - (index + 2) * 86400000) : null,
      createdAt: new Date(Date.now() - (index + 3) * 5 * 86400000),
    });
    if (!customer.addresses.length) {
      customer.addresses.push({
        label: 'Home',
        firstName: customer.firstName,
        lastName: customer.lastName,
        line1: `${seededInt(customer.email, 1, 220)} Sassoon Road`,
        line2: 'Flat 4B',
        city,
        state,
        postalCode,
        country: 'IN',
        phone: customer.phone,
        isDefault: true,
      });
      customer.defaultAddressId = customer.addresses[0]._id;
      await customer.save();
    }
    customers.push(customer);
  }

  return { admin, staff, customers };
}

export const ORDER_PLAN = [
  { status: 'pending', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', method: 'cod', daysAgo: 0 },
  { status: 'pending', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', method: 'cod', daysAgo: 1 },
  { status: 'confirmed', paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled', method: 'razorpay', daysAgo: 2 },
  { status: 'confirmed', paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled', method: 'razorpay', daysAgo: 4 },
  { status: 'processing', paymentStatus: 'paid', fulfillmentStatus: 'partially_fulfilled', method: 'razorpay', daysAgo: 6 },
  { status: 'shipped', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'razorpay', daysAgo: 9, tracking: true },
  { status: 'shipped', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'cod', daysAgo: 12, tracking: true },
  { status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'razorpay', daysAgo: 18, tracking: true },
  { status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'cod', daysAgo: 25, tracking: true },
  { status: 'delivered', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled', method: 'razorpay', daysAgo: 33, tracking: true },
  { status: 'cancelled', paymentStatus: 'unpaid', fulfillmentStatus: 'unfulfilled', method: 'cod', daysAgo: 40 },
  { status: 'refunded', paymentStatus: 'refunded', fulfillmentStatus: 'returned', method: 'razorpay', daysAgo: 52 },
];

async function seedOrders(products, customers, settings) {
  const existing = await Order.countDocuments();
  if (existing >= ORDER_PLAN.length) {
    logger.info(`orders already seeded (${existing}) — skipping`);
    return [];
  }

  const approved = customers.filter((c) => c.status === USER_STATUS.APPROVED);
  const orders = [];

  for (const [index, plan] of ORDER_PLAN.entries()) {
    const orderNumber = `DYD-${ORDER_NUMBER_BASE + index + 1}`;
    if (await Order.exists({ orderNumber })) continue;

    const customer = approved[index % approved.length];
    const address = customer.addresses[0];
    const lineCount = 1 + (index % 3);
    const items = [];

    for (let i = 0; i < lineCount; i += 1) {
      const product = products[(index * 3 + i * 5) % products.length];
      const variant = product.variants[(index + i) % product.variants.length];
      const quantity = 1 + ((index + i) % 2);
      items.push({
        productId: product._id,
        variantId: variant._id,
        title: product.title,
        variantTitle: variant.title,
        sku: variant.sku,
        slug: product.slug,
        thumbnail: product.images[0]?.url || '',
        unitPrice: variant.price,
        quantity,
        lineTotal: variant.price * quantity,
      });
    }

    const subtotal = items.reduce((acc, i) => acc + i.lineTotal, 0);
    const discountTotal = index % 5 === 0 ? percentOf(subtotal, 10) : 0;
    const afterDiscount = subtotal - discountTotal;
    const option = SHIPPING_OPTIONS[index % 2];
    const shippingTotal = afterDiscount >= settings.freeShippingThreshold && option.id === 'standard' ? 0 : option.amount;
    const taxTotal = percentOf(afterDiscount, settings.taxRatePercent);
    const total = afterDiscount + shippingTotal + taxTotal;
    const placedAt = new Date(Date.now() - plan.daysAgo * 86400000);

    const timeline = [{ at: placedAt, type: 'created', message: `Order placed (${plan.method === 'cod' ? 'cash on delivery' : 'Razorpay'})`, by: 'customer' }];
    if (['confirmed', 'processing', 'shipped', 'delivered', 'refunded'].includes(plan.status)) {
      timeline.push({ at: new Date(placedAt.getTime() + 3600000), type: 'status', message: 'Order confirmed', by: 'system' });
    }
    if (plan.tracking) {
      timeline.push({ at: new Date(placedAt.getTime() + 86400000), type: 'fulfillment', message: 'Parcel collected by Bluedart', by: 'meera@dayedes.com' });
    }
    if (plan.status === 'cancelled') {
      timeline.push({ at: new Date(placedAt.getTime() + 7200000), type: 'cancelled', message: 'Order cancelled at the client’s request', by: 'customer' });
    }
    if (plan.status === 'refunded') {
      timeline.push({ at: new Date(placedAt.getTime() + 5 * 86400000), type: 'refund', message: 'Returned and refunded in full', by: 'rohan@dayedes.com' });
    }

    const order = await Order.create({
      orderNumber,
      userId: customer._id,
      email: customer.email,
      items,
      subtotal,
      discountTotal,
      shippingTotal,
      taxTotal,
      total,
      refundedTotal: plan.status === 'refunded' ? total : 0,
      taxRatePercent: settings.taxRatePercent,
      discount: discountTotal ? { code: 'WELCOME10', type: 'percentage', value: 10, amount: discountTotal } : null,
      status: plan.status,
      paymentStatus: plan.paymentStatus,
      fulfillmentStatus: plan.fulfillmentStatus,
      paymentMethod: plan.method,
      payment: {
        provider: plan.method,
        orderId: plan.method === 'razorpay' ? `order_seed${index}${seededInt(orderNumber, 1000, 9999)}` : '',
        paymentId: plan.method === 'razorpay' && plan.paymentStatus !== 'unpaid' ? `pay_seed${index}${seededInt(orderNumber, 1000, 9999)}` : '',
        signature: '',
      },
      shippingAddress: {
        label: address.label,
        firstName: address.firstName,
        lastName: address.lastName,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: 'IN',
        phone: address.phone,
      },
      billingAddress: {
        label: address.label,
        firstName: address.firstName,
        lastName: address.lastName,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: 'IN',
        phone: address.phone,
      },
      shippingMethod: { id: option.id, name: option.name, amount: shippingTotal },
      trackingNumber: plan.tracking ? `BD${seededInt(orderNumber, 100000000, 999999999)}` : null,
      trackingUrl: plan.tracking ? 'https://www.bluedart.com/tracking' : null,
      carrier: plan.tracking ? 'Bluedart' : null,
      notes: index % 4 === 0 ? 'Please leave with the concierge if I am not home.' : '',
      timeline,
      refunds: plan.status === 'refunded' ? [{ amount: total, reason: 'Returned within the fourteen-day window', at: new Date(placedAt.getTime() + 5 * 86400000), by: 'rohan@dayedes.com' }] : [],
      inventoryRestocked: ['cancelled', 'refunded'].includes(plan.status),
      placedAt,
      createdAt: placedAt,
    });
    orders.push(order);
  }

  // Keep the order-number sequence ahead of what we just wrote.
  await Counter.findOneAndUpdate({ _id: ORDER_COUNTER_KEY }, { $set: { seq: ORDER_PLAN.length } }, { upsert: true });
  return orders;
}

async function seedAbandonedCarts(products, customers) {
  const approved = customers.filter((c) => c.status === USER_STATUS.APPROVED);
  for (const [index, customer] of approved.slice(0, 2).entries()) {
    const existing = await Cart.findOne({ userId: customer._id, status: 'active' });
    if (existing && existing.items.length) continue;
    const cart = existing || new Cart({ userId: customer._id, status: 'active' });
    const product = products[(index + 4) % products.length];
    cart.items = [{ productId: product._id, variantId: product.variants[0]._id, quantity: 1 + index }];
    cart.updatedAt = new Date(Date.now() - (index + 1) * 3 * 86400000);
    await cart.save();
  }
}

async function seedMessages(customers) {
  const samples = [
    {
      name: `${customers[0].firstName} ${customers[0].lastName}`,
      email: customers[0].email,
      subject: 'Sizing on the wide-leg trouser',
      message: 'I am between S and M on your chart — which would you suggest for the wide-leg wool trouser? I am 168cm.',
      status: 'new',
    },
    {
      name: `${customers[1].firstName} ${customers[1].lastName}`,
      email: customers[1].email,
      subject: 'Repair request',
      message: 'The belt loop on my trench has come loose after two winters. Can you repair it?',
      status: 'read',
    },
    {
      name: 'Press — The Voice of Fashion',
      email: 'features@example.com',
      subject: 'Press',
      message: 'We are writing a piece on Indian ateliers and would love to include Dayedes. Who should we speak to?',
      status: 'resolved',
      internalNote: 'Replied 12 June — Aditi to call.',
    },
  ];
  for (const sample of samples) {
    await ContactMessage.findOneAndUpdate({ subject: sample.subject, email: sample.email }, { $set: sample }, { upsert: true, setDefaultsOnInsert: true });
  }
}

async function seedActivity(admin, staff) {
  const count = await ActivityLog.countDocuments();
  if (count > 0) return;
  const actors = [admin, ...staff];
  const entries = [
    { action: 'product.created', entity: 'product', message: 'Silk Column Dress' },
    { action: 'product.updated', entity: 'product', message: 'Sculpted Wool Blazer' },
    { action: 'customer.approved', entity: 'user', message: 'Ananya Krishnan' },
    { action: 'order.status.changed', entity: 'order', message: 'DYD-100006 → shipped' },
    { action: 'inventory.adjusted', entity: 'variant', message: 'Stock take — 24 variants' },
    { action: 'content.page.updated', entity: 'contentPage', message: 'home' },
    { action: 'discount.created', entity: 'discount', message: 'WELCOME10' },
  ];
  for (const [index, entry] of entries.entries()) {
    const actor = actors[index % actors.length];
    await ActivityLog.create({
      actor: { id: actor._id, name: `${actor.firstName} ${actor.lastName}`, email: actor.email, role: actor.role },
      action: entry.action,
      entity: entry.entity,
      entityId: '',
      changes: { summary: entry.message },
      at: new Date(Date.now() - index * 6 * 3600000),
    });
  }
}

async function main() {
  await connectDb();
  if (FRESH) await wipe();

  const settings = await seedSettings();
  const { admin, staff, customers } = await seedPeople();
  const taxonomy = await seedTaxonomy();
  const products = await seedProducts(taxonomy);
  await seedMedia(products, admin);
  await seedContent(admin);
  const orders = await seedOrders(products, customers, settings);
  await seedAbandonedCarts(products, customers);
  await seedMessages(customers);
  await seedActivity(admin, staff);

  const counts = {
    users: await User.countDocuments(),
    categories: await Category.countDocuments(),
    collections: await Collection.countDocuments(),
    products: await Product.countDocuments(),
    variants: products.reduce((acc, p) => acc + p.variants.length, 0),
    orders: await Order.countDocuments(),
    ordersCreatedNow: orders.length,
    discounts: await Discount.countDocuments(),
    pages: await ContentPage.countDocuments(),
    faqs: await Faq.countDocuments(),
    messages: await ContactMessage.countDocuments(),
  };

  logger.info('seed complete', counts);
  // eslint-disable-next-line no-console
  console.table(counts);
  console.log(`\nSuperadmin: ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`);
  console.log('Staff:      meera@dayedes.com / Dayedes@Staff1  ·  rohan@dayedes.com / Dayedes@Staff2');
  console.log('Customers:  ananya.krishnan@example.com … / Dayedes@2026 (mixed approval states)\n');

  await disconnectDb();
  process.exit(0);
}

// Only run when invoked directly (`npm run seed`); importing this module for
// tests or tooling gives you the datasets above without touching a database.
const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  main().catch(async (error) => {
    logger.error('seed failed', { message: error.message, stack: error.stack });
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}
