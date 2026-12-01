import { describe, it } from 'mocha';
import { expect } from 'chai';
import { api, assertApiError, assertSuccess, createTestOrder } from './support.js';
import DeliveryModel from '../../src/models/delivery.model.js';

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
