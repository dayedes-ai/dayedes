import { Router } from 'express';
import controller, { schemas } from '../controllers/auth.controller.js';
import validate from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, strictLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: schemas.register }), controller.register);
router.post('/login', authLimiter, validate({ body: schemas.login }), controller.login);
router.post('/refresh', controller.refresh);
router.post('/logout', controller.logout);

router.get('/me', requireAuth, controller.me);
router.patch('/me', requireAuth, validate({ body: schemas.updateMe }), controller.updateMe);

router.post('/forgot-password', strictLimiter, validate({ body: schemas.forgot }), controller.forgotPassword);
router.post('/reset-password', authLimiter, validate({ body: schemas.reset }), controller.resetPassword);
router.post('/change-password', requireAuth, authLimiter, validate({ body: schemas.change }), controller.changePassword);

router.get('/addresses', requireAuth, controller.listAddresses);
router.post('/addresses', requireAuth, validate({ body: schemas.address }), controller.createAddress);
router.patch('/addresses/:id', requireAuth, validate({ body: schemas.addressPatch }), controller.updateAddress);
router.delete('/addresses/:id', requireAuth, controller.deleteAddress);
router.post('/addresses/:id/default', requireAuth, controller.setDefaultAddress);

export default router;
