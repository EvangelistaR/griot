import { Logger } from '@nestjs/common';
import {
  FakeClient,
  FakeSession,
  copilotSdkMock,
  deferred,
  resetFakeClient,
  state,
} from '../../test/helpers/copilot-mock';
import { FakeResponse } from '../../test/helpers/fake-response';
import { ChatService } from './chat.service';

jest.mock('@microsoft/copilot-sdk', () =>
  jest.requireActual('../../test/helpers/copilot-mock').copilotSdkMock,
);

const ID = 'conversation-id-0001';
const GENERIC =
  'Não foi possível obter uma resposta do GitHub Copilot. Verifique sua autenticação e tente novamente.';

let service: ChatService;
let client: FakeClient;
let errorLog: jest.SpyInstance;
const originalModel = process.env.COPILOT_MODEL;
const originalHome = process.env.COPILOT_HOME;

function res() {
  return new FakeResponse() as FakeResponse & any;
}
function send(id: string, prompt: string, response = res()) {
  return { promise: service.streamReply({ conversationId: id, prompt }, response), response };
}
async function ask(id: string, prompt = 'oi') {
  const { promise, response } = send(id, prompt);
  await promise;
  return response as FakeResponse;
}

beforeEach(() => {
  client = resetFakeClient();
  delete process.env.COPILOT_MODEL;
  delete process.env.COPILOT_HOME;
  service = new ChatService();
  errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  copilotSdkMock.CopilotClient.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
  if (originalModel === undefined) delete process.env.COPILOT_MODEL;
  else process.env.COPILOT_MODEL = originalModel;
  if (originalHome === undefined) delete process.env.COPILOT_HOME;
  else process.env.COPILOT_HOME = originalHome;
});

