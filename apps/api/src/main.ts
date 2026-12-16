import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { env } from './config/env.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  await app.listen(env.PORT);
  Logger.log(`API listening on port ${env.PORT}`, 'Bootstrap');
}

void bootstrap();
