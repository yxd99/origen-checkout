import { ApiProperty } from '@nestjs/swagger';

import type { CheckoutConfig } from '../../application/get-checkout-config.use-case';

export class CheckoutConfigResponse {
  @ApiProperty({ description: 'Public key used by the browser to tokenize the card' })
  publicKey!: string;

  @ApiProperty({
    format: 'uri',
    description: 'Payment gateway API base URL where the browser tokenizes the card',
  })
  gatewayBaseUrl!: string;

  @ApiProperty({ example: 200_000 })
  baseFeeInCents!: number;

  @ApiProperty({ example: 1_000_000 })
  deliveryFeeInCents!: number;

  @ApiProperty()
  acceptanceToken!: string;

  @ApiProperty({ format: 'uri' })
  acceptancePermalink!: string;

  @ApiProperty()
  personalDataAuthToken!: string;

  @ApiProperty({ format: 'uri' })
  personalDataAuthPermalink!: string;

  static from(config: CheckoutConfig): CheckoutConfigResponse {
    return Object.assign(new CheckoutConfigResponse(), config);
  }
}
