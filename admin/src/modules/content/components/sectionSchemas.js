/**
 * Per-type field schema map. The editor is schema-driven: adding a new section
 * type here is enough for it to appear in the palette and render its fields.
 * Field types: text | textarea | richtext | image | link | number | boolean | list
 */
export const SECTION_SCHEMAS = {
  hero: {
    label: 'Hero',
    description: 'Full-bleed image with headline and call to action.',
    fields: [
      { key: 'eyebrow', label: 'Eyebrow', type: 'text' },
      { key: 'heading', label: 'Heading', type: 'text', required: true },
      { key: 'subheading', label: 'Subheading', type: 'textarea' },
      { key: 'image', label: 'Background image', type: 'image' },
      { key: 'cta', label: 'Call to action', type: 'link' },
      { key: 'align', label: 'Text alignment', type: 'text', placeholder: 'left | center' },
    ],
  },
  banner: {
    label: 'Banner',
    description: 'Slim promotional strip.',
    fields: [
      { key: 'text', label: 'Text', type: 'text', required: true },
      { key: 'link', label: 'Link', type: 'link' },
      { key: 'visibleUntil', label: 'Visible until', type: 'text', placeholder: 'YYYY-MM-DD' },
    ],
  },
  'featured-products': {
    label: 'Featured products',
    description: 'Curated product row.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text' },
      { key: 'collectionSlug', label: 'Collection slug', type: 'text' },
      { key: 'limit', label: 'Number of products', type: 'number' },
      { key: 'showPrices', label: 'Show prices', type: 'boolean' },
    ],
  },
  editorial: {
    label: 'Editorial',
    description: 'Image + long-form copy block.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text' },
      { key: 'body', label: 'Body', type: 'richtext' },
      { key: 'image', label: 'Image', type: 'image' },
      { key: 'reverse', label: 'Image on the right', type: 'boolean' },
    ],
  },
  split: {
    label: 'Split',
    description: 'Two-column panel.',
    fields: [
      { key: 'leftHeading', label: 'Left heading', type: 'text' },
      { key: 'leftBody', label: 'Left body', type: 'textarea' },
      { key: 'rightHeading', label: 'Right heading', type: 'text' },
      { key: 'rightBody', label: 'Right body', type: 'textarea' },
    ],
  },
  quote: {
    label: 'Quote',
    description: 'Pull quote with attribution.',
    fields: [
      { key: 'quote', label: 'Quote', type: 'textarea', required: true },
      { key: 'attribution', label: 'Attribution', type: 'text' },
    ],
  },
  logos: {
    label: 'Logos',
    description: 'Press or partner logo strip.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text' },
      {
        key: 'items',
        label: 'Logos',
        type: 'list',
        itemLabel: 'Logo',
        itemFields: [
          { key: 'name', label: 'Name', type: 'text' },
          { key: 'image', label: 'Image', type: 'image' },
          { key: 'href', label: 'Link', type: 'text' },
        ],
      },
    ],
  },
  newsletter: {
    label: 'Newsletter',
    description: 'Email capture block.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text' },
      { key: 'body', label: 'Body', type: 'textarea' },
      { key: 'buttonLabel', label: 'Button label', type: 'text' },
    ],
  },
  richtext: {
    label: 'Rich text',
    description: 'Free-form copy — used for legal and policy pages.',
    fields: [{ key: 'body', label: 'Body', type: 'richtext', required: true }],
  },
  'faq-list': {
    label: 'FAQ list',
    description: 'Renders FAQs managed in the FAQ screen.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text' },
      { key: 'category', label: 'Only this category', type: 'text' },
    ],
  },
  'contact-form': {
    label: 'Contact form',
    description: 'Contact form wired to the message inbox.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text' },
      { key: 'body', label: 'Intro copy', type: 'textarea' },
      { key: 'showOrderNumber', label: 'Ask for an order number', type: 'boolean' },
    ],
  },
}

export const SECTION_TYPES = Object.keys(SECTION_SCHEMAS)

export function defaultDataFor(type) {
  const schema = SECTION_SCHEMAS[type]
  if (!schema) return {}
  const data = {}
  for (const field of schema.fields) {
    if (field.type === 'boolean') data[field.key] = false
    else if (field.type === 'number') data[field.key] = 0
    else if (field.type === 'list') data[field.key] = []
    else if (field.type === 'link') data[field.key] = { label: '', href: '' }
    else data[field.key] = ''
  }
  return data
}
