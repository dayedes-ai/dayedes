import { Router } from 'express';
import authRoutes from './auth.routes.js';
import { productRouter, categoryRouter, collectionRouter } from './catalog.routes.js';
import cartRoutes from './cart.routes.js';
import checkoutRoutes from './checkout.routes.js';
import orderRoutes from './order.routes.js';
import paymentRoutes from './payment.routes.js';
import contentRoutes from './content.routes.js';
import uploadRoutes from './upload.routes.js';
import adminRoutes from './admin/index.js';
import health from '../controllers/health.controller.js';

const router = Router();

router.get('/health', health.health);
router.use('/auth', authRoutes);
router.use('/products', productRouter);
router.use('/categories', categoryRouter);
router.use('/collections', collectionRouter);
router.use('/cart', cartRoutes);
router.use('/checkout', checkoutRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/content', contentRoutes);
router.use('/uploads', uploadRoutes);
router.use('/admin', adminRoutes);

export default router;
