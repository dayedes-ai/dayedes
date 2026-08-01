import mongoose from 'mongoose';
import { CURRENCY } from '../config/constants.js';

export const DEFAULT_SETTINGS = {
  key: 'store',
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
    {
      heading: 'Shop',
      links: [
        { label: 'New arrivals', href: '/shop?sort=newest' },
        { label: 'Dresses', href: '/shop/dresses' },
        { label: 'Tailoring', href: '/shop/tailoring' },
        { label: 'Knitwear', href: '/shop/knitwear' },
        { label: 'The Atelier Edit', href: '/collections/the-atelier-edit' },
      ],
    },
    {
      heading: 'Client care',
      links: [
        { label: 'Contact', href: '/contact' },
        { label: 'Shipping', href: '/shipping-info' },
        { label: 'Returns & exchanges', href: '/returns' },
        { label: 'Size guide', href: '/size-guide' },
        { label: 'FAQ', href: '/faq' },
      ],
    },
    {
      heading: 'House',
      links: [
        { label: 'Our story', href: '/about' },
        { label: 'Makers & mills', href: '/about#makers' },
        { label: 'Responsibility', href: '/about#responsibility' },
        { label: 'Careers', href: '/contact?subject=Careers' },
      ],
    },
    {
      heading: 'Legal',
      links: [
        { label: 'Privacy policy', href: '/privacy-policy' },
        { label: 'Terms & conditions', href: '/terms-conditions' },
        { label: 'Returns policy', href: '/returns' },
      ],
    },
  ],
  announcementBar: {
    enabled: true,
    text: 'Complimentary shipping on orders above ₹5,000 · Made to last, made in India',
    href: '/shop',
  },
  currency: CURRENCY,
  taxRatePercent: 18,
  freeShippingThreshold: 500000,
  registrationApprovalRequired: true,
  registrationPendingMessage:
    'Thank you for requesting access to Dayedes. Our client team reviews every application by hand — you will hear from us within one working day.',
};

const linkSchema = new mongoose.Schema({ label: String, href: String }, { _id: false });

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'store', unique: true, index: true },
    storeName: { type: String, default: DEFAULT_SETTINGS.storeName },
    tagline: { type: String, default: DEFAULT_SETTINGS.tagline },
    logoUrl: { type: String, default: DEFAULT_SETTINGS.logoUrl },
    supportEmail: { type: String, default: DEFAULT_SETTINGS.supportEmail },
    supportPhone: { type: String, default: DEFAULT_SETTINGS.supportPhone },
    addressLines: { type: [String], default: DEFAULT_SETTINGS.addressLines },
    copyrightText: { type: String, default: DEFAULT_SETTINGS.copyrightText },
    legalEntityName: { type: String, default: DEFAULT_SETTINGS.legalEntityName },
    gstin: { type: String, default: DEFAULT_SETTINGS.gstin },
    cin: { type: String, default: DEFAULT_SETTINGS.cin },
    socials: {
      instagram: { type: String, default: '' },
      facebook: { type: String, default: '' },
      pinterest: { type: String, default: '' },
      linkedin: { type: String, default: '' },
    },
    footerColumns: {
      type: [new mongoose.Schema({ heading: String, links: { type: [linkSchema], default: [] } }, { _id: false })],
      default: DEFAULT_SETTINGS.footerColumns,
    },
    announcementBar: {
      enabled: { type: Boolean, default: true },
      text: { type: String, default: DEFAULT_SETTINGS.announcementBar.text },
      href: { type: String, default: '/shop' },
    },
    currency: { type: String, default: CURRENCY },
    taxRatePercent: { type: Number, default: 18, min: 0, max: 100 },
    freeShippingThreshold: { type: Number, default: 500000, min: 0 },
    registrationApprovalRequired: { type: Boolean, default: true },
    registrationPendingMessage: { type: String, default: DEFAULT_SETTINGS.registrationPendingMessage },
  },
  { timestamps: true, versionKey: false },
);

settingSchema.methods.toPublic = function toPublic() {
  return {
    storeName: this.storeName,
    tagline: this.tagline,
    logoUrl: this.logoUrl,
    supportEmail: this.supportEmail,
    supportPhone: this.supportPhone,
    addressLines: this.addressLines || [],
    copyrightText: this.copyrightText,
    legalEntityName: this.legalEntityName,
    gstin: this.gstin,
    cin: this.cin,
    socials: {
      instagram: this.socials?.instagram || '',
      facebook: this.socials?.facebook || '',
      pinterest: this.socials?.pinterest || '',
      linkedin: this.socials?.linkedin || '',
    },
    footerColumns: (this.footerColumns || []).map((c) => ({
      heading: c.heading,
      links: (c.links || []).map((l) => ({ label: l.label, href: l.href })),
    })),
    announcementBar: {
      enabled: this.announcementBar?.enabled ?? false,
      text: this.announcementBar?.text || '',
      href: this.announcementBar?.href || '',
    },
    currency: this.currency,
    taxRatePercent: this.taxRatePercent,
    freeShippingThreshold: this.freeShippingThreshold,
    registrationApprovalRequired: this.registrationApprovalRequired,
    registrationPendingMessage: this.registrationPendingMessage,
    updatedAt: this.updatedAt,
  };
};

/** Fetch the singleton settings doc, creating it with brand defaults on first call. */
settingSchema.statics.getSingleton = async function getSingleton() {
  const existing = await this.findOne({ key: 'store' });
  if (existing) return existing;
  return this.create({ key: 'store' });
};

export const Setting = mongoose.models.Setting || mongoose.model('Setting', settingSchema);
export default Setting;