describe('Spec 001 — response streaming', () => {
  it('FR-001-06: an empty trimmed prompt emits one error and ends without calling Copilot', async () => {
    const response = await ask(ID, '   ');
    expect(response.events).toEqual([
      { type: 'error', message: 'Digite uma mensagem para continuar.' },
    ]);
    expect(response.end).toHaveBeenCalled();
    expect(client.createSession).not.toHaveBeenCalled();
  });

  it('FR-001-06: trims the prompt before sending it to Copilot', async () => {
    await ask(ID, '  Olá  ');
    expect(client.sessions[0].sendAndWait).toHaveBeenCalledWith({ prompt: 'Olá' }, 120_000);
  });

  it('FR-001-07/08: forwards main-agent deltas in order and ends with a single done event', async () => {
    resetAndUse(async (_p, session) => {
      session.emitDelta('Olá');
      session.emitDelta('IGNORADO', 'sub-agent');
      session.emitDelta(', mundo');
      return { data: { content: 'Olá, mundo' } };
    });
    const response = await ask(ID);
    expect(response.events).toEqual([
      { type: 'delta', content: 'Olá' },
      { type: 'delta', content: ', mundo' },
      { type: 'done' },
    ]);
    expect(response.end).toHaveBeenCalledTimes(1);
  });

  it('FR-001-07: sends deltas before the complete response finishes', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async (_p, session) => {
      session.emitDelta('parcial');
      return gate.promise;
    };
    const { promise, response } = send(ID, 'oi');
    await waitFor(() => response.chunks.length === 1);
    expect(response.events).toEqual([{ type: 'delta', content: 'parcial' }]);
    gate.resolve({ data: { content: 'parcial' } });
    await promise;
    expect(response.events.at(-1)).toEqual({ type: 'done' });
  });

  it('FR-001-09: a response without content emits a generic error and does not count the turn', async () => {
    client.defaultBehavior = async () => ({ data: { content: '' } });
    const first = await ask(ID);
    expect(first.events).toEqual([{ type: 'error', message: GENERIC }]);

    client.sessions[0].behavior = async () => ({ data: { content: 'ok' } });
    for (let i = 0; i < 20; i++) {
      expect((await ask(ID)).events.at(-1)).toEqual({ type: 'done' });
    }
    // The empty turn did not consume the quota; 20 successful turns were still allowed.
    expect((await ask(ID)).events[0]).toMatchObject({
      message: 'Esta conversa chegou ao limite de 20 perguntas. Inicie uma nova conversa.',
    });
  });

  it('FR-001-09: an undefined response also emits a generic error', async () => {
    client.defaultBehavior = async () => undefined;
    expect((await ask(ID)).events).toEqual([{ type: 'error', message: GENERIC }]);
  });

  it('FR-001-10: rejects the 21st question without calling Copilot', async () => {
    for (let i = 0; i < 20; i++) await ask(ID);
    const session = client.sessions[0];
    expect(session.sendAndWait).toHaveBeenCalledTimes(20);

    const response = await ask(ID);
    expect(response.events).toEqual([
      {
        type: 'error',
        message: 'Esta conversa chegou ao limite de 20 perguntas. Inicie uma nova conversa.',
      },
    ]);
    expect(session.sendAndWait).toHaveBeenCalledTimes(20);
  });

  it('FR-001-11: warns on a second prompt while one is in progress without disrupting the first', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async (_p, session) => {
      session.emitDelta('A');
      return gate.promise;
    };
    const first = send(ID, 'um');
    await waitFor(() => first.response.chunks.length === 1);

    const second = await ask(ID, 'dois');
    expect(second.events).toEqual([
      { type: 'error', message: 'Aguarde a resposta atual antes de enviar outra mensagem.' },
    ]);
    expect(client.sessions[0].sendAndWait).toHaveBeenCalledTimes(1);
    expect(client.sessions[0].abort).not.toHaveBeenCalled();

    gate.resolve({ data: { content: 'A' } });
    await first.promise;
    expect(first.response.events).toEqual([
      { type: 'delta', content: 'A' },
      { type: 'done' },
    ]);
  });

  it('FR-001-12: waits at most 120000 ms for a response', async () => {
    await ask(ID);
    expect(client.sessions[0].sendAndWait.mock.calls[0][1]).toBe(120_000);
  });

  it('FR-001-12 (known gap): maps an SDK timeout to the generic message', async () => {
    client.defaultBehavior = async () => {
      throw new Error('Timeout after 120000ms');
    };
    expect((await ask(ID)).events).toEqual([{ type: 'error', message: GENERIC }]);
  });

  it('FR-001-13: aborts Copilot on client disconnect, stops writing, and does not log a failure', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async (_p, session) => {
      session.emitDelta('x');
      return gate.promise;
    };
    const { promise, response } = send(ID, 'oi');
    await waitFor(() => response.chunks.length === 1);

    response.disconnect();
    expect(client.sessions[0].abort).toHaveBeenCalledTimes(1);

    gate.reject(new Error('aborted'));
    await promise;
    expect(response.chunks).toHaveLength(1);
    expect(errorLog).not.toHaveBeenCalled();

    // The conversation becomes available again.
    client.sessions[0].behavior = async () => ({ data: { content: 'ok' } });
    expect((await ask(ID)).events.at(-1)).toEqual({ type: 'done' });
  });

  it('FR-001-14: creates a session without tools, with streaming and an appended system message', async () => {
    await ask(ID);
    expect(client.createSession).toHaveBeenCalledTimes(1);
    const options = client.createSession.mock.calls[0][0] as any;
    expect(options.model).toBe('auto');
    expect(options.tools).toEqual({ availableTools: [] });
    expect(options.events).toEqual({ streaming: true });
    expect(options.systemMessage.mode).toBe('append');
    expect(options.systemMessage.content).toMatch(/idioma/);
    expect(options.systemMessage.content).toMatch(/conciso/);
    expect(options.systemMessage.content).toMatch(/web em tempo real/);
  });

  describe('§5 error mapping', () => {
    const cases: [string, Error, string][] = [
      [
        'not signed in to GitHub',
        new Error('User is Not Signed In'),
        'O container da API não encontrou uma sessão GitHub. Rode o login do gh neste diretório, reinicie a API e tente novamente.',
      ],
      [
        'model unavailable in the SDK',
        new Error('Model "xyz" is not available'),
        'O modelo configurado não está disponível. Consulte /api/chat/status para ver os modelos liberados para esta conta.',
      ],
      ['unknown failure', new Error('boom secreto'), GENERIC],
    ];

    it.each(cases)('%s', async (_name, error, expected) => {
      client.defaultBehavior = async () => {
        throw error;
      };
      const response = await ask(ID);
      expect(response.events).toEqual([{ type: 'error', message: expected }]);
      expect(JSON.stringify(response.events)).not.toContain('boom secreto');
      expect(errorLog).toHaveBeenCalled();
    });

    it('handles a thrown value that is not an Error', async () => {
      client.defaultBehavior = async () => {
        throw 'texto';
      };
      expect((await ask(ID)).events).toEqual([{ type: 'error', message: GENERIC }]);
    });

    it('maps a configured model outside the list to the unavailable-model message', async () => {
      client.models = [{ id: 'gpt-a' }];
      process.env.COPILOT_MODEL = 'inexistente';
      const response = await ask(ID);
      expect(response.events).toEqual([
        {
          type: 'error',
          message:
            'O modelo configurado não está disponível. Consulte /api/chat/status para ver os modelos liberados para esta conta.',
        },
      ]);
    });

    it('maps a client startup failure to a generic error and stops the client', async () => {
      client.start.mockRejectedValueOnce(new Error('falhou'));
      const response = await ask(ID);
      expect(response.events).toEqual([{ type: 'error', message: GENERIC }]);
      expect(client.stop).toHaveBeenCalled();
    });

    it('releases the conversation and subscription after any outcome', async () => {
      client.defaultBehavior = async () => {
        throw new Error('x');
      };
      await ask(ID);
      const session = client.sessions[0];
      expect(session.listeners).toHaveLength(0);
      session.behavior = async () => ({ data: { content: 'ok' } });
      expect((await ask(ID)).events).toEqual([{ type: 'done' }]);
      expect(session.listeners).toHaveLength(0);
    });
  });
});

