import { Router } from 'express';
import validate from '../../middleware/validate.js';
import { requireAuth, requireStaff, requirePermission, requireRole } from '../../middleware/auth.js';
import { uploadImages, uploadCsv } from '../../middleware/upload.js';
import { ELEVATED_ROLES } from '../../config/constants.js';

import dashboard from '../../controllers/admin/dashboard.controller.js';
import products, { schemas as productSchemas } from '../../controllers/admin/product.controller.js';
import taxonomy, { schemas as taxonomySchemas } from '../../controllers/admin/taxonomy.controller.js';
import inventory, { schemas as inventorySchemas } from '../../controllers/admin/inventory.controller.js';
import orders, { schemas as orderSchemas } from '../../controllers/admin/order.controller.js';
import customers, { schemas as customerSchemas } from '../../controllers/admin/customer.controller.js';
import discounts, { schemas as discountSchemas } from '../../controllers/admin/discount.controller.js';
import users, { schemas as userSchemas } from '../../controllers/admin/user.controller.js';
import reports from '../../controllers/admin/report.controller.js';
import activity from '../../controllers/admin/activity.controller.js';
import uploads, { schemas as uploadSchemas } from '../../controllers/admin/upload.controller.js';
import importExport, { schemas as importSchemas } from '../../controllers/admin/importExport.controller.js';

const router = Router();

// Everything below this line is staff-only; granular permissions follow per route.
router.use(requireAuth, requireStaff);

/* ------------------------------ dashboard ----------------------------- */
router.get('/dashboard', dashboard.dashboard);

/* ------------------------------- products ----------------------------- */
router.get('/products', requirePermission('products.read'), products.list);
router.post('/products', requirePermission('products.write'), validate({ body: productSchemas.create }), products.create);
router.post('/products/bulk', requirePermission('products.write'), validate({ body: productSchemas.bulk }), products.bulk);
router.get('/products/:id', requirePermission('products.read'), products.detail);
router.patch('/products/:id', requirePermission('products.write'), validate({ body: productSchemas.update }), products.update);
router.delete('/products/:id', requirePermission('products.write'), products.remove);
router.post('/products/:id/duplicate', requirePermission('products.write'), products.duplicate);
router.post('/products/:id/variants', requirePermission('products.write'), validate({ body: productSchemas.variant }), products.addVariant);
router.patch(
  '/products/:id/variants/:variantId',
  requirePermission('products.write'),
  validate({ body: productSchemas.variant.partial() }),
  products.updateVariant,
);
router.delete('/products/:id/variants/:variantId', requirePermission('products.write'), products.removeVariant);
router.patch(
  '/products/:id/images/reorder',
  requirePermission('products.write'),
  validate({ body: productSchemas.reorder }),
  products.reorderImages,
);
router.delete('/products/:id/images/:imageId', requirePermission('products.write'), products.removeImage);

/* ---------------------------- taxonomy -------------------------------- */
router.get('/categories', requirePermission('products.read'), taxonomy.listCategories);
router.post('/categories', requirePermission('products.write'), validate({ body: taxonomySchemas.category }), taxonomy.createCategory);
router.patch(
  '/categories/:id',
  requirePermission('products.write'),
  validate({ body: taxonomySchemas.categoryPatch }),
  taxonomy.updateCategory,
);
router.delete('/categories/:id', requirePermission('products.write'), taxonomy.deleteCategory);

router.get('/collections', requirePermission('products.read'), taxonomy.listCollectionsAdmin);
router.post('/collections', requirePermission('products.write'), validate({ body: taxonomySchemas.collection }), taxonomy.createCollection);
router.patch(
  '/collections/:id',
  requirePermission('products.write'),
  validate({ body: taxonomySchemas.collectionPatch }),
  taxonomy.updateCollection,
);
router.delete('/collections/:id', requirePermission('products.write'), taxonomy.deleteCollection);

/* ------------------------------ inventory ----------------------------- */
router.get('/inventory', requirePermission('products.read'), inventory.list);
router.patch('/inventory/:variantId', requirePermission('inventory.write'), validate({ body: inventorySchemas.update }), inventory.update);
router.post('/inventory/adjust', requirePermission('inventory.write'), validate({ body: inventorySchemas.adjust }), inventory.adjust);

