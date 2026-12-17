import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Logger,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';

import { toHttpException } from '../../../shared/infrastructure/http/domain-error.mapper.js';
import { ApplyPaymentUpdateUseCase } from '../../application/apply-payment-update.use-case.js';
import { verifyGatewayEvent } from '../gateway/gateway-event.js';

export const GATEWAY_EVENTS_SECRET = Symbol('GatewayEventsSecret');

export interface EventReceipt {
  received: true;
}

@ApiTags('webhooks')
@Controller('webhooks')
export class PaymentWebhookController {
  private readonly logger = new Logger(PaymentWebhookController.name);

  constructor(
    private readonly applyPaymentUpdate: ApplyPaymentUpdateUseCase,
    @Inject(GATEWAY_EVENTS_SECRET) private readonly eventsSecret: string,
  ) {}

  @Post('payments')
  @HttpCode(200)
  @ApiOkResponse({ description: 'Event received' })
  @ApiUnauthorizedResponse({ description: 'INVALID_EVENT_SIGNATURE' })
  receive(@Body() body: unknown): Promise<EventReceipt> | EventReceipt {
    const verification = verifyGatewayEvent(body, this.eventsSecret);
    if (!verification.valid) {
      throw new UnauthorizedException({
        code: 'INVALID_EVENT_SIGNATURE',
        message: 'The event signature is not valid',
      });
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