describe('Spec 002 — server lifecycle', () => {
  it('FR-002-10: creates the session lazily and reuses it', async () => {
    expect(client.createSession).not.toHaveBeenCalled();
    await ask(ID);
    await ask(ID);
    expect(client.createSession).toHaveBeenCalledTimes(1);
    expect(client.sessions[0].sendAndWait).toHaveBeenCalledTimes(2);
  });

  it('FR-002-10: creates separate sessions for different IDs', async () => {
    await ask('conversation-id-0001');
    await ask('conversation-id-0002');
    expect(client.createSession).toHaveBeenCalledTimes(2);
  });

  it('FR-002-11: concurrent initial requests share a single session creation', async () => {
    const gate = deferred<void>();
    client.createSession.mockImplementationOnce(async () => {
      await gate.promise;
      const session = new FakeSession();
      client.sessions.push(session);
      return session;
    });
    const a = send(ID, 'a');
    const b = send(ID, 'b');
    await waitFor(() => client.createSession.mock.calls.length >= 1);
    gate.resolve();
    await Promise.all([a.promise, b.promise]);
    expect(client.createSession).toHaveBeenCalledTimes(1);
    expect(client.sessions).toHaveLength(1);
  });

  it('FR-002-12: evicts the first idle conversation (creation order) when exceeding 25', async () => {
    for (let i = 0; i < 25; i++) await ask(`conversation-${String(i).padStart(4, '0')}-xxxx`);
    const first = client.sessions[0];
    expect(first.disconnect).not.toHaveBeenCalled();

    await ask('conversation-nova-xxxx');
    expect(first.disconnect).toHaveBeenCalledTimes(1);
    expect(client.deleteSession).toHaveBeenCalledWith(first.sessionId);
    expect(client.sessions).toHaveLength(26);
    expect(client.sessions[1].disconnect).not.toHaveBeenCalled();
  });

  it('FR-002-13: logs the server-busy detail when all conversations are in use', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async () => gate.promise;
    const busy = [];
    for (let i = 0; i < 25; i++) {
      busy.push(send(`conversation-${String(i).padStart(4, '0')}-xxxx`, 'x'));
      await waitFor(() => client.sessions.length === i + 1);
    }
    const extra = await ask('conversation-extra-xxxx');
    expect(extra.events).toEqual([
      {
        type: 'error',
        message: 'O servidor está ocupado. Tente novamente em alguns instantes.',
      },
    ]);
    expect(errorLog).toHaveBeenCalledWith(expect.stringContaining('O servidor está ocupado'));

    gate.resolve({ data: { content: 'ok' } });
    await Promise.all(busy.map((item) => item.promise));
  });

  it('FR-002-14/15: removes an idle conversation by disconnecting the session and deleting local history', async () => {
    await ask(ID);
    const session = client.sessions[0];
    await service.removeConversation(ID);
    expect(session.disconnect).toHaveBeenCalledTimes(1);
    expect(client.deleteSession).toHaveBeenCalledWith(session.sessionId);

    // Idempotent: a second removal and an unknown ID have no effect.
    await service.removeConversation(ID);
    await service.removeConversation('desconhecida');
    expect(session.disconnect).toHaveBeenCalledTimes(1);
  });

  it('FR-002-15: creates a new session for the same ID after removal', async () => {
    await ask(ID);
    await service.removeConversation(ID);
    await ask(ID);
    expect(client.createSession).toHaveBeenCalledTimes(2);
  });

  it('FR-002-16: removing an active conversation aborts and evicts its session when the request ends', async () => {
    const gate = deferred<{ data: { content: string } }>();
    client.defaultBehavior = async () => gate.promise;
    const { promise, response } = send(ID, 'oi');
    await waitFor(() => client.sessions.length === 1 && client.sessions[0].sendAndWait.mock.calls.length === 1);
    const session = client.sessions[0];

    await service.removeConversation(ID);
    expect(session.abort).toHaveBeenCalledTimes(1);
    expect(session.disconnect).not.toHaveBeenCalled();

    gate.reject(new Error('aborted'));
    await promise;
    expect(session.disconnect).toHaveBeenCalledTimes(1);
    expect(client.deleteSession).toHaveBeenCalledWith(session.sessionId);
    expect(response.end).toHaveBeenCalled();
  });

  it('FR-002-17: evicts the session if the connection has closed when the session becomes ready', async () => {
    const gate = deferred<void>();
    client.createSession.mockImplementationOnce(async () => {
      await gate.promise;
      const session = new FakeSession();
      client.sessions.push(session);
      return session;
    });
    const { promise, response } = send(ID, 'oi');
    await waitFor(() => client.createSession.mock.calls.length === 1);
    response.destroyed = true;
    gate.resolve();
    await promise;

    const session = client.sessions[0];
    expect(session.sendAndWait).not.toHaveBeenCalled();
    expect(session.disconnect).toHaveBeenCalled();
    // The session was not retained, so the next request creates another one.
    await ask(ID);
    expect(client.createSession).toHaveBeenCalledTimes(2);
  });

  it('FR-002-18: evicts all sessions and stops the client during shutdown', async () => {
    await ask('conversation-id-0001');
    await ask('conversation-id-0002');
    await service.onModuleDestroy();
    for (const session of client.sessions) expect(session.disconnect).toHaveBeenCalled();
    expect(client.stop).toHaveBeenCalledTimes(1);
  });

  it('FR-002-18/19: logs individual shutdown failures instead of throwing them', async () => {
    await ask('conversation-id-0001');
    await ask('conversation-id-0002');
    client.sessions[0].disconnect.mockRejectedValue(new Error('x'));
    client.stop.mockResolvedValue([new Error('stop falhou')]);
    await expect(service.onModuleDestroy()).resolves.toBeUndefined();
    expect(client.sessions[1].disconnect).toHaveBeenCalled();
    expect(errorLog).toHaveBeenCalledWith('Falha ao desconectar uma sessão do Copilot.', expect.any(Error));
    expect(errorLog).toHaveBeenCalledWith('Falha ao encerrar o cliente Copilot.', expect.any(Error));
  });

  it('does not fail on onModuleDestroy when no client was started', async () => {
    await expect(service.onModuleDestroy()).resolves.toBeUndefined();
  });

  it('FR-002-19 / NFR-002-02: does not propagate deleteSession failures to the caller', async () => {
    await ask(ID);
    client.deleteSession.mockRejectedValue(new Error('x'));
    client.sessions[0].disconnect.mockRejectedValue(new Error('y'));
    await expect(service.removeConversation(ID)).resolves.toBeUndefined();
    expect(errorLog).toHaveBeenCalledWith('Falha ao desconectar uma sessão do Copilot.', expect.any(Error));
    expect(errorLog).toHaveBeenCalledWith('Falha ao remover o histórico local do Copilot.', expect.any(Error));
  });
});

