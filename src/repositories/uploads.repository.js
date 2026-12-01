import UserModel from '../models/user.model.js';
import DeliveryModel from '../models/delivery.model.js';

import OrderModel from '../models/order.model.js';

export const uploadsRepository = {
  getOrder(id) {
    return OrderModel.findById(id).select('_id').lean();
  },
  appendOrderProof(id, metadata) {
    return OrderModel.findByIdAndUpdate(id, { $push: { proofs: metadata } }, { new: true, runValidators: true }).lean();
  },
  getUser(id) {
    return UserModel.findById(id).select('_id').lean();
  },
  getDelivery(id) {
    return DeliveryModel.findById(id).select('_id').lean();
  },
  appendUserDocument(id, metadata) {
    return UserModel.findByIdAndUpdate(
      id,
      { $push: { documents: metadata } },
      { new: true, runValidators: true }
    ).lean();
  },
  appendDeliveryProof(id, metadata) {
    return DeliveryModel.findByIdAndUpdate(
      id,
      { $push: { proofs: metadata } },
      { new: true, runValidators: true }
    ).lean();
  }
};