/* --------------------------- import / export -------------------------- */
router.get('/import/template', requirePermission('import.write'), importExport.template);
router.post('/import/preview', requirePermission('import.write'), uploadCsv, importExport.preview);
router.post('/import/commit', requirePermission('import.write'), validate({ body: importSchemas.commit }), importExport.commit);
router.get('/import/jobs', requirePermission('import.write'), importExport.jobs);
router.get('/export', requirePermission('products.read'), importExport.exportCsv);

/* -------------------------------- uploads ----------------------------- */
router.post('/uploads/presign', requirePermission('media.write'), validate({ body: uploadSchemas.presign }), uploads.presign);
router.post('/uploads/direct', requirePermission('media.write'), uploadImages, uploads.direct);
router.post('/uploads/confirm', requirePermission('media.write'), validate({ body: uploadSchemas.remove }), uploads.confirm);
router.delete('/uploads', requirePermission('media.write'), validate({ body: uploadSchemas.remove }), uploads.remove);
router.get('/uploads/media', requirePermission('media.write'), uploads.library);

/* --------------------------------- orders ----------------------------- */
router.get('/orders', requirePermission('orders.read'), orders.list);
router.get('/orders/:id', requirePermission('orders.read'), orders.detail);
router.get('/orders/:id/invoice', requirePermission('orders.read'), orders.invoice);
router.patch('/orders/:id/status', requirePermission('orders.write'), validate({ body: orderSchemas.status }), orders.patchStatus);
router.patch(
  '/orders/:id/fulfillment',
  requirePermission('orders.write'),
  validate({ body: orderSchemas.fulfillment }),
  orders.patchFulfillment,
);
router.post('/orders/:id/refund', requirePermission('orders.write'), validate({ body: orderSchemas.refund }), orders.refund);
router.post('/orders/:id/note', requirePermission('orders.write'), validate({ body: orderSchemas.note }), orders.note);

/* ------------------------------- customers ---------------------------- */
router.get('/customers', requirePermission('customers.read'), customers.list);
router.post('/customers/bulk-approve', requirePermission('customers.approve'), validate({ body: customerSchemas.bulkApprove }), customers.bulkApprove);
router.get('/customers/:id', requirePermission('customers.read'), customers.detail);
router.patch('/customers/:id', requirePermission('customers.read'), validate({ body: customerSchemas.patch }), customers.patch);
router.post('/customers/:id/approve', requirePermission('customers.approve'), validate({ body: customerSchemas.approve }), customers.approve);
router.post('/customers/:id/reject', requirePermission('customers.approve'), validate({ body: customerSchemas.reject }), customers.reject);
router.post('/customers/:id/suspend', requirePermission('customers.approve'), validate({ body: customerSchemas.suspend }), customers.suspend);
router.post('/customers/:id/reinstate', requirePermission('customers.approve'), customers.reinstate);

/* ------------------------------- discounts ---------------------------- */
router.get('/discounts', requirePermission('discounts.write'), discounts.list);
router.post('/discounts', requirePermission('discounts.write'), validate({ body: discountSchemas.create }), discounts.create);
router.get('/discounts/:id', requirePermission('discounts.write'), discounts.detail);
router.patch('/discounts/:id', requirePermission('discounts.write'), validate({ body: discountSchemas.update }), discounts.update);
router.delete('/discounts/:id', requirePermission('discounts.write'), discounts.remove);

/* --------------------------- users & roles ---------------------------- */
router.get('/roles', requireRole(ELEVATED_ROLES), users.roles);
router.get('/users', requireRole(ELEVATED_ROLES), users.list);
router.post('/users', requireRole(ELEVATED_ROLES), validate({ body: userSchemas.create }), users.create);
router.patch('/users/:id', requireRole(ELEVATED_ROLES), validate({ body: userSchemas.update }), users.update);
router.delete('/users/:id', requireRole(ELEVATED_ROLES), users.remove);

/* -------------------------------- reports ----------------------------- */
router.get('/reports', requirePermission('reports.read'), reports.definitions);
router.get('/reports/:report', requirePermission('reports.read'), reports.run);

/* ------------------------------- activity ----------------------------- */
router.get('/activity', requireStaff, activity.list);

export default router;
