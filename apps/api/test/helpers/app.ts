import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.config';

/** Sobe o AppModule real com a mesma configuração do main.ts. O SDK é mockado por jest.mock no teste. */
export async function createApp(): Promise<INestApplication> {
  jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

/** Converte o corpo SSE em eventos JSON, validando o enquadramento `data: ...\n\n`. */
export function parseSse(body: string): Record<string, unknown>[] {
  if (!body) return [];
  expect(body.endsWith('\n\n')).toBe(true);
  return body
    .split('\n\n')
    .filter(Boolean)
    .map((block) => {
      expect(block).toMatch(/^data: /);
      return JSON.parse(block.slice('data: '.length));
    });
}
