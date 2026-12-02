import mongoose from 'mongoose';
import UserModel from '../models/user.model.js';
import OrderModel from '../models/order.model.js';
import DeliveryModel from '../models/delivery.model.js';

const detailProjection = 'firstName lastName email role documents createdAt updatedAt';
const listProjection = 'firstName lastName email role createdAt updatedAt';

export const usersRepository = {
  async findAll({ page, limit }) {
    return UserModel.find({})
      .select(listProjection)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1)
      .lean();
  },

  async findById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return UserModel.findById(id).select(detailProjection).lean();
  },

  async findByEmail(email) {
    return UserModel.findOne({ email }).select('_id email').lean();
  },

  async create(data) {
    const user = await UserModel.create(data);
    return user.toObject();
  },

  async updateById(id, data) {
    if (!mongoose.isValidObjectId(id)) return null;
    return UserModel.findByIdAndUpdate(id, data, { new: true, runValidators: true })
      .select(detailProjection)
      .lean();
  },

  async hasRelations(id) {
    const [order, delivery] = await Promise.all([OrderModel.exists({ user: id }), DeliveryModel.exists({ courier: id })]);
    return Boolean(order || delivery);
  },

  async deleteById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return UserModel.findOneAndDelete({ _id: id, 'documents.0': { $exists: false } }).select(detailProjection).lean();
  }
};
