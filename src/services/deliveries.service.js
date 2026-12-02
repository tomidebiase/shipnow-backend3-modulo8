import { deliveriesRepository } from '../repositories/deliveries.repository.js';
import { assertValidObjectId } from '../utils/object-id.js';
import { DeliveryNotFoundError, InvalidInputError, DomainError, OrderNotFoundError, UserNotFoundError } from '../errors/domain-errors.js';
import { trackingCodeFor } from '../utils/tracking-code.js';
import { logger } from '../config/logger.js';
import { DELIVERY_STATUS, ORDER_STATUS, USER_ROLES } from '../constants/index.js';
import { parsePagination, paginateItems } from '../utils/pagination.js';

const transitions = Object.freeze({
  [DELIVERY_STATUS.PENDING]: [DELIVERY_STATUS.ASSIGNED],
  [DELIVERY_STATUS.ASSIGNED]: [DELIVERY_STATUS.IN_TRANSIT, DELIVERY_STATUS.FAILED],
  [DELIVERY_STATUS.IN_TRANSIT]: [DELIVERY_STATUS.DELIVERED, DELIVERY_STATUS.FAILED],
  [DELIVERY_STATUS.DELIVERED]: [],
  [DELIVERY_STATUS.FAILED]: []
});
const orderState = Object.freeze({
  [DELIVERY_STATUS.PENDING]: ORDER_STATUS.PENDING,
  [DELIVERY_STATUS.ASSIGNED]: ORDER_STATUS.CONFIRMED,
  [DELIVERY_STATUS.IN_TRANSIT]: ORDER_STATUS.IN_TRANSIT,
  [DELIVERY_STATUS.DELIVERED]: ORDER_STATUS.DELIVERED,
  [DELIVERY_STATUS.FAILED]: ORDER_STATUS.CANCELLED
});
const validateFields = (data, allowed) => {
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(key => !allowed.includes(key))) {
    throw new InvalidInputError('Datos de entrega inválidos');
  }
};

export const createDeliveriesService = (repository) => ({
  async getAll(query = {}) {
    const pagination = parsePagination(query, { allowed: ['status'] });
    const filters = {};
    if (query.status !== undefined) {
      if (typeof query.status !== 'string' || !Object.values(DELIVERY_STATUS).includes(query.status)) {
        throw new InvalidInputError('El estado de entrega es inválido');
      }
      filters.status = query.status;
    }
    return paginateItems(await repository.findAll(filters, pagination), pagination);
  },
  async create(data) {
    validateFields(data, ['order']);
    assertValidObjectId(data.order);
    const order = await repository.findOrder(data.order);
    if (!order) throw new OrderNotFoundError();
    if (order.status !== ORDER_STATUS.PENDING || await repository.findByOrder(data.order)) throw new DomainError('DELIVERY_CONFLICT');
    const delivery = await repository.create({
      order: order._id, courier: null, status: DELIVERY_STATUS.PENDING, trackingCode: trackingCodeFor(order._id)
    });
    logger.info('Entrega creada', { deliveryId: String(delivery._id), orderId: String(order._id) });
    return delivery;
  },
  async updateStatus(id, data) {
    assertValidObjectId(id);
    validateFields(data, ['status', 'courier']);
    const delivery = await repository.findById(id);
    if (!delivery) throw new DeliveryNotFoundError();
    if (!transitions[delivery.status]?.includes(data.status)) throw new DomainError('INVALID_DELIVERY_STATUS');
    const changes = { status: data.status };
    if (data.status === DELIVERY_STATUS.ASSIGNED) {
      assertValidObjectId(data.courier);
      const courier = await repository.findCourier(data.courier);
      if (!courier) throw new UserNotFoundError();
      if (courier.role !== USER_ROLES.COURIER) throw new InvalidInputError('El usuario debe tener rol repartidor');
      changes.courier = courier._id;
    } else if (Object.hasOwn(data, 'courier')) {
      throw new InvalidInputError('El repartidor solo se establece al asignar la entrega');
    }
    const updated = await repository.advance(delivery, changes, orderState[delivery.status], orderState[data.status]);
    logger.info('Estado de entrega actualizado', { deliveryId: id, status: data.status });
    return updated;
  },
  async tracking(code) {
    if (typeof code !== 'string' || !/^[A-Za-z0-9-]{1,80}$/.test(code)) throw new InvalidInputError('Código de tracking inválido');
    const delivery = await repository.findByTrackingCode(code.toUpperCase());
    if (!delivery) throw new DeliveryNotFoundError();
    return delivery;
  },
  async getById(id) {
    assertValidObjectId(id);
    const delivery = await repository.findById(id);
    if (!delivery) throw new DeliveryNotFoundError();
    return delivery;
  }
});

export const deliveriesService = createDeliveriesService(deliveriesRepository);
