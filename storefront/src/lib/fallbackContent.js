/**
 * Editorial fallbacks. Every page prefers the CMS payload from
 * GET /api/content/* and drops to this copy when the API is unreachable or the
 * document has not been seeded yet — so the storefront never shows a blank page.
 */

export const FALLBACK_SETTINGS = {
  storeName: 'Dayedes',
  tagline: 'Contemporary womenswear, made in small runs.',
  logoUrl: '/logo-dayedes.png',
  supportEmail: 'clients@dayedes.com',
  supportPhone: '+91 22 4890 1200',
  addressLines: ['Dayedes Atelier', '14 Kalaghoda Lane, Fort', 'Mumbai 400001, India'],
  copyrightText: `© ${new Date().getFullYear()} Dayedes. All rights reserved.`,
  legalEntityName: 'Dayedes Studio Private Limited',
  gstin: '',
  cin: '',
  socials: {
    instagram: 'https://instagram.com/dayedes',
    facebook: '',
    pinterest: 'https://pinterest.com/dayedes',
    linkedin: '',
  },
  footerColumns: [
    {
      heading: 'Shop',
      links: [
        { label: 'New Arrivals', href: '/shop?sort=newest' },
        { label: 'Dresses', href: '/shop/dresses' },
        { label: 'Shirts & Blouses', href: '/shop/shirts-blouses' },
        { label: 'Knitwear', href: '/shop/knitwear' },
        { label: 'All Pieces', href: '/shop' },
      ],
    },
    {
      heading: 'The House',
      links: [
        { label: 'Our Story', href: '/about' },
        { label: 'Craft & Materials', href: '/about' },
        { label: 'Collections', href: '/collections/resort-ss26' },
        { label: 'Journal', href: '/about' },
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
  announcementBar: {
    enabled: true,
    text: 'Complimentary shipping on orders above ₹5,000 · Members-only atelier access',
    href: '/shop',
  },
  currency: 'INR',
  taxRatePercent: 18,
  freeShippingThreshold: 500000,
  registrationApprovalRequired: true,
  registrationPendingMessage:
    'Every Dayedes account is reviewed by a member of our client team before the collection opens. We usually respond within one business day.',
};

export const FALLBACK_HOME_SECTIONS = [
  {
    id: 'hero',
    type: 'hero',
    position: 0,
    visible: true,
    data: {
      eyebrow: 'Resort SS26',
      title: 'Clothes that hold their shape, and yours',
      body:
        'A short collection of column dresses, fluid trousers and hand-finished shirting — cut from Indian linen, mulberry silk and long-staple cotton.',
      primaryCta: { label: 'Shop the collection', href: '/shop' },
      secondaryCta: { label: 'Read the story', href: '/about' },
      image: '',
      align: 'left',
    },
  },
  {
    id: 'editorial',
    type: 'editorial',
    position: 1,
    visible: true,
    data: {
      eyebrow: 'The house',
      title: 'Small runs, long lives',
      body:
        'Dayedes was founded on a simple frustration: beautiful fabric wasted on clothes that fall apart. We cut in runs of forty to sixty pieces, finish seams by hand in our Mumbai atelier, and only reorder a style when it has earned it.\n\nNothing here is designed for a single season. The linen softens, the silk settles, the trousers keep their line through a hundred washes.',
      image: '',
      cta: { label: 'Inside the atelier', href: '/about' },
      reverse: false,
    },
  },
  {
    id: 'featured',
    type: 'featured-products',
    position: 2,
    visible: true,
    data: {
      eyebrow: 'Selected',
      title: 'Pieces we are wearing now',
      description: 'The styles our clients return to season after season.',
      query: { sort: 'popular', limit: 8 },
      cta: { label: 'View all', href: '/shop' },
    },
  },
  {
    id: 'categories',
    type: 'banner',
    position: 3,
    visible: true,
    data: {
      eyebrow: 'Categories',
      title: 'Start with a shape',
      tiles: [
        { label: 'Dresses', href: '/shop/dresses' },
        { label: 'Shirts & Blouses', href: '/shop/shirts-blouses' },
        { label: 'Trousers', href: '/shop/trousers' },
        { label: 'Knitwear', href: '/shop/knitwear' },
      ],
    },
  },
  {
    id: 'new-arrivals',
    type: 'featured-products',
    position: 4,
    visible: true,
    data: {
      eyebrow: 'Just arrived',
      title: 'New this month',
      layout: 'rail',
      query: { sort: 'newest', limit: 8 },
      cta: { label: 'See everything new', href: '/shop?sort=newest' },
    },
  },
  {
    id: 'quote',
    type: 'quote',
    position: 5,
    visible: true,
    data: {
      quote:
        'I have worn the same Dayedes shirt to a board meeting and a beach wedding in the same week. It behaved impeccably at both.',
      attribution: 'Ananya R., client since 2024',
    },
  },
  {
    id: 'split',
    type: 'split',
    position: 6,
    visible: true,
    data: {
      eyebrow: 'Made to be kept',
      title: 'Care, repair, and a second life',
      body:
        'Every order arrives with a care card written for its exact fabric. Send a piece back to the atelier at any point in its life and we will repair a seam, replace a button or re-hem it — at cost, for as long as you own it.',
      cta: { label: 'Client care', href: '/contact' },
      bullets: [
        'Hand-finished seams and French hems',
        'Natural fibres from Indian mills',
        'Free repairs at cost, for life',
      ],
    },
  },
  {
    id: 'newsletter',
    type: 'newsletter',
    position: 7,
    visible: true,
    data: {
      eyebrow: 'Stay close',
      title: 'Collection notes, twice a season',
      body: 'Early access to new runs, restock alerts and the occasional letter from the atelier. No noise.',
    },
  },
];

export const FALLBACK_PAGES = {
  about: {
    key: 'about',
    title: 'Our Story',
    seo: {
      title: 'Our Story',
      description:
        'Dayedes is a Mumbai atelier making contemporary womenswear in small runs from natural Indian fabrics.',
    },
    sections: [
      {
        id: 'about-hero',
        type: 'hero',
        visible: true,
        data: {
          eyebrow: 'Est. 2023 · Mumbai',
          title: 'A small house, deliberately',
          body:
            'Dayedes makes contemporary womenswear in runs of forty to sixty pieces, from fabric woven within a day of our atelier.',
          align: 'center',
        },
      },
      {
        id: 'about-story',
        type: 'richtext',
        visible: true,
        data: {
          title: 'How we started',
          html: `<p>Dayedes began in a two-room studio in Fort with three sewing machines and a roll of Kerala linen that nobody wanted because the weave was slightly irregular. That irregularity became our first shirt, and the shirt found forty women who understood it.</p>
<p>We have grown carefully since. The atelier now employs eleven people, nine of whom are women, all salaried rather than piece-rated. We still cut in short runs, because a short run means we can look at every panel before it becomes a garment, and because we would rather sell out than discount.</p>
<h2>What we make</h2>
<p>Column dresses that skim rather than cling. Shirting with a collar that stands without fusing. Trousers cut high and straight, in weights that work from a Mumbai monsoon to a Delhi December. The palette stays close to the ground — indigo, sage, bone, ink — so that pieces bought two years apart still speak to one another.</p>
<h2>Where the fabric comes from</h2>
<p>Long-staple cotton from Coimbatore. Mulberry silk from Bengaluru. Linen from a family mill outside Kochi that has been weaving for four generations. We visit every mill we buy from, and we pay the invoice inside fourteen days — an unglamorous policy that matters more to a small weaver than any certification.</p>
<h2>Why the storefront is private</h2>
<p>Our runs are small enough that we would rather know who is buying. Registering takes a minute; a member of the client team reviews each request, usually within a business day. Once you are approved, the full collection, restock alerts and atelier access open up.</p>`,
        },
      },
      {
        id: 'about-values',
        type: 'split',
        visible: true,
        data: {
          eyebrow: 'How we work',
          title: 'Three commitments',
          bullets: [
            'Natural fibres only — no polyester, no blends we cannot name.',
            'Salaried makers, paid monthly, named on the care card inside every garment.',
            'Repairs at cost for the lifetime of the piece, whoever owns it.',
          ],
          body:
            'These are not marketing positions. They are the reasons a Dayedes piece costs what it costs, and the reasons it should outlast the season you bought it in.',
        },
      },
    ],
  },

  faq: {
    key: 'faq',
    title: 'Frequently Asked Questions',
    seo: {
      title: 'FAQ',
      description: 'Answers on approval, sizing, shipping, returns and care for Dayedes clients.',
    },
    body:
      'Cannot find what you need? Write to the client team and a person — not a bot — will reply within one business day.',
  },

  contact: {
    key: 'contact',
    title: 'Contact',
    seo: {
      title: 'Contact',
      description: 'Reach the Dayedes client team by email, phone or the contact form.',
    },
    body:
      'The atelier is open Monday to Saturday, 10am to 7pm IST. We answer every message ourselves, usually the same day.',
  },

  'shipping-info': {
    key: 'shipping-info',
    title: 'Shipping & Returns',
    seo: {
      title: 'Shipping & Returns',
      description: 'Delivery timelines, charges, returns and exchange policy for Dayedes orders.',
    },
    body:
      'Every order is packed by hand in the Mumbai atelier and dispatched with a signature-required courier.',
  },

  'privacy-policy': {
    key: 'privacy-policy',
    title: 'Privacy Policy',
    seo: {
      title: 'Privacy Policy',
      description: 'How Dayedes collects, uses and protects your personal information.',
    },
    body: `<p><em>Last updated 1 January 2026.</em></p>
<p>Dayedes Studio Private Limited ("Dayedes", "we", "us") operates dayedes.com. This policy explains what we collect, why, and what you can ask us to do about it.</p>
<h2>What we collect</h2>
<ul>
<li><strong>Account details</strong> — name, email address, phone number, and the business or interest details you provide when you request access. We use these to review your registration and to contact you about orders.</li>
<li><strong>Order details</strong> — shipping and billing address, items purchased, order value and delivery status.</li>
<li><strong>Technical data</strong> — IP address, browser type and pages visited, used only to keep the site secure and working.</li>
</ul>
<p>We do not store card numbers. Online payments, when enabled, are processed by our payment partner and never touch our servers.</p>
<h2>Why we collect it</h2>
<p>To review access requests, fulfil and deliver orders, handle returns, prevent fraud, and — only if you have opted in — to send collection notes. We do not sell, rent or trade your data.</p>
<h2>Who we share it with</h2>
<p>Only with the parties needed to complete your order: our courier partner, our payment processor, and our email provider. Each is bound by contract to use your data solely for that purpose.</p>
<h2>How long we keep it</h2>
<p>Order records are retained for eight years as required by Indian tax law. Account data is kept until you ask us to delete it. Marketing consent is kept until you withdraw it.</p>
<h2>Your rights</h2>
<p>You may request a copy of your data, ask us to correct it, ask us to delete your account, or withdraw marketing consent at any time by writing to <a href="mailto:privacy@dayedes.com">privacy@dayedes.com</a>. We respond within thirty days.</p>
<h2>Cookies</h2>
<p>We use a single essential cookie to keep you signed in, and session storage to remember your recent searches. We do not run third-party advertising trackers.</p>
<h2>Contact</h2>
<p>Questions about this policy: <a href="mailto:privacy@dayedes.com">privacy@dayedes.com</a>, or write to Dayedes Atelier, 14 Kalaghoda Lane, Fort, Mumbai 400001.</p>`,
  },

  'terms-conditions': {
    key: 'terms-conditions',
    title: 'Terms & Conditions',
    seo: {
      title: 'Terms & Conditions',
      description: 'The terms governing your use of dayedes.com and any order placed through it.',
    },
    body: `<p><em>Last updated 1 January 2026.</em></p>
<p>These terms govern your use of dayedes.com and any order you place through it. By registering for an account you accept them.</p>
<h2>1. Access by approval</h2>
<p>The Dayedes storefront is private. Registration creates an account with pending status; access to the collection begins only once a member of our team approves it. We may decline or withdraw access at our discretion, and will tell you why if we do.</p>
<h2>2. Your account</h2>
<p>Keep your password confidential and tell us promptly if you believe it has been compromised. You are responsible for activity under your account. One account per person; accounts may not be shared or transferred.</p>
<h2>3. Products and pricing</h2>
<p>All prices are in Indian Rupees and include GST at the prevailing rate unless stated otherwise. Colours may vary slightly between screens and cloth. Because pieces are made in small runs, availability shown at the time of browsing is not a guarantee of stock at the time of payment; if an item sells out after you order, we will contact you and refund in full.</p>
<h2>4. Orders and payment</h2>
<p>Your order is an offer to buy. A contract forms only when we confirm dispatch. Cash on delivery is available across India; online payment methods are shown at checkout when enabled. We may cancel an order where there is an obvious pricing error, suspected fraud, or an undeliverable address.</p>
<h2>5. Delivery</h2>
<p>Timelines quoted on the Shipping page are estimates, not guarantees. Risk passes to you on delivery. Please inspect your parcel and tell us about any damage within forty-eight hours.</p>
<h2>6. Returns and exchanges</h2>
<p>Unworn, unwashed pieces with tags attached may be returned within fourteen days of delivery. Made-to-measure and altered pieces, and items marked final sale, are not returnable except where faulty. Full detail is on the Shipping &amp; Returns page.</p>
<h2>7. Intellectual property</h2>
<p>All imagery, copy, patterns and the Dayedes name are our property. You may not reproduce them commercially without written permission.</p>
<h2>8. Liability</h2>
<p>Nothing here limits liability for death, personal injury or fraud. Otherwise our liability for any order is limited to the amount you paid for it. We are not liable for indirect or consequential loss.</p>
<h2>9. Governing law</h2>
<p>These terms are governed by the laws of India. Disputes fall to the exclusive jurisdiction of the courts of Mumbai, Maharashtra.</p>
<h2>10. Changes</h2>
<p>We may update these terms; the version in force is the one published here when you place your order. Material changes will be notified by email.</p>
<h2>Contact</h2>
<p>Dayedes Studio Private Limited · 14 Kalaghoda Lane, Fort, Mumbai 400001 · <a href="mailto:clients@dayedes.com">clients@dayedes.com</a></p>`,
  },
};

export const FALLBACK_FAQS = [
  {
    id: 'faq-access-1',
    category: 'Account & Access',
    position: 0,
    question: 'Why do I need approval to browse the collection?',
    answer:
      'Our runs are small — usually forty to sixty pieces per style — so we keep the storefront private and know who is buying. It also lets us give priority to existing clients when a style restocks. Approval is usually granted within one business day.',
  },
  {
    id: 'faq-access-2',
    category: 'Account & Access',
    position: 1,
    question: 'How long does approval take?',
    answer:
      'Most requests are reviewed within one business day (Monday to Saturday, 10am–7pm IST). If we need anything further we will email you directly. You will receive an email the moment your account opens.',
  },
  {
    id: 'faq-access-3',
    category: 'Account & Access',
    position: 2,
    question: 'My request was declined. Can I appeal?',
    answer:
      'Yes. Write to clients@dayedes.com with your registered email address and a line about what you are looking for. Most declines are simply incomplete registrations and are easily resolved.',
  },
  {
    id: 'faq-sizing-1',
    category: 'Sizing & Fit',
    position: 3,
    question: 'How does Dayedes sizing run?',
    answer:
      'We cut on an Indian size block from XS to XXL. Shirting and dresses run true to size with a relaxed shoulder; trousers run close at the waist. Each product page carries a fit note and a full measurement table under Fit & Sizing.',
  },
  {
    id: 'faq-sizing-2',
    category: 'Sizing & Fit',
    position: 4,
    question: 'I am between two sizes. What should I do?',
    answer:
      'Take the larger size for tailored pieces — jackets, trousers, structured dresses — and the smaller for knits and bias cuts. If you are still unsure, send your measurements to clients@dayedes.com and we will tell you honestly which will sit better.',
  },
  {
    id: 'faq-sizing-3',
    category: 'Sizing & Fit',
    position: 5,
    question: 'Do you offer alterations?',
    answer:
      'We hem trousers and take in waists at no charge within thirty days of delivery — you cover only the courier. Write to us before sending anything back so we can log the alteration.',
  },
  {
    id: 'faq-orders-1',
    category: 'Orders & Payment',
    position: 6,
    question: 'Which payment methods can I use?',
    answer:
      'Cash on delivery is available across India today. Card, UPI and netbanking through Razorpay are being enabled shortly and will appear at checkout automatically once live.',
  },
  {
    id: 'faq-orders-2',
    category: 'Orders & Payment',
    position: 7,
    question: 'Can I change or cancel an order?',
    answer:
      'You can cancel from your account while an order is still Pending or Confirmed. Once it moves to Processing the piece is being packed and we can no longer stop it — but a return is always available.',
  },
  {
    id: 'faq-orders-3',
    category: 'Orders & Payment',
    position: 8,
    question: 'Do you have a discount code programme?',
    answer:
      'Occasionally, for client events and archive releases. Codes are entered in your bag before checkout and apply to the subtotal before shipping and tax.',
  },
  {
    id: 'faq-shipping-1',
    category: 'Shipping & Delivery',
    position: 9,
    question: 'How quickly do orders ship?',
    answer:
      'In-stock pieces leave the atelier within two business days. Metro addresses receive in two to four business days, the rest of India in four to seven. You will receive tracking as soon as the parcel is collected.',
  },
  {
    id: 'faq-shipping-2',
    category: 'Shipping & Delivery',
    position: 10,
    question: 'Is shipping free?',
    answer:
      'Shipping is complimentary on orders above ₹5,000. Below that a flat ₹149 applies anywhere in India.',
  },
  {
    id: 'faq-shipping-3',
    category: 'Shipping & Delivery',
    position: 11,
    question: 'Do you ship internationally?',
    answer:
      'Not through the storefront yet. If you are outside India, write to clients@dayedes.com and we will quote a courier for your address.',
  },
  {
    id: 'faq-returns-1',
    category: 'Returns & Care',
    position: 12,
    question: 'What is your returns policy?',
    answer:
      'Fourteen days from delivery, unworn and unwashed with tags attached. Request a return from your order page and we will arrange a pickup. Refunds are issued to the original method within five to seven business days of the piece reaching us.',
  },
  {
    id: 'faq-returns-2',
    category: 'Returns & Care',
    position: 13,
    question: 'How should I care for my pieces?',
    answer:
      'Linen and cotton: cold machine wash on a gentle cycle, line dry in shade, press while slightly damp. Silk: dry clean, or hand wash cold with a pH-neutral detergent. Every order includes a care card written for that exact fabric.',
  },
  {
    id: 'faq-returns-3',
    category: 'Returns & Care',
    position: 14,
    question: 'Something has come loose. Can you repair it?',
    answer:
      'Yes — for the lifetime of the garment, at cost. Send it to the atelier with a note and we will repair seams, replace buttons or re-hem. Write to clients@dayedes.com first so we can watch for the parcel.',
  },
];

export const SHIPPING_ZONES = [
  {
    zone: 'Mumbai & Metro (Delhi NCR, Bengaluru, Chennai, Hyderabad, Kolkata, Pune)',
    dispatch: 'Within 2 business days',
    delivery: '2–4 business days',
    charge: '₹149 · free above ₹5,000',
  },
  {
    zone: 'Tier II & III cities',
    dispatch: 'Within 2 business days',
    delivery: '4–7 business days',
    charge: '₹149 · free above ₹5,000',
  },
  {
    zone: 'North East, Jammu & Kashmir, Ladakh, Andaman & Nicobar',
    dispatch: 'Within 2 business days',
    delivery: '7–10 business days',
    charge: '₹249 · free above ₹5,000',
  },
  {
    zone: 'International',
    dispatch: 'On request',
    delivery: 'Quoted per address',
    charge: 'Write to clients@dayedes.com',
  },
];

export const RETURNS_POLICY = [
  {
    title: 'Fourteen days to decide',
    body: 'Return any unworn, unwashed piece with its tags within fourteen days of delivery. Start the return from your order page and we will arrange a pickup at no cost to you.',
  },
  {
    title: 'Exchanges',
    body: 'Size exchanges are free while the replacement size is in stock. Request an exchange and we will hold the new size for seventy-two hours while the original travels back.',
  },
  {
    title: 'Refunds',
    body: 'Once the piece reaches the atelier and passes inspection, refunds are issued to the original payment method within five to seven business days. Cash-on-delivery orders are refunded by bank transfer.',
  },
  {
    title: 'What we cannot take back',
    body: 'Made-to-measure and altered pieces, and anything marked final sale, unless the item is faulty. Faults are always our responsibility, whatever the date.',
  },
];
