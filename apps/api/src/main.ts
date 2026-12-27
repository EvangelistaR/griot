import { NestFactory } from '@nestjs/core';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { AppModule } from './app.module';
import { configureApp } from './app.config';

config({ path: resolve(process.cwd(), '../../.env') });

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port, process.env.API_HOST ?? '127.0.0.1');
}

void bootstrap();
