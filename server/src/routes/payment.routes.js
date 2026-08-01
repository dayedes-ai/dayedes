import { Router } from 'express';
import controller, { schemas } from '../controllers/payment.controller.js';
import validate from '../middleware/validate.js';
import { requireAuth, requireApprovedCustomer } from '../middleware/auth.js';

const router = Router();

router.get('/methods', controller.methods);
// The webhook route is mounted separately in app.js so it can keep its raw body.
router.post('/razorpay/order', requireAuth, requireApprovedCustomer, validate({ body: schemas.order }), controller.createOrder);
router.post('/razorpay/verify', requireAuth, requireApprovedCustomer, validate({ body: schemas.verify }), controller.verify);

export default router;
