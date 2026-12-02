import { Router } from 'express';
import { uploadDeliveryProof } from '../config/uploads.config.js';
import { ensureDeliveryForUpload, postDeliveryProof } from '../controllers/uploads.controller.js';
import { getDeliveryById, getDeliveries, getDeliveryTracking, createDelivery, updateDeliveryStatus } from '../controllers/deliveries.controller.js';

const router = Router();

router.get('/', getDeliveries);
router.post('/', createDelivery);
router.get('/tracking/:code', getDeliveryTracking);
router.get('/:id', getDeliveryById);
router.patch('/:id/status', updateDeliveryStatus);
router.post('/:id/proofs', ensureDeliveryForUpload, uploadDeliveryProof, postDeliveryProof);

export default router;
