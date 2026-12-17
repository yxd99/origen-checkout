import { describe, expect, it } from '@jest/globals';

import { checkoutErrorMessage } from '../checkout-errors';

describe('checkoutErrorMessage', () => {
  it('explains each API error code in Spanish', () => {
    expect(checkoutErrorMessage({ status: 409, data: { code: 'INSUFFICIENT_STOCK' } })).toBe(
      'Ya no hay unidades suficientes de este producto. Ajuste la cantidad e intente de nuevo.',
    );
    expect(checkoutErrorMessage({ status: 422, data: { code: 'PAYMENT_REJECTED' } })).toBe(
      'La pasarela rechazó el pago. Revise los datos de la tarjeta o use otra.',
    );
    expect(
      checkoutErrorMessage({ status: 503, data: { code: 'PAYMENT_GATEWAY_UNAVAILABLE' } }),
    ).toBe('La pasarela de pagos no responde. Intente de nuevo en unos minutos.');
  });

  it('falls back to a generic message for validation errors, unknown codes and network failures', () => {
    const generic = 'No pudimos procesar el pago. Intente de nuevo.';
    expect(checkoutErrorMessage({ status: 400, data: { message: 'Validation failed' } })).toBe(
      'Revise los datos del formulario e intente de nuevo.',
    );
    expect(checkoutErrorMessage({ status: 500, data: { code: 'SOMETHING_NEW' } })).toBe(generic);
    expect(checkoutErrorMessage({ status: 'FETCH_ERROR', error: 'TypeError' })).toBe(
      'No pudimos conectarnos. Revise su conexión e intente de nuevo.',
    );
    expect(checkoutErrorMessage(undefined)).toBe(generic);
  });
});
