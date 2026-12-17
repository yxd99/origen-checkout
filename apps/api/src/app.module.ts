import { Module } from '@nestjs/common';
import { SentryModule } from '@sentry/nestjs/setup';

import { CheckoutModule } from './checkout/checkout.module';
import { HealthController } from './health/health.controller';
import { ProductsModule } from './products/products.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';

@Module({
  imports: [SentryModule.forRoot(), DatabaseModule, ProductsModule, CheckoutModule],
  controllers: [HealthController],
})
export class AppModule {}
