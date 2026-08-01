import { Router } from 'express';
import controller, { schemas } from '../controllers/order.controller.js';
import validate from '../middleware/validate.js';
import { requireAuth, requireApprovedCustomer } from '../middleware/auth.js';

const router = Router();

// Tracking is deliberately looser: order number + the email it was placed with.
router.get('/track/:orderNumber', validate({ query: schemas.track }), controller.track);

router.use(requireAuth, requireApprovedCustomer);
router.get('/', controller.listMine);
router.get('/:id', controller.getMine);
router.post('/:id/cancel', validate({ body: schemas.cancel }), controller.cancelMine);

export default router;
