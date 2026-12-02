import { Router } from 'express';
import { getOrders, getOrderById, createOrder, updateOrderStatus, updateOrder, deleteOrder, getOrderTracking, getOrderTrackingByCode } from '../controllers/orders.controller.js';

import { uploadOrderProof } from '../config/uploads.config.js';
import { ensureOrderForUpload, postOrderProof } from '../controllers/uploads.controller.js';

const router = Router();

router.get('/', getOrders);
router.post('/', createOrder);
router.get('/tracking/:code', getOrderTrackingByCode);
router.get('/:id', getOrderById);
router.patch('/:id/status', updateOrderStatus);
router.patch('/:id', updateOrder);
router.delete('/:id', deleteOrder);
router.get('/:id/tracking', getOrderTracking);
router.post('/:id/proofs', ensureOrderForUpload, uploadOrderProof, postOrderProof);

export default router;
