import { deliveriesService } from '../services/deliveries.service.js';

export const getDeliveries = async (req, res, next) => {
  try {
    const { items, pagination } = await deliveriesService.getAll(req.query);
    res.status(200).json({ status: 'success', payload: items, pagination });
  } catch (error) {
    next(error);
  }
};

export const getDeliveryById = async (req, res, next) => {
  try {
    const delivery = await deliveriesService.getById(req.params.id);
    res.status(200).json({ status: 'success', payload: delivery });
  } catch (error) {
    next(error);
  }
};

export const getDeliveryTracking = async (req, res, next) => {
  try {
    res.status(200).json({ status: 'success', payload: await deliveriesService.tracking(req.params.code) });
  } catch (error) { next(error); }
};

export const createDelivery = async (req, res, next) => {
  try {
    res.status(201).json({ status: 'success', payload: await deliveriesService.create(req.body) });
  } catch (error) { next(error); }
};

export const updateDeliveryStatus = async (req, res, next) => {
  try {
    res.status(200).json({ status: 'success', payload: await deliveriesService.updateStatus(req.params.id, req.body) });
  } catch (error) { next(error); }
};
