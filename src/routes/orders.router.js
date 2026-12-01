import { Router } from 'express';
import { getOrders, getOrderById, createOrder, updateOrderStatus, updateOrder, deleteOrder, getOrderTracking } from '../controllers/orders.controller.js';

const router = Router();

router.get('/', getOrders);
router.post('/', createOrder);
router.get('/:id', getOrderById);
router.patch('/:id/status', updateOrderStatus);
router.patch('/:id', updateOrder);
router.delete('/:id', deleteOrder);
router.get('/:id/tracking', getOrderTracking);

export default router;
