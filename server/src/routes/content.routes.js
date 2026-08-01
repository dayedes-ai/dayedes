import { Router } from 'express';
import controller, { schemas } from '../controllers/content.controller.js';
import validate from '../middleware/validate.js';
import { optionalAuth, requireAuth, requireStaff, requirePermission } from '../middleware/auth.js';
import { strictLimiter } from '../middleware/rateLimit.js';

const router = Router();

// Public reads — the storefront needs these before a customer is approved.
router.get('/settings', controller.getSettings);
router.get('/faqs', optionalAuth, controller.listFaqs);
router.get('/pages', requireAuth, requireStaff, controller.listPages);
router.get('/pages/:key', optionalAuth, validate({ params: schemas.pageKey }), controller.getPage);

router.post('/contact', strictLimiter, optionalAuth, validate({ body: schemas.contact }), controller.postContact);

// Staff writes.
router.put(
  '/pages/:key',
  requireAuth,
  requirePermission('content.write'),
  validate({ params: schemas.pageKey, body: schemas.page }),
  controller.putPage,
);
router.put('/settings', requireAuth, requirePermission('settings.write'), validate({ body: schemas.settings }), controller.putSettings);

router.post('/faqs', requireAuth, requirePermission('content.write'), validate({ body: schemas.faq }), controller.createFaq);
router.patch('/faqs/:id', requireAuth, requirePermission('content.write'), validate({ body: schemas.faqPatch }), controller.patchFaq);
router.delete('/faqs/:id', requireAuth, requirePermission('content.write'), controller.deleteFaq);

router.get('/contact-messages', requireAuth, requireStaff, controller.listContactMessages);
router.patch(
  '/contact-messages/:id',
  requireAuth,
  requireStaff,
  validate({ body: schemas.contactPatch }),
  controller.patchContactMessage,
);

export default router;
