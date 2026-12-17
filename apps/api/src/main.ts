import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { env } from './config/env';
import { MonitoredLogger } from './shared/infrastructure/monitoring/monitored-logger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: new MonitoredLogger() });
  configureApp(app);
  app.enableShutdownHooks();

  await app.listen(env.PORT);
  Logger.log(`API listening on port ${env.PORT}`, 'Bootstrap');
}

void bootstrap();
