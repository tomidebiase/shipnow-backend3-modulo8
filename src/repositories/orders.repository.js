import OrderModel from '../models/order.model.js';
import DeliveryModel from '../models/delivery.model.js';
import { ORDER_STATUS } from '../constants/index.js';

export const ordersRepository = {
  findAll(filters = {}, { page, limit }) {
    return OrderModel.find(filters)
      .select('-proofs')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1)
      .lean();
  },
  findById(id) {
    return OrderModel.findById(id).lean();
  },
  create(data) {
    return OrderModel.create(data);
  },
  updateStatus(id, status) {
    return OrderModel.findByIdAndUpdate(id, { status }, { new: true, runValidators: true }).lean();
  },
  updateDetails(id, data) {
    return OrderModel.findOneAndUpdate({ _id: id, status: ORDER_STATUS.PENDING }, { $set: data }, { new: true, runValidators: true }).lean();
  },
  removeUnlinked(id) {
    return OrderModel.findOneAndDelete({ _id: id, status: { $in: [ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED] }, 'proofs.0': { $exists: false } }).lean();
  },
  findDelivery(id) {
    return DeliveryModel.findOne({ order: id }).select('trackingCode status updatedAt').lean();
  },
  hasDelivery(id) {
    return DeliveryModel.exists({ order: id });
  }
};
