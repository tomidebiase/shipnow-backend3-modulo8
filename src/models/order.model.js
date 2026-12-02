import mongoose from 'mongoose';
import { ORDER_STATUS, ORDER_PRIORITY } from '../constants/index.js';

import { trackingCodeFor } from '../utils/tracking-code.js';
import { fileMetadataSchema } from './file-metadata.schema.js';

const orderSchema = new mongoose.Schema(
  {
    trackingCode: { type: String, default() { return trackingCodeFor(this._id); }, immutable: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    description: { type: String, required: true, trim: true },
    deliveryAddress: { type: String, required: true, trim: true },
    totalAmount: { type: Number, required: true, min: 0 },
    proofs: { type: [fileMetadataSchema], default: [] },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING,
      required: true
    },
    priority: {
      type: String,
      enum: Object.values(ORDER_PRIORITY),
      default: ORDER_PRIORITY.NORMAL,
      required: true
    }
  },
  { timestamps: true, versionKey: false }
);

orderSchema.index({ createdAt: -1, _id: -1 });
orderSchema.index({ status: 1, createdAt: -1, _id: -1 });

export default mongoose.model('Order', orderSchema);

