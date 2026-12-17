import { ApiProperty } from '@nestjs/swagger';

import type { CheckoutConfig } from '../../application/get-checkout-config.use-case';

export class CheckoutConfigResponse {
  @ApiProperty({
    example: 'pub_test_xxxxxxxxxxxxxxxx',
    description: 'Public key used by the browser to tokenize the card',
  })
  publicKey!: string;

  @ApiProperty({
    format: 'uri',
    example: 'https://sandbox.gateway.example/v1',
    description: 'Payment gateway API base URL where the browser tokenizes the card',
  })
  gatewayBaseUrl!: string;

  @ApiProperty({
    type: 'integer',
    example: 200_000,
    description: 'Fee added to every order, in cents',
  })
  baseFeeInCents!: number;

  @ApiProperty({ type: 'integer', example: 1_000_000, description: 'Delivery fee, in cents' })
  deliveryFeeInCents!: number;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiJ9.acceptance',
    description: 'Proves the customer accepted the terms. Works for a single payment',
  })
  acceptanceToken!: string;

  @ApiProperty({
    format: 'uri',
    example: 'https://gateway.example/terms.pdf',
    description: 'Terms the customer must be able to read',
  })
  acceptancePermalink!: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiJ9.personal-data',
    description:
      'Proves the customer authorized the use of their personal data. Works for a single payment',
  })
  personalDataAuthToken!: string;

  @ApiProperty({
    format: 'uri',
    example: 'https://gateway.example/personal-data.pdf',
    description: 'Personal data policy the customer must be able to read',
  })
  personalDataAuthPermalink!: string;

  static from(config: CheckoutConfig): CheckoutConfigResponse {
    return Object.assign(new CheckoutConfigResponse(), config);
  }
}
