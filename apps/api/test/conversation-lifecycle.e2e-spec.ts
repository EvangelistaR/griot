import { INestApplication } from '@nestjs/common';
import request = require('supertest');
import { deferred, resetFakeClient, FakeClient } from './helpers/copilot-mock';
import { createApp, parseSse } from './helpers/app';

jest.mock('@microsoft/copilot-sdk', () => jest.requireActual('./helpers/copilot-mock').copilotSdkMock);

let app: INestApplication;
let client: FakeClient;
const id = (n: number) => `conversation-${String(n).padStart(4, '0')}-abcd`;
const post = (conversationId: string, prompt = 'oi') =>
  request(app.getHttpServer())
    .post('/api/chat')
    .send({ conversationId, prompt })
    .buffer(true)
    .parse((res, cb) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (data += c));
      res.on('end', () => cb(null, data));
    });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(cond: () => boolean) {
  for (let i = 0; i < 400 && !cond(); i++) await wait(5);
  if (!cond()) throw new Error('until: timeout');
}

beforeEach(async () => {
  client = resetFakeClient();
  app = await createApp();
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

describe('Ciclo de vida da conversa (Spec 002)', () => {
  it('FR-002-14: DELETE é idempotente e retorna 204 para id existente, repetido ou desconhecido', async () => {
    await post(id(1));
    const server = app.getHttpServer();
    expect((await request(server).delete(`/api/chat/${id(1)}`)).status).toBe(204);
    expect((await request(server).delete(`/api/chat/${id(1)}`)).status).toBe(204);
    expect((await request(server).delete('/api/chat/nunca-existiu')).status).toBe(204);
    expect((await request(server).delete(`/api/chat/${id(1)}`)).text).toBe('');
  });

  it('FR-002-15: DELETE de conversa ociosa desconecta a sessão e apaga o histórico local', async () => {
    await post(id(1));
    await request(app.getHttpServer()).delete(`/api/chat/${id(1)}`);
    const session = client.sessions[0];
    expect(session.disconnect).toHaveBeenCalledTimes(1);
    expect(client.deleteSession).toHaveBeenCalledWith(session.sessionId);
  });

  it('FR-002-07/15: após DELETE, a mesma id recomeça com sessão nova e contador zerado', async () => {
    for (let i = 0; i < 20; i++) await post(id(1));
    await request(app.getHttpServer()).delete(`/api/chat/${id(1)}`);
    const res = await post(id(1));
    expect(parseSse(res.body)).toEqual([{ type: 'done' }]);
    expect(client.createSession).toHaveBeenCalledTimes(2);
  });

  it('FR-002-16: DELETE de conversa em andamento aborta a resposta e descarta a sessão depois', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async (_p, s) => {
      s.emitDelta('parcial');
      return gate.promise;
    };
    const inflight = post(id(1)).then((r) => r);
    await until(() => !!client.sessions[0]?.sendAndWait.mock.calls.length);
    const session = client.sessions[0];

    const del = await request(app.getHttpServer()).delete(`/api/chat/${id(1)}`);
    expect(del.status).toBe(204);
    expect(session.abort).toHaveBeenCalledTimes(1);
    expect(session.disconnect).not.toHaveBeenCalled();

    gate.reject(new Error('aborted'));
    await inflight;
    expect(session.disconnect).toHaveBeenCalledTimes(1);
    expect(client.deleteSession).toHaveBeenCalledWith(session.sessionId);
  });

  it('FR-002-12: com 25 conversas ociosas, a 26ª descarta a mais antiga', async () => {
    for (let i = 0; i < 25; i++) await post(id(i));
    await post(id(100));
    expect(client.sessions[0].disconnect).toHaveBeenCalledTimes(1);
    expect(client.sessions).toHaveLength(26);
    expect(client.sessions.slice(1).every((s) => s.disconnect.mock.calls.length === 0)).toBe(true);
  });

  it('FR-002-13: com 25 conversas ocupadas, a 26ª recebe erro e nenhuma sessão é descartada', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async () => gate.promise;
    const inflight: Promise<unknown>[] = [];
    for (let i = 0; i < 25; i++) {
      inflight.push(post(id(i)).then((r) => r));
      await until(() => client.sessions.length === i + 1);
    }
    const res = await post(id(100));
    const events = parseSse(res.body);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'error' });
    expect(client.sessions.every((s) => s.disconnect.mock.calls.length === 0)).toBe(true);

    gate.resolve({ data: { content: 'ok' } });
    await Promise.all(inflight);
  });

  it('FR-002-18: ao encerrar a aplicação todas as sessões são descartadas e o cliente é parado', async () => {
    await post(id(1));
    await post(id(2));
    await app.close();
    expect(client.sessions.every((s) => s.disconnect.mock.calls.length === 1)).toBe(true);
    expect(client.stop).toHaveBeenCalledTimes(1);
  });
});
