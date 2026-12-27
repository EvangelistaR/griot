import { INestApplication } from '@nestjs/common';
import request = require('supertest');
import { resetFakeClient } from './helpers/copilot-mock';
import { createApp } from './helpers/app';

jest.mock('@microsoft/copilot-sdk', () => jest.requireActual('./helpers/copilot-mock').copilotSdkMock);

let app: INestApplication;
beforeEach(async () => {
  resetFakeClient();
  app = await createApp();
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

describe('CORS (FR-001-15)', () => {
  it.each(['http://localhost:3000', 'http://127.0.0.1:3000'])('permite %s', async (origin) => {
    const res = await request(app.getHttpServer()).get('/api/health').set('Origin', origin);
    expect(res.headers['access-control-allow-origin']).toBe(origin);
  });

  it.each(['http://evil.example', 'http://localhost:3001', 'https://localhost:3000'])(
    'não devolve Access-Control-Allow-Origin para %s',
    async (origin) => {
      const res = await request(app.getHttpServer()).get('/api/health').set('Origin', origin);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    },
  );

  it('pré-voo OPTIONS de origem permitida autoriza POST com JSON', async () => {
    const res = await request(app.getHttpServer())
      .options('/api/chat')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(res.headers['access-control-allow-methods']).toMatch(/POST/);
  });

  it('pré-voo de origem não permitida não recebe permissão', async () => {
    const res = await request(app.getHttpServer())
      .options('/api/chat')
      .set('Origin', 'http://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
