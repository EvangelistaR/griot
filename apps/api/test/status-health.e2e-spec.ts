import { INestApplication } from '@nestjs/common';
import request = require('supertest');
import { resetFakeClient, FakeClient } from './helpers/copilot-mock';
import { createApp } from './helpers/app';

jest.mock('@microsoft/copilot-sdk', () => jest.requireActual('./helpers/copilot-mock').copilotSdkMock);

let app: INestApplication;
let client: FakeClient;
const previous = process.env.COPILOT_MODEL;

beforeEach(async () => {
  client = resetFakeClient();
  delete process.env.COPILOT_MODEL;
  app = await createApp();
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
  if (previous === undefined) delete process.env.COPILOT_MODEL;
  else process.env.COPILOT_MODEL = previous;
});

describe('Health e status (Spec 003)', () => {
  it('FR-003-01: GET /api/health → 200 {"status":"ok"} sem iniciar o Copilot', async () => {
    const res = await request(app.getHttpServer()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(client.start).not.toHaveBeenCalled();
  });

  it('health está sob o prefixo api (a rota sem prefixo não existe)', async () => {
    expect((await request(app.getHttpServer()).get('/health')).status).toBe(404);
  });

  it('FR-003-02..04: status autenticado com modelos', async () => {
    client.models = [{ id: 'gpt-a' }, { id: 'gpt-b' }];
    const res = await request(app.getHttpServer()).get('/api/chat/status');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      authenticated: true,
      authType: 'user',
      modelIds: ['gpt-a', 'gpt-b'],
      selectedModel: 'auto',
    });
  });

  it('FR-003-04/06: plano free (sem modelos) com modelo configurado cai para auto', async () => {
    process.env.COPILOT_MODEL = 'x';
    const res = await request(app.getHttpServer()).get('/api/chat/status');
    expect(res.body).toMatchObject({ modelIds: [], selectedModel: 'auto' });
  });

  it('FR-003-06: modelo configurado fora da lista → selectedModel null', async () => {
    client.models = [{ id: 'gpt-a' }];
    process.env.COPILOT_MODEL = 'x';
    const res = await request(app.getHttpServer()).get('/api/chat/status');
    expect(res.body.selectedModel).toBeNull();
  });

  it('FR-003-03: sem login → authenticated false e authType null', async () => {
    client.auth = { isAuthenticated: false };
    const res = await request(app.getHttpServer()).get('/api/chat/status');
    expect(res.body).toMatchObject({ authenticated: false, authType: null });
  });

  it('NFR-003-02: status não cria sessão', async () => {
    await request(app.getHttpServer()).get('/api/chat/status');
    expect(client.createSession).not.toHaveBeenCalled();
  });

  it('known gap: falha do SDK no status vira 500 (comportamento não especificado)', async () => {
    client.getAuthStatus.mockRejectedValueOnce(new Error('not signed in'));
    const res = await request(app.getHttpServer()).get('/api/chat/status');
    expect(res.status).toBe(500);
  });
});
