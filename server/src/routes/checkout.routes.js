import { Router } from 'express';
import controller, { schemas } from '../controllers/checkout.controller.js';
import validate from '../middleware/validate.js';
import { requireAuth, requireApprovedCustomer } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireApprovedCustomer);

router.post('/session', validate({ body: schemas.session }), controller.session);
router.post('/complete', validate({ body: schemas.complete }), controller.complete);

export default router;
