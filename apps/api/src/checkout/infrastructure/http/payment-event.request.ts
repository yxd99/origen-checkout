import { ApiProperty } from '@nestjs/swagger';

import { REQUIRED_SIGNED_PROPERTIES } from '../gateway/gateway-event';

class PaymentEventSignature {
  @ApiProperty({
    type: String,
    isArray: true,
    example: REQUIRED_SIGNED_PROPERTIES,
    description: 'Paths inside `data` of the signed values, in order',
  })
  properties!: string[];

  @ApiProperty({
    pattern: '^[0-9a-fA-F]{64}$',
    example: '3f2a9c4be1d07856a9b3c2d1e0f4a5b6c7d8e9f0a1b2c3d4e5f60718293a4b5c',
    description: 'SHA-256 checksum, in hexadecimal',
  })
  checksum!: string;
}

export class PaymentEventRequest {
  @ApiProperty({
    example: 'transaction.updated',
    description: 'Kind of event. Any other kind is acknowledged and ignored',
  })
  event!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: {
      transaction: {
        id: '15113-1797532680-40771',
        status: 'APPROVED',
        amount_in_cents: 3_800_000,
      },
    },
    description: 'The payment that changed',
  })
  data!: Record<string, unknown>;

  @ApiProperty({ type: PaymentEventSignature, description: 'Proof that the gateway sent it' })
  signature!: PaymentEventSignature;

  @ApiProperty({
    type: 'integer',
    example: 1_797_532_700,
    description: 'When the event was signed, as sent by the gateway',
  })
  timestamp!: number;
}
