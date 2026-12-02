import { ordersService } from '../services/orders.service.js';

export const getOrders = async (req, res, next) => {
  try {
    const { items, pagination } = await ordersService.getAll(req.query);
    res.status(200).json({ status: 'success', payload: items, pagination });
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const order = await ordersService.getById(req.params.id);
    res.status(200).json({ status: 'success', payload: order });
  } catch (error) {
    next(error);
  }
};

export const createOrder = async (req, res, next) => {
  try {
    const order = await ordersService.create(req.body);
    res.status(201).json({ status: 'success', payload: order });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const order = await ordersService.updateStatus(req.params.id, req.body);
    res.status(200).json({ status: 'success', payload: order });
  } catch (error) {
    next(error);
  }
};

export const updateOrder = async (req, res, next) => {
  try {
    res.status(200).json({ status: 'success', payload: await ordersService.updateDetails(req.params.id, req.body) });
  } catch (error) { next(error); }
};

export const deleteOrder = async (req, res, next) => {
  try {
    await ordersService.remove(req.params.id);
    res.sendStatus(204);
  } catch (error) { next(error); }
};

export const getOrderTracking = async (req, res, next) => {
  try {
    res.status(200).json({ status: 'success', payload: await ordersService.tracking(req.params.id) });
  } catch (error) { next(error); }
};

export const getOrderTrackingByCode = async (req, res, next) => {
  try {
    res.status(200).json({ status: 'success', payload: await ordersService.trackingByCode(req.params.code) });
  } catch (error) { next(error); }
};
