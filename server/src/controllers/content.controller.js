import { z } from 'zod';
import ContentPage from '../models/ContentPage.js';
import Setting from '../models/Setting.js';
import Faq from '../models/Faq.js';
import ContactMessage from '../models/ContactMessage.js';
import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import { ok, created } from '../utils/apiResponse.js';
import { parsePagination, buildMeta } from '../utils/pagination.js';
import { CONTACT_STATUS, CONTENT_PAGE_KEYS, SECTION_TYPES } from '../config/constants.js';
import { record } from '../services/activity.service.js';
import { sendMail } from '../services/mail.service.js';

const sectionSchema = z.object({
  id: z.string().optional(),
  type: z.enum(SECTION_TYPES),
  position: z.coerce.number().int().min(0).optional().default(0),
  visible: z.boolean().optional().default(true),
  data: z.record(z.any()).optional().default({}),
});

export const schemas = {
  pageKey: z.object({ key: z.enum(CONTENT_PAGE_KEYS) }),
  page: z.object({
    title: z.string().min(1).max(200),
    sections: z.array(sectionSchema).optional(),
    body: z.string().optional(),
    seo: z.object({ title: z.string().max(200).optional(), description: z.string().max(400).optional() }).optional(),
    published: z.boolean().optional().default(true),
  }),
  settings: z
    .object({
      storeName: z.string().min(1).max(80),
      tagline: z.string().max(200),
      logoUrl: z.string().max(400),
      supportEmail: z.string().email(),
      supportPhone: z.string().max(40),
      addressLines: z.array(z.string().max(200)),
      copyrightText: z.string().max(300),
      legalEntityName: z.string().max(200),
      gstin: z.string().max(40),
      cin: z.string().max(40),
      socials: z.object({
        instagram: z.string().max(300).optional(),
        facebook: z.string().max(300).optional(),
        pinterest: z.string().max(300).optional(),
        linkedin: z.string().max(300).optional(),
      }),
      footerColumns: z.array(
        z.object({
          heading: z.string().max(80),
          links: z.array(z.object({ label: z.string().max(80), href: z.string().max(300) })),
        }),
      ),
      announcementBar: z.object({ enabled: z.boolean(), text: z.string().max(300), href: z.string().max(300) }),
      currency: z.string().length(3),
      taxRatePercent: z.coerce.number().min(0).max(100),
      freeShippingThreshold: z.coerce.number().int().min(0),
      registrationApprovalRequired: z.boolean(),
      registrationPendingMessage: z.string().max(1000),
    })
    .partial(),
  faq: z.object({
    category: z.string().min(1).max(80),
    question: z.string().min(1).max(300),
    answer: z.string().min(1).max(4000),
    position: z.coerce.number().int().min(0).optional().default(0),
    isActive: z.boolean().optional().default(true),
  }),
  contact: z.object({
    name: z.string().min(1, 'Your name is required').max(120),
    email: z.string().email('Enter a valid email address'),
    subject: z.string().max(200).optional().default(''),
    message: z.string().min(5, 'Please tell us a little more').max(4000),
    orderNumber: z.string().max(40).optional().default(''),
  }),
  contactPatch: z.object({
    status: z.enum(CONTACT_STATUS).optional(),
    internalNote: z.string().max(2000).optional(),
  }),
};
schemas.faqPatch = schemas.faq.partial();

/* ------------------------------- pages ------------------------------- */

export const getPage = asyncHandler(async (req, res) => {
  const page = await ContentPage.findOne({ key: req.params.key });
  if (!page) throw ApiError.notFound('That page has not been written yet.');
  const isStaff = req.user && req.user.role !== 'customer';
  if (!page.published && !isStaff) throw ApiError.notFound('That page has not been published.');
  return ok(res, page.toPublic());
});

export const listPages = asyncHandler(async (_req, res) => {
  const pages = await ContentPage.find().sort({ key: 1 });
  return ok(res, pages.map((p) => p.toPublic()));
});

