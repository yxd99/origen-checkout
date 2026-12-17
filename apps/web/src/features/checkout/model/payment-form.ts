import type { CreateTransactionRequest } from '@repo/shared';
import {
  MAX_INSTALLMENTS,
  cardFormSchema,
  cardNumberSchema,
  customerSchema,
  deliverySchema,
  findMunicipality,
  isCardExpired,
  parseExpiry,
  sanitizeCardNumber,
} from '@repo/shared';
import type { z } from 'zod';

import type { ContactDetails } from './checkout.slice';

export interface PaymentFormValues extends ContactDetails {
  cardNumber: string;
  cardHolder: string;
  cardExpiry: string;
  cardCvc: string;
  installments: string;
}

export type PaymentField = keyof PaymentFormValues;
export type PaymentFormErrors = Partial<Record<PaymentField, string>>;

export interface CardDetails {
  number: string;
  cvc: string;
  expMonth: string;
  expYear: string;
  holderName: string;
}

export interface PaymentReferences {
  variantId: string;
  quantity: number;
  cardToken: string;
  acceptanceToken: string;
  personalDataAuthToken: string;
}

export const emptyPaymentForm: PaymentFormValues = {
  fullName: '',
  email: '',
  phoneNumber: '',
  departmentCode: '',
  municipalityCode: '',
  addressLine1: '',
  addressLine2: '',
  postalCode: '',
  cardNumber: '',
  cardHolder: '',
  cardExpiry: '',
  cardCvc: '',
  installments: '1',
};

const MESSAGES: Record<string, string> = {
  'Enter your full name': 'Escriba su nombre completo',
  'Name is too long': 'El nombre es demasiado largo',
  'Enter a valid email': 'Escriba un correo válido',
  'Enter a 10 digit mobile or landline number':
    'Escriba un celular o un teléfono fijo de 10 dígitos',
  'Address is too short': 'La dirección es demasiado corta',
  'Address is too long': 'La dirección es demasiado larga',
  'Select a valid city': 'Elija una ciudad',
  'Postal code must be 6 digits': 'El código postal debe tener 6 dígitos',
  'Card number is invalid': 'Revise el número de la tarjeta',
  'Only VISA and Mastercard are accepted': 'Solo aceptamos VISA y Mastercard',
  'Enter the name as it appears on the card': 'Escriba el nombre como aparece en la tarjeta',
  'Use letters only': 'Use solo letras',
  'CVC must be 3 digits': 'El código de seguridad tiene 3 dígitos',
};

const translate = (message: string): string => MESSAGES[message] ?? 'Revise este campo';

const optional = (value: string): string | undefined => (value.trim() === '' ? undefined : value);

function collect<T>(
  errors: PaymentFormErrors,
  schema: z.ZodType<T>,
  value: unknown,
  fields: Partial<Record<string, PaymentField>>,
): void {
  const result = schema.safeParse(value);
  if (result.success) return;
  for (const issue of result.error.issues) {
    const field = fields[String(issue.path[0])];
    if (field && !errors[field]) errors[field] = translate(issue.message);
  }
}

export function validatePaymentForm(
  values: PaymentFormValues,
  now: Date = new Date(),
): PaymentFormErrors {
  const errors: PaymentFormErrors = {};

  collect(errors, customerSchema, values, {
    fullName: 'fullName',
    email: 'email',
    phoneNumber: 'phoneNumber',
  });

  if (values.departmentCode === '') errors.departmentCode = 'Elija un departamento';
  collect(
    errors,
    deliverySchema,
    {
      ...values,
      addressLine2: optional(values.addressLine2),
      postalCode: optional(values.postalCode),
    },
    {
      addressLine1: 'addressLine1',
      addressLine2: 'addressLine2',
      municipalityCode: 'municipalityCode',
      postalCode: 'postalCode',
    },
  );
  if (
    !errors.municipalityCode &&
    findMunicipality(values.municipalityCode)?.departmentCode !== values.departmentCode
  ) {
    errors.municipalityCode = 'Elija una ciudad';
  }

  collect(errors, cardNumberSchema, values.cardNumber, { undefined: 'cardNumber' });
  collect(errors, cardFormSchema.shape.holderName, values.cardHolder, { undefined: 'cardHolder' });
  collect(errors, cardFormSchema.shape.cvc, values.cardCvc, { undefined: 'cardCvc' });

  const expiry = parseExpiry(values.cardExpiry);
  if (!expiry) errors.cardExpiry = 'Use el formato MM/AA';
  else if (isCardExpired(expiry, now)) errors.cardExpiry = 'La tarjeta está vencida';

  const installments = Number(values.installments);
  if (!Number.isInteger(installments) || installments < 1 || installments > MAX_INSTALLMENTS) {
    errors.installments = `Elija entre 1 y ${MAX_INSTALLMENTS} cuotas`;
  }

  return errors;
}

export const formatCardNumber = (value: string): string =>
  value
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

const isMonthDigit = (month: string, digit: string): boolean =>
  month === '0' ? digit !== '0' : digit <= '2';

export const formatExpiry = (value: string): string => {
  let month = '';
  let year = '';
  for (const digit of value.replace(/\D/g, '')) {
    if (month.length === 0) month = digit > '1' ? `0${digit}` : digit;
    else if (month.length === 1) {
      if (isMonthDigit(month, digit)) month += digit;
    } else if (year.length < 2) year += digit;
  }
  return year ? `${month}/${year}` : month;
};

export function toCardDetails(values: PaymentFormValues): CardDetails {
  const [expMonth = '', expYear = ''] = values.cardExpiry.split('/');
  return {
    number: sanitizeCardNumber(values.cardNumber),
    cvc: values.cardCvc,
    expMonth,
    expYear,
    holderName: values.cardHolder.trim(),
  };
}

export function toContactDetails(values: PaymentFormValues): ContactDetails {
  const {
    fullName,
    email,
    phoneNumber,
    departmentCode,
    municipalityCode,
    addressLine1,
    addressLine2,
    postalCode,
  } = values;
  return {
    fullName,
    email,
    phoneNumber,
    departmentCode,
    municipalityCode,
    addressLine1,
    addressLine2,
    postalCode,
  };
}

export function toCheckoutRequest(
  values: PaymentFormValues,
  references: PaymentReferences,
): CreateTransactionRequest {
  const addressLine2 = optional(values.addressLine2.trim());
  const postalCode = optional(values.postalCode.trim());
  return {
    variantId: references.variantId,
    quantity: references.quantity,
    customer: {
      fullName: values.fullName.trim(),
      email: values.email.trim().toLowerCase(),
      phoneNumber: values.phoneNumber.trim(),
    },
    delivery: {
      addressLine1: values.addressLine1.trim(),
      ...(addressLine2 && { addressLine2 }),
      municipalityCode: values.municipalityCode,
      ...(postalCode && { postalCode }),
      phoneNumber: values.phoneNumber.trim(),
    },
    payment: {
      cardToken: references.cardToken,
      installments: Number(values.installments),
      acceptanceToken: references.acceptanceToken,
      personalDataAuthToken: references.personalDataAuthToken,
    },
  };
}
