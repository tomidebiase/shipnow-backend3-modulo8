import { describe, it } from 'mocha';
import { expect } from 'chai';
import { api, assertApiError, assertSuccess, createTestOrder } from './support.js';
import DeliveryModel from '../../src/models/delivery.model.js';
import UserModel from '../../src/models/user.model.js';

describe('Entrega final: envíos y tracking', () => {
  it('crea, actualiza, consulta tracking y elimina un envío', async () => {
    const order = await createTestOrder();
    const url = '/api/orders/' + order._id;
    const updated = await api().patch(url).send({ description: 'Documentación actualizada', priority: 'high' });
    assertSuccess(updated);
    expect(updated.body.payload).to.include({ description: 'Documentación actualizada', priority: 'high' });
    const tracking = await api().get(url + '/tracking');
    assertSuccess(tracking);
    expect(tracking.body.payload).to.include({ orderId: order._id, status: 'pending', delivery: null });
    assertSuccess(await api().patch(url + '/status').send({ status: 'confirmed' }));
    expect((await api().get(url + '/tracking')).body.payload.status).to.equal('confirmed');
    assertApiError(await api().delete(url), 409, 'ORDER_CONFLICT');
    assertSuccess(await api().patch(url + '/status').send({ status: 'cancelled' }));
    expect((await api().delete(url)).status).to.equal(204);
    assertApiError(await api().get(url), 404, 'ORDER_NOT_FOUND');
  });

  it('rechaza campos no permitidos, datos inválidos y cambios fuera del estado pendiente', async () => {
    const order = await createTestOrder();
    const url = '/api/orders/' + order._id;
    assertApiError(await api().patch(url).send({ status: 'delivered' }), 400, 'INVALID_INPUT');
    assertApiError(await api().patch(url).send({ totalAmount: -1 }), 400, 'INVALID_INPUT');
    assertApiError(await api().patch(url).send({}), 400, 'INVALID_INPUT');
    assertSuccess(await api().patch(url + '/status').send({ status: 'confirmed' }));
    assertApiError(await api().patch(url).send({ description: 'Otro envío' }), 409, 'ORDER_CONFLICT');
  });

  it('consulta una entrega por su código sin devolver datos privados', async () => {
    const order = await createTestOrder();
    await DeliveryModel.create({ order: order._id, trackingCode: 'SN-FINAL-1', status: 'pending', courier: null });
    const response = await api().get('/api/deliveries/tracking/SN-FINAL-1');
    assertSuccess(response);
    expect(response.body.payload).to.include({ order: order._id, trackingCode: 'SN-FINAL-1', status: 'pending' });
    expect(response.body.payload).not.to.have.property('proofs');
    const tracking = await api().get('/api/orders/' + order._id + '/tracking');
    expect(tracking.body.payload.delivery.trackingCode).to.equal('SN-FINAL-1');
    assertApiError(await api().get('/api/deliveries/tracking/UNKNOWN'), 404, 'DELIVERY_NOT_FOUND');
    assertApiError(await api().delete('/api/orders/' + order._id), 409, 'ORDER_CONFLICT');
  });

  it('persiste metadatos del comprobante de envío y protege su eliminación', async () => {
    const order = await createTestOrder();
    const url = '/api/orders/' + order._id;
    assertApiError(await api().post(url + '/proofs'), 400, 'FILE_REQUIRED');
    const response = await api().post(url + '/proofs').attach('file', Buffer.from('%PDF-1.4\n%%EOF'), { filename: 'prueba.pdf', contentType: 'application/pdf' });
    assertSuccess(response, 201);
    const loaded = await api().get(url);
    expect(loaded.body.payload.proofs).to.have.lengthOf(1);
    expect(loaded.body.payload.proofs[0]).to.include({ originalName: 'prueba.pdf', documentType: 'order_proof' });
    assertApiError(await api().delete(url), 409, 'ORDER_CONFLICT');
  });
});

