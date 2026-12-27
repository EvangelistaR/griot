import { INestApplication } from '@nestjs/common';
import request = require('supertest');
import { deferred, resetFakeClient, FakeClient } from './helpers/copilot-mock';
import { createApp, parseSse } from './helpers/app';

jest.mock('@microsoft/copilot-sdk', () => jest.requireActual('./helpers/copilot-mock').copilotSdkMock);

const ID = '3f9c1e0a-7b2d-4c55-9a10-0d5e6f7a8b9c';
let app: INestApplication;
let client: FakeClient;

const post = (body: unknown) =>
  request(app.getHttpServer())
    .post('/api/chat')
    .send(body as object)
    .buffer(true)
    .parse((res, cb) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => cb(null, data));
    });

beforeEach(async () => {
  client = resetFakeClient();
  app = await createApp();
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

describe('POST /api/chat — streaming (Spec 001)', () => {
  it('FR-001-01/05/07/08: 200 text/event-stream, deltas em ordem e um único done', async () => {
    client.defaultBehavior = async (_p, s) => {
      s.emitDelta('Olá');
      s.emitDelta('X', 'sub-agente');
      s.emitDelta(' mundo');
      return { data: { content: 'Olá mundo' } };
    };
    const res = await post({ conversationId: ID, prompt: 'Responda apenas OK' });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/event-stream; charset=utf-8');
    expect(res.headers['cache-control']).toBe('no-cache, no-transform');
    expect(res.headers['connection']).toBe('keep-alive');
    expect(res.headers['x-accel-buffering']).toBe('no');
    expect(parseSse(res.body)).toEqual([
      { type: 'delta', content: 'Olá' },
      { type: 'delta', content: ' mundo' },
      { type: 'done' },
    ]);
  });

  it('NFR-001-03: não exige chave de API nem cabeçalho de autorização', async () => {
    const res = await post({ conversationId: ID, prompt: 'oi' });
    expect(res.status).toBe(200);
  });

  describe('FR-001-02..04: validação (400, sem chamar o Copilot)', () => {
    it.each([
      ['id curto', { conversationId: 'short', prompt: 'oi' }],
      ['id com caractere inválido', { conversationId: 'a'.repeat(15) + '!', prompt: 'oi' }],
      ['prompt de 4001 caracteres', { conversationId: ID, prompt: 'a'.repeat(4001) }],
      ['prompt vazio', { conversationId: ID, prompt: '' }],
      ['campo extra', { conversationId: ID, prompt: 'oi', extra: true }],
      ['corpo vazio', {}],
    ])('%s', async (_n, body) => {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect(res.headers['content-type']).not.toMatch(/event-stream/);
      expect(client.createSession).not.toHaveBeenCalled();
      expect(client.start).not.toHaveBeenCalled();
    });

    it('prompt de exatamente 4000 caracteres é aceito', async () => {
      const res = await post({ conversationId: ID, prompt: 'a'.repeat(4000) });
      expect(res.status).toBe(200);
    });
  });

  it('FR-001-06: prompt só com espaços gera um único evento de erro', async () => {
    const res = await post({ conversationId: ID, prompt: '   ' });
    expect(res.status).toBe(200);
    expect(parseSse(res.body)).toEqual([{ type: 'error', message: 'Digite uma mensagem para continuar.' }]);
    expect(client.createSession).not.toHaveBeenCalled();
  });

  it('FR-001-09: resposta vazia → erro genérico', async () => {
    client.defaultBehavior = async () => ({ data: { content: '' } });
    const res = await post({ conversationId: ID, prompt: 'oi' });
    expect(parseSse(res.body)).toEqual([
      {
        type: 'error',
        message:
          'Não foi possível obter uma resposta do GitHub Copilot. Verifique sua autenticação e tente novamente.',
      },
    ]);
  });

  it('FR-001-10: a 21ª pergunta da mesma conversa é recusada', async () => {
    for (let i = 0; i < 20; i++) {
      const ok = await post({ conversationId: ID, prompt: `p${i}` });
      expect(parseSse(ok.body).at(-1)).toEqual({ type: 'done' });
    }
    const res = await post({ conversationId: ID, prompt: 'p21' });
    expect(parseSse(res.body)).toEqual([
      { type: 'error', message: 'Esta conversa chegou ao limite de 20 perguntas. Inicie uma nova conversa.' },
    ]);
    expect(client.sessions[0].sendAndWait).toHaveBeenCalledTimes(20);
    // outra conversa não é afetada
    const other = await post({ conversationId: 'outra-conversa-0001', prompt: 'oi' });
    expect(parseSse(other.body).at(-1)).toEqual({ type: 'done' });
  });

  it('FR-001-11: segundo POST simultâneo recebe "Aguarde…" e o primeiro termina normalmente', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async (_p, s) => {
      s.emitDelta('A');
      return gate.promise;
    };
    const first = post({ conversationId: ID, prompt: 'um' }).then((r) => r);
    while (!client.sessions[0]?.sendAndWait.mock.calls.length) await new Promise((r) => setTimeout(r, 5));

    const second = await post({ conversationId: ID, prompt: 'dois' });
    expect(parseSse(second.body)).toEqual([
      { type: 'error', message: 'Aguarde a resposta atual antes de enviar outra mensagem.' },
    ]);

    gate.resolve({ data: { content: 'A' } });
    expect(parseSse((await first).body)).toEqual([{ type: 'delta', content: 'A' }, { type: 'done' }]);
    expect(client.sessions[0].abort).not.toHaveBeenCalled();
  });

  describe('§5 mapeamento de erros pela API', () => {
    it('sem login GitHub', async () => {
      client.defaultBehavior = async () => {
        throw new Error('not signed in');
      };
      const res = await post({ conversationId: ID, prompt: 'oi' });
      expect(parseSse(res.body)).toEqual([
        {
          type: 'error',
          message:
            'O container da API não encontrou uma sessão GitHub. Rode o login do gh neste diretório, reinicie a API e tente novamente.',
        },
      ]);
    });

    it('COPILOT_MODEL fora da lista', async () => {
      client.models = [{ id: 'gpt-a' }];
      const previous = process.env.COPILOT_MODEL;
      process.env.COPILOT_MODEL = 'inexistente';
      try {
        const res = await post({ conversationId: ID, prompt: 'oi' });
        expect(parseSse(res.body)).toEqual([
          {
            type: 'error',
            message:
              'O modelo configurado não está disponível. Consulte /api/chat/status para ver os modelos liberados para esta conta.',
          },
        ]);
      } finally {
        if (previous === undefined) delete process.env.COPILOT_MODEL;
        else process.env.COPILOT_MODEL = previous;
      }
    });

    it('detalhes internos nunca chegam ao cliente', async () => {
      client.defaultBehavior = async () => {
        throw new Error('token=ghp_SEGREDO');
      };
      const res = await post({ conversationId: ID, prompt: 'oi' });
      expect(res.body).not.toContain('ghp_SEGREDO');
    });
  });

  it('FR-001-13: cliente que desconecta aborta o Copilot e a conversa fica disponível', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async (_p, s) => {
      s.emitDelta('x');
      return gate.promise;
    };
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address();
    const controller = new AbortController();
    const pending = fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: ID, prompt: 'oi' }),
      signal: controller.signal,
    });
    const response = await pending;
    await response.body!.getReader().read(); // primeiro delta recebido
    controller.abort();

    const session = client.sessions[0];
    while (!session.abort.mock.calls.length) await new Promise((r) => setTimeout(r, 5));
    gate.reject(new Error('aborted'));
    await new Promise((r) => setTimeout(r, 30));

    session.behavior = async () => ({ data: { content: 'ok' } });
    const next = await post({ conversationId: ID, prompt: 'de novo' });
    expect(parseSse(next.body).at(-1)).toEqual({ type: 'done' });
  });

  it('FR-001-14: a sessão é criada sem ferramentas e com streaming', async () => {
    await post({ conversationId: ID, prompt: 'oi' });
    expect(client.createSession.mock.calls[0][0]).toMatchObject({
      model: 'auto',
      tools: { availableTools: [] },
      events: { streaming: true },
      systemMessage: { mode: 'append' },
    });
  });
});
