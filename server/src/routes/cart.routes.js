import { Router } from 'express';
import controller, { schemas } from '../controllers/cart.controller.js';
import validate from '../middleware/validate.js';
import { requireAuth, requireApprovedCustomer } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireApprovedCustomer);

router.get('/', controller.getCart);
router.post('/items', validate({ body: schemas.addItem }), controller.postItem);
router.patch('/items/:itemId', validate({ body: schemas.updateItem }), controller.patchItem);
router.delete('/items/:itemId', controller.deleteItem);
router.delete('/', controller.clear);

router.post('/discount', validate({ body: schemas.discount }), controller.applyDiscount);
router.delete('/discount', controller.removeDiscount);

router.post('/shipping-address', validate({ body: schemas.address }), controller.putShippingAddress);
router.get('/shipping-options', controller.getShippingOptions);
router.post('/shipping-method', validate({ body: schemas.shippingMethod }), controller.putShippingMethod);

export default router;
