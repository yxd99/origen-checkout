const MESSAGES: Record<string, string> = {
  INSUFFICIENT_STOCK:
    'Ya no hay unidades suficientes de este producto. Ajuste la cantidad e intente de nuevo.',
  PRODUCT_VARIANT_NOT_FOUND: 'Este producto ya no está disponible.',
  MUNICIPALITY_NOT_FOUND: 'No despachamos a la ciudad elegida. Elija otra.',
  PAYMENT_REJECTED: 'La pasarela rechazó el pago. Revise los datos de la tarjeta o use otra.',
  PAYMENT_GATEWAY_UNAVAILABLE:
    'La pasarela de pagos no responde. Intente de nuevo en unos minutos.',
  PERSISTENCE_ERROR: 'Tuvimos un problema guardando su pedido. Intente de nuevo en unos minutos.',
  IDEMPOTENCY_CONFLICT: 'Este pago ya se está procesando. Espere un momento.',
};

const GENERIC = 'No pudimos procesar el pago. Intente de nuevo.';

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null && key in value
    ? (value as Record<string, unknown>)[key]
    : undefined;

export function checkoutErrorMessage(error: unknown): string {
  const status = field(error, 'status');
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') {
    return 'No pudimos conectarnos. Revise su conexión e intente de nuevo.';
  }
  if (status === 400) return 'Revise los datos del formulario e intente de nuevo.';
  const code = field(field(error, 'data'), 'code');
  return (typeof code === 'string' && MESSAGES[code]) || GENERIC;
}
