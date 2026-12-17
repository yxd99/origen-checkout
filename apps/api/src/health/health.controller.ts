import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

class HealthResponse {
  @ApiProperty({ enum: ['ok'], example: 'ok', description: 'Always `ok`' })
  status!: 'ok';

  @ApiProperty({ type: 'integer', example: 3600, description: 'Seconds since the API started' })
  uptimeSeconds!: number;
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({
    operationId: 'checkHealth',
    summary: 'Check that the API is up',
    description: 'Answers without touching the database. It has no rate limit.',
  })
  @ApiOkResponse({ type: HealthResponse, description: 'The API is up' })
  check(): HealthResponse {
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
  }
}