describe('Spec 003 — status and model selection', () => {
  type Row = [string, { ids: string[]; env?: string; selected: string | null }];
  const table: Row[] = [
    ['free plan, auto', { ids: [], env: 'auto', selected: 'auto' }],
    ['paid plan, auto', { ids: ['gpt-a', 'gpt-b'], env: 'auto', selected: 'auto' }],
    ['paid plan, listed ID', { ids: ['gpt-a', 'gpt-b'], env: 'gpt-b', selected: 'gpt-b' }],
    ['paid plan, unlisted ID', { ids: ['gpt-a'], env: 'x', selected: null }],
    ['free plan, configured ID', { ids: [], env: 'x', selected: 'auto' }],
    ['variable unset', { ids: ['gpt-a'], env: undefined, selected: 'auto' }],
    ['blank variable', { ids: ['gpt-a'], env: '   ', selected: 'auto' }],
    ['trims whitespace around the ID', { ids: ['gpt-a'], env: '  gpt-a  ', selected: 'gpt-a' }],
  ];

  it.each(table)('FR-003-05/06: %s', async (_name, row) => {
    client.models = row.ids.map((id) => ({ id }));
    if (row.env === undefined) delete process.env.COPILOT_MODEL;
    else process.env.COPILOT_MODEL = row.env;
    const status = await service.getCopilotStatus();
    expect(status.selectedModel).toBe(row.selected);
    expect(status.modelIds).toEqual(row.ids);
  });

  it('FR-003-03/04: reads authentication and authType from the client (null when absent)', async () => {
    client.auth = { isAuthenticated: true, authType: 'user' };
    expect(await service.getCopilotStatus()).toMatchObject({ authenticated: true, authType: 'user' });
    client.auth = { isAuthenticated: false };
    expect(await service.getCopilotStatus()).toMatchObject({ authenticated: false, authType: null });
  });

  it('NFR-003-01/02: status does not create sessions, send prompts, or expose credentials', async () => {
    client.auth = { isAuthenticated: true, authType: 'user', token: 'segredo' } as any;
    const status = await service.getCopilotStatus();
    expect(client.createSession).not.toHaveBeenCalled();
    expect(Object.keys(status).sort()).toEqual(['authType', 'authenticated', 'modelIds', 'selectedModel']);
    expect(JSON.stringify(status)).not.toContain('segredo');
  });

  it('FR-003-07: uses a listed ID when creating the session', async () => {
    client.models = [{ id: 'gpt-a' }, { id: 'gpt-b' }];
    process.env.COPILOT_MODEL = 'gpt-b';
    await ask(ID);
    expect((client.createSession.mock.calls[0][0] as any).model).toBe('gpt-b');
  });

  it('FR-003-07: does not query the model list for auto', async () => {
    await ask(ID);
    expect(client.listModels).not.toHaveBeenCalled();
  });

  it('FR-003-07: fails with the available models when an ID is unlisted and the list is not empty', async () => {
    client.models = [{ id: 'gpt-a' }, { id: 'gpt-b' }];
    process.env.COPILOT_MODEL = 'x';
    await ask(ID);
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining('O modelo configurado não está disponível. Modelos liberados: gpt-a, gpt-b.'),
    );
    expect(client.createSession).not.toHaveBeenCalled();
  });

  it('FR-003-07: warns and uses auto when an ID is unlisted and the model list is empty', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    process.env.COPILOT_MODEL = 'x';
    await ask(ID);
    expect(warn).toHaveBeenCalled();
    expect((client.createSession.mock.calls[0][0] as any).model).toBe('auto');
  });

  it('FR-003-08: starts the client lazily and only once, even with concurrent calls', async () => {
    expect(copilotSdkMock.CopilotClient).not.toHaveBeenCalled();
    await Promise.all([service.getCopilotStatus(), service.getCopilotStatus(), ask(ID)]);
    await ask('conversation-id-0002');
    expect(copilotSdkMock.CopilotClient).toHaveBeenCalledTimes(1);
    expect(client.start).toHaveBeenCalledTimes(1);
  });

  it('FR-003-08: configures client options (empty mode, signed-in user, error logging, COPILOT_HOME)', async () => {
    process.env.COPILOT_HOME = '/tmp/copilot-home';
    await service.getCopilotStatus();
    const [options] = state.ctorArgs as [any];
    expect(options.mode).toBe('empty');
    expect(options.github).toEqual({ useLoggedInUser: true });
    expect(options.observability).toEqual({ logLevel: 'error' });
    expect(options.runtime.options).toEqual({ baseDirectory: '/tmp/copilot-home' });
  });

  it('FR-003-08: defaults COPILOT_HOME to ~/.copilot', async () => {
    await service.getCopilotStatus();
    const [options] = state.ctorArgs as [any];
    expect(options.runtime.options.baseDirectory).toMatch(/[\\/]\.copilot$/);
  });

  it('FR-003-08: stops the client and propagates a startup error', async () => {
    client.start.mockRejectedValueOnce(new Error('sem start'));
    await expect(service.getCopilotStatus()).rejects.toThrow('sem start');
    expect(client.stop).toHaveBeenCalledTimes(1);
  });
});

// ---- local utilities ----
function resetAndUse(behavior: NonNullable<FakeClient['defaultBehavior']>) {
  client.defaultBehavior = behavior;
}
async function waitFor(condition: () => boolean, timeout = 2000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw new Error('waitFor: timeout');
    await new Promise((resolve) => setImmediate(resolve));
  }
}