describe('Seguimiento automático e integridad logística', () => {
  it('cada nuevo envío tiene un código único y consultable antes de crear una entrega', async () => {
    const first = await createTestOrder();
    const second = await createTestOrder();
    expect(first.trackingCode).to.match(/^SN-[A-F0-9]{24}$/);
    expect(second.trackingCode).not.to.equal(first.trackingCode);
    const result = await api().get('/api/orders/tracking/' + first.trackingCode.toLowerCase());
    assertSuccess(result);
    expect(result.body.payload).to.include({ orderId: first._id, trackingCode: first.trackingCode, status: 'pending', delivery: null });
    assertApiError(await api().get('/api/orders/tracking/INVALID'), 400, 'INVALID_INPUT');
    assertApiError(await api().get('/api/orders/tracking/SN-507f1f77bcf86cd799439011'), 404, 'ORDER_NOT_FOUND');
  });

  it('crea, asigna y completa una entrega sincronizando su pedido', async () => {
    const order = await createTestOrder();
    const courier = await UserModel.create({ firstName: 'Mario', lastName: 'Prueba', email: 'courier@example.test', role: 'repartidor' });
    const creation = await api().post('/api/deliveries').send({ order: order._id });
    assertSuccess(creation, 201);
    const delivery = creation.body.payload;
    expect(delivery).to.include({ order: order._id, status: 'pending', courier: null, trackingCode: order.trackingCode });
    assertApiError(await api().post('/api/deliveries').send({ order: order._id }), 409, 'DELIVERY_CONFLICT');
    const url = '/api/deliveries/' + delivery._id + '/status';
    assertApiError(await api().patch(url).send({ status: 'delivered' }), 400, 'INVALID_DELIVERY_STATUS');
    assertApiError(await api().patch(url).send({ status: 'assigned', courier: order.user }), 400, 'INVALID_INPUT');
    assertApiError(await api().patch(url).send({ status: 'assigned', courier: '507f1f77bcf86cd799439011' }), 404, 'USER_NOT_FOUND');
    for (const [body, orderStatus] of [
      [{ status: 'assigned', courier: String(courier._id) }, 'confirmed'],
      [{ status: 'in_transit' }, 'in_transit'],
      [{ status: 'delivered' }, 'delivered']
    ]) {
      const response = await api().patch(url).send(body);
      assertSuccess(response);
      expect(response.body.payload.status).to.equal(body.status);
      const tracking = await api().get('/api/orders/tracking/' + order.trackingCode);
      assertSuccess(tracking);
      expect(tracking.body.payload.status).to.equal(orderStatus);
      expect(tracking.body.payload.delivery.status).to.equal(body.status);
    }
    assertApiError(await api().patch(url).send({ status: 'failed' }), 400, 'INVALID_DELIVERY_STATUS');
    assertApiError(await api().delete('/api/users/' + courier._id), 409, 'USER_CONFLICT');
  });

  it('protege usuarios relacionados y rechaza entregas para pedidos inexistentes', async () => {
    const order = await createTestOrder();
    assertApiError(await api().delete('/api/users/' + order.user), 409, 'USER_CONFLICT');
    assertApiError(await api().post('/api/deliveries').send({ order: '507f1f77bcf86cd799439011' }), 404, 'ORDER_NOT_FOUND');
    assertApiError(await api().post('/api/deliveries').send({ order: order._id, status: 'delivered' }), 400, 'INVALID_INPUT');
  });

  it('protege los documentos asociados al usuario', async () => {
    const order = await createTestOrder();
    const user = await UserModel.create({ firstName: 'Ana', lastName: 'Prueba', email: 'document@example.test', role: 'user' });
    const response = await api().post('/api/users/' + user._id + '/documents').field('documentType', 'identity')
      .attach('file', Buffer.from('%PDF-1.4\n%%EOF'), { filename: 'identidad.pdf', contentType: 'application/pdf' });
    assertSuccess(response, 201);
    assertApiError(await api().delete('/api/users/' + user._id), 409, 'USER_CONFLICT');
    assertApiError(await api().delete('/api/users/' + order.user), 409, 'USER_CONFLICT');
  });
});
