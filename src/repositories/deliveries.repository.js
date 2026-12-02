import DeliveryModel from '../models/delivery.model.js';
import OrderModel from '../models/order.model.js';
import UserModel from '../models/user.model.js';
import { ORDER_STATUS } from '../constants/index.js';
import { DomainError } from '../errors/domain-errors.js';
import { logger } from '../config/logger.js';

export const deliveriesRepository = {
  findAll(filters = {}, { page, limit }) {
    return DeliveryModel.find(filters)
      .select('_id order courier trackingCode status createdAt updatedAt')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1)
      .lean();
  },
  findByTrackingCode(trackingCode) {
    return DeliveryModel.findOne({ trackingCode }).select('order status trackingCode updatedAt').lean();
  },
  findOrder(id) {
    return OrderModel.findById(id).lean();
  },
  findCourier(id) {
    return UserModel.findById(id).select('_id role').lean();
  },
  findByOrder(id) {
    return DeliveryModel.findOne({ order: id }).lean();
  },
  async create(data) {
    const delivery = await DeliveryModel.create(data);
    if (!await OrderModel.exists({ _id: data.order, status: ORDER_STATUS.PENDING })) {
      await DeliveryModel.deleteOne({ _id: delivery._id });
      throw new DomainError('DELIVERY_CONFLICT');
    }
    return delivery;
  },
  async advance(delivery, changes, oldOrderStatus, newOrderStatus) {
    const updated = await DeliveryModel.findOneAndUpdate(
      { _id: delivery._id, status: delivery.status },
      { $set: changes }, { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new DomainError('DELIVERY_CONFLICT');
    try {
      const order = await OrderModel.findOneAndUpdate(
        { _id: delivery.order, status: oldOrderStatus },
        { $set: { status: newOrderStatus } }, { new: true, runValidators: true }
      );
      if (!order) throw new DomainError('DELIVERY_CONFLICT');
      return updated;
    } catch (error) {
      try {
        await DeliveryModel.updateOne(
          { _id: delivery._id, status: changes.status },
          { $set: { status: delivery.status, courier: delivery.courier } }
        );
      } catch (rollbackError) {
        logger.error('No se pudo revertir la actualización de entrega', { deliveryId: String(delivery._id), code: rollbackError.code });
      }
      throw error;
    }
  },
  findById(id) {
    return DeliveryModel.findById(id).lean();
  }
};
