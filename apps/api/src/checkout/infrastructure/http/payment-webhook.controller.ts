import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

import { persistenceError } from '../../../shared/domain/domain-error';
import { ApiErrors, RATE_LIMITED } from '../../../shared/infrastructure/http/api-errors.decorator';
import { toHttpException } from '../../../shared/infrastructure/http/domain-error.mapper';
import { ApplyPaymentUpdateUseCase } from '../../application/apply-payment-update.use-case';
import { paymentGatewayUnavailable } from '../../domain/payment-gateway';
import { verifyGatewayEvent } from '../gateway/gateway-event';
import { PaymentEventRequest } from './payment-event.request';

export const GATEWAY_EVENTS_SECRET = Symbol('GatewayEventsSecret');

export class EventReceipt {
  @ApiProperty({ type: Boolean, example: true, description: 'Always true' })
  received!: true;
}

const INVALID_SIGNATURE = {
  code: 'INVALID_EVENT_SIGNATURE',
  message: 'The event signature is not valid',
};

@ApiTags('Webhooks')
@Controller('webhooks')
export class PaymentWebhookController {
  private readonly logger = new Logger(PaymentWebhookController.name);

  constructor(
    private readonly applyPaymentUpdate: ApplyPaymentUpdateUseCase,
    @Inject(GATEWAY_EVENTS_SECRET) private readonly eventsSecret: string,
  ) {}

  @Post('payments')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'receivePaymentEvent',
    summary: 'Receive a payment event',
    description: [
      'Called by the payment gateway when a payment changes.',
      'The checksum is the SHA-256 of the signed values, the timestamp and the events secret, joined in that order.',
      'The event only says which payment changed: its status is always read back from the gateway.',
      'Events for unknown payments, or with another amount, are acknowledged and ignored.',
    ].join(' '),
  })
  @ApiBody({ type: PaymentEventRequest })
  @ApiOkResponse({ type: EventReceipt, description: 'The event was received' })
  @ApiErrors(
    '/api/webhooks/payments',
    {
      status: HttpStatus.UNAUTHORIZED,
      description: 'The event is malformed or its signature does not match',
      examples: [INVALID_SIGNATURE],
    },
    RATE_LIMITED,
    {
      status: HttpStatus.SERVICE_UNAVAILABLE,
      description: 'The update could not be completed. The gateway should send the event again',
      examples: [persistenceError(), paymentGatewayUnavailable()],
    },
  )
  receive(@Body() body: unknown): Promise<EventReceipt> | EventReceipt {
    const verification = verifyGatewayEvent(body, this.eventsSecret);
    if (!verification.valid) {
      throw new UnauthorizedException(INVALID_SIGNATURE);
    }

    const { gatewayTransactionId } = verification;
    if (!gatewayTransactionId) return { received: true };

    return this.applyPaymentUpdate.execute(gatewayTransactionId).match({
      ok: (transaction): EventReceipt => {
        if (!transaction)
          this.logger.warn(`No transaction found for gateway payment ${gatewayTransactionId}`);
        return { received: true };
      },
      err: (error): EventReceipt => {
        if (error.code !== 'PAYMENT_AMOUNT_MISMATCH') throw toHttpException(error);
        this.logger.warn(error.message);
        return { received: true };
      },
    });
  }
}
