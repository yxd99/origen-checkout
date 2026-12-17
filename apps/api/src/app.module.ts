import { Module } from '@nestjs/common';

import { CheckoutModule } from './checkout/checkout.module';
import { HealthController } from './health/health.controller';
import { ProductsModule } from './products/products.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';

@Module({
  imports: [DatabaseModule, ProductsModule, CheckoutModule],
  controllers: [HealthController],
})
export class AppModule {}