export const putPage = asyncHandler(async (req, res) => {
  const { key } = req.params;
  const page = (await ContentPage.findOne({ key })) || new ContentPage({ key, title: req.body.title });
  page.title = req.body.title;
  if (req.body.sections) {
    page.sections = req.body.sections.map((s, index) => ({
      type: s.type,
      position: s.position ?? index,
      visible: s.visible !== false,
      data: s.data || {},
    }));
  }
  if (req.body.body !== undefined) page.body = req.body.body;
  if (req.body.seo) page.seo = { title: req.body.seo.title || '', description: req.body.seo.description || '' };
  if (req.body.published !== undefined) page.published = req.body.published;
  page.updatedBy = req.user._id;
  await page.save();
  await record(req, 'content.page.updated', 'contentPage', page._id, { key });
  return ok(res, page.toPublic());
});

/* ------------------------------ settings ----------------------------- */

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await Setting.getSingleton();
  return ok(res, settings.toPublic());
});

export const putSettings = asyncHandler(async (req, res) => {
  const settings = await Setting.getSingleton();
  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined) settings[key] = value;
  });
  await settings.save();
  await record(req, 'settings.updated', 'setting', settings._id, { fields: Object.keys(req.body) });
  return ok(res, settings.toPublic());
});

/* -------------------------------- faqs ------------------------------- */

export const listFaqs = asyncHandler(async (req, res) => {
  const filter = req.user && req.user.role !== 'customer' ? {} : { isActive: true };
  if (req.query.category) filter.category = req.query.category;
  const faqs = await Faq.find(filter).sort({ category: 1, position: 1 });
  return ok(res, faqs.map((f) => f.toPublic()));
});

export const createFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.create(req.body);
  await record(req, 'faq.created', 'faq', faq._id, req.body);
  return created(res, faq.toPublic());
});

export const patchFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.findById(req.params.id);
  if (!faq) throw ApiError.notFound('That FAQ does not exist.');
  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined) faq[key] = value;
  });
  await faq.save();
  await record(req, 'faq.updated', 'faq', faq._id, req.body);
  return ok(res, faq.toPublic());
});

export const deleteFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.findByIdAndDelete(req.params.id);
  if (!faq) throw ApiError.notFound('That FAQ does not exist.');
  await record(req, 'faq.deleted', 'faq', req.params.id);
  return ok(res, { deleted: true, id: req.params.id });
});

/* ------------------------------ contact ------------------------------ */

export const postContact = asyncHandler(async (req, res) => {
  const message = await ContactMessage.create({ ...req.body, userId: req.user?._id || null });
  const settings = await Setting.getSingleton();
  await sendMail({
    to: settings.supportEmail,
    subject: `New enquiry: ${message.subject || 'Website contact form'}`,
    text: `${message.name} <${message.email}>\n\n${message.message}`,
  }).catch(() => {});
  return created(res, { id: String(message._id), message: 'Thank you — our client team will be in touch shortly.' });
});

export const listContactMessages = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [messages, total] = await Promise.all([
    ContactMessage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ContactMessage.countDocuments(filter),
  ]);
  return ok(res, messages.map((m) => m.toPublic()), buildMeta({ page, limit, total }));
});

export const patchContactMessage = asyncHandler(async (req, res) => {
  const message = await ContactMessage.findById(req.params.id);
  if (!message) throw ApiError.notFound('That message does not exist.');
  if (req.body.status) message.status = req.body.status;
  if (req.body.internalNote !== undefined) message.internalNote = req.body.internalNote;
  message.handledBy = req.user._id;
  await message.save();
  await record(req, 'contact.updated', 'contactMessage', message._id, req.body);
  return ok(res, message.toPublic());
});

export default {
  schemas,
  getPage,
  listPages,
  putPage,
  getSettings,
  putSettings,
  listFaqs,
  createFaq,
  patchFaq,
  deleteFaq,
  postContact,
  listContactMessages,
  patchContactMessage,
};
