import { Router } from 'express';
import controller from '../controllers/catalog.controller.js';
import { requireAuth, requireApprovedCustomer } from '../middleware/auth.js';

/** Every catalogue route sits behind the approval gate. Staff bypass it. */
const gate = [requireAuth, requireApprovedCustomer];

export const productRouter = Router();
productRouter.get('/', gate, controller.list);
productRouter.get('/search/suggest', gate, controller.searchSuggest);
productRouter.get('/:idOrSlug', gate, controller.detail);
productRouter.get('/:idOrSlug/related', gate, controller.related);

export const categoryRouter = Router();
categoryRouter.get('/', gate, controller.categoryTree);

export const collectionRouter = Router();
collectionRouter.get('/', gate, controller.listCollections);
collectionRouter.get('/:slug', gate, controller.collectionDetail);

export default { productRouter, categoryRouter, collectionRouter };
