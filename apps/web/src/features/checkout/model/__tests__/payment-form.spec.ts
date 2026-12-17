import { describe, expect, it } from '@jest/globals';

import { contact } from '../../../../../test/fixtures';
import type { PaymentFormValues } from '../payment-form';
import {
  emptyPaymentForm,
  formatCardNumber,
  formatExpiry,
  toCardDetails,
  toCheckoutRequest,
  validatePaymentForm,
} from '../payment-form';

const valid: PaymentFormValues = {
  ...contact,
  cardNumber: '4242 4242 4242 4242',
  cardHolder: 'Yesid Hernandez',
  cardExpiry: '08/30',
  cardCvc: '123',
  installments: '1',
};

const now = new Date('2026-12-17T12:00:00Z');

describe('validatePaymentForm', () => {
  it('accepts a complete form', () => {
    expect(validatePaymentForm(valid, now)).toEqual({});
  });

  it('accepts a form without the optional address details', () => {
    expect(validatePaymentForm({ ...valid, addressLine2: '', postalCode: '' }, now)).toEqual({});
  });

  it('explains every missing field in Spanish', () => {
    expect(validatePaymentForm(emptyPaymentForm, now)).toEqual({
      fullName: 'Escriba su nombre completo',
      email: 'Escriba un correo válido',
      phoneNumber: 'Escriba un celular o un teléfono fijo de 10 dígitos',
      departmentCode: 'Elija un departamento',
      municipalityCode: 'Elija una ciudad',
      addressLine1: 'La dirección es demasiado corta',
      cardNumber: 'Revise el número de la tarjeta',
      cardHolder: 'Escriba el nombre como aparece en la tarjeta',
      cardExpiry: 'Use el formato MM/AA',
      cardCvc: 'El código de seguridad tiene 3 dígitos',
    });
  });

  it('rejects malformed emails', () => {
    for (const email of [
      'yesid',
      'yesid@',
      'yesid@example',
      '@example.com',
      'yesid @example.com',
    ]) {
      expect(validatePaymentForm({ ...valid, email }, now).email).toBe('Escriba un correo válido');
    }
  });

  it('accepts Colombian mobile and landline numbers', () => {
    for (const phoneNumber of ['3001234567', '6067401234']) {
      expect(validatePaymentForm({ ...valid, phoneNumber }, now).phoneNumber).toBeUndefined();
    }
  });

  it('rejects numbers that are not Colombian mobiles or landlines', () => {
    for (const phoneNumber of [
      '6031234567',
      '7401234',
      '300123456',
      '30012345678',
      '300-123-4567',
    ]) {
      expect(validatePaymentForm({ ...valid, phoneNumber }, now).phoneNumber).toBe(
        'Escriba un celular o un teléfono fijo de 10 dígitos',
      );
    }
  });

  it('accepts a card that expires this month', () => {
    expect(validatePaymentForm({ ...valid, cardExpiry: '12/26' }, now).cardExpiry).toBeUndefined();
  });

  it('rejects impossible expiry months and a four digit security code', () => {
    const errors = validatePaymentForm({ ...valid, cardExpiry: '13/30', cardCvc: '1234' }, now);

    expect(errors.cardExpiry).toBe('Use el formato MM/AA');
    expect(errors.cardCvc).toBe('El código de seguridad tiene 3 dígitos');
  });

  it('rejects cards from other brands and expired cards', () => {
    const errors = validatePaymentForm(
      { ...valid, cardNumber: '378282246310005', cardExpiry: '11/26' },
      now,
    );

    expect(errors.cardNumber).toBe('Solo aceptamos VISA y Mastercard');
    expect(errors.cardExpiry).toBe('La tarjeta está vencida');
  });

  it('rejects a city that does not belong to the chosen department', () => {
    expect(validatePaymentForm({ ...valid, municipalityCode: '05001' }, now).municipalityCode).toBe(
      'Elija una ciudad',
    );
  });

  it('checks the optional fields when they are filled', () => {
    const errors = validatePaymentForm({ ...valid, postalCode: '63', cardHolder: 'Yesid 99' }, now);

    expect(errors.postalCode).toBe('El código postal debe tener 6 dígitos');
    expect(errors.cardHolder).toBe('Use solo letras');
  });

  it('limits the installments', () => {
    expect(validatePaymentForm({ ...valid, installments: '40' }, now).installments).toBe(
      'Elija entre 1 y 36 cuotas',
    );
  });
});

describe('formatting while typing', () => {
  it('groups the card number in blocks of four', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('4242-42a')).toBe('4242 42');
  });

  it('adds the slash to the expiry date', () => {
    expect(formatExpiry('0830')).toBe('08/30');
    expect(formatExpiry('08')).toBe('08');
    expect(formatExpiry('08/3')).toBe('08/3');
  });

  it('only lets the month start with 0 or 1', () => {
    expect(formatExpiry('4')).toBe('04');
    expect(formatExpiry('429')).toBe('04/29');
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('13')).toBe('1');
    expect(formatExpiry('00')).toBe('0');
    expect(formatExpiry('12')).toBe('12');
    expect(formatExpiry('10/30')).toBe('10/30');
  });
});

describe('mapping the form', () => {
  it('builds the transaction request without card data', () => {
    const request = toCheckoutRequest(valid, {
      variantId: 'v-1',
      quantity: 2,
      cardToken: 'tok_test_1',
      acceptanceToken: 'acc',
      personalDataAuthToken: 'pda',
    });

    expect(request).toEqual({
      variantId: 'v-1',
      quantity: 2,
      customer: {
        fullName: 'Yesid Hernandez',
        email: 'yesid@example.com',
        phoneNumber: '3001234567',
      },
      delivery: {
        addressLine1: 'Calle 21 # 14-30',
        addressLine2: 'Apto 402',
        municipalityCode: '63001',
        postalCode: '630004',
        phoneNumber: '3001234567',
      },
      payment: {
        cardToken: 'tok_test_1',
        installments: 1,
        acceptanceToken: 'acc',
        personalDataAuthToken: 'pda',
      },
    });
    expect(JSON.stringify(request)).not.toContain('4242');
  });

  it('leaves out empty optional address details', () => {
    const request = toCheckoutRequest(
      { ...valid, addressLine2: '', postalCode: '' },
      {
        variantId: 'v-1',
        quantity: 1,
        cardToken: 't',
        acceptanceToken: 'a',
        personalDataAuthToken: 'p',
      },
    );

    expect(request.delivery).not.toHaveProperty('addressLine2');
    expect(request.delivery).not.toHaveProperty('postalCode');
  });

  it('extracts the card details for tokenization', () => {
    expect(toCardDetails(valid)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      expMonth: '08',
      expYear: '30',
      holderName: 'Yesid Hernandez',
    });
  });
});
