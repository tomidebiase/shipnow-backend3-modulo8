import { InvalidInputError } from '../errors/domain-errors.js';

export const trackingCodeFor = id => 'SN-' + String(id).toUpperCase();

export const orderIdFromTrackingCode = code => {
  if (typeof code !== 'string' || !/^SN-[a-f0-9]{24}$/i.test(code)) {
    throw new InvalidInputError('Código de seguimiento inválido');
  }
  return code.slice(3).toLowerCase();
};
