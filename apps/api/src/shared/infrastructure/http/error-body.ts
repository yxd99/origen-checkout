import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ValidationDetail {
  @ApiProperty({ example: 'customer.email', description: 'Path of the field with the problem' })
  field!: string;

  @ApiProperty({ example: 'Enter a valid email', description: 'What is wrong with it' })
  message!: string;
}

export class ErrorBody {
  @ApiProperty({ type: 'integer', example: 404, description: 'HTTP status code' })
  statusCode!: number;

  @ApiProperty({ example: 'Not Found', description: 'HTTP status name' })
  error!: string;

  @ApiPropertyOptional({
    example: 'PRODUCT_NOT_FOUND',
    description: 'Stable code for business errors. Use it instead of the message',
  })
  code?: string;

  @ApiProperty({ example: 'Product was not found', description: 'Explanation for developers' })
  message!: string;

  @ApiPropertyOptional({
    type: ValidationDetail,
    isArray: true,
    description: 'Fields to fix. Only present when the body is not valid',
  })
  details?: unknown;

  @ApiProperty({ example: '/api/products', description: 'Path that was requested' })
  path!: string;

  @ApiProperty({ format: 'date-time', description: 'When the error happened' })
  timestamp!: string;
}
