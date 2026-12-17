import { Module } from '@nestjs/common';

import { HealthController } from './health/health.controller.js';
import { ProductsModule } from './products/products.module.js';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';

@Module({
  imports: [DatabaseModule, ProductsModule],
  controllers: [HealthController],
})
export class AppModule {}
