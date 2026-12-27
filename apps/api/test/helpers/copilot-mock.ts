/**
 * Fake do @microsoft/copilot-sdk usado nos testes. Nunca chama o Copilot real.
 */
type Listener = (event: { agentId?: string; data: { deltaContent: string } }) => void;

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export type SendBehavior = (
  prompt: string,
  session: FakeSession,
) => Promise<{ data: { content: string } } | undefined>;

let sessionCounter = 0;

export class FakeSession {
  sessionId = `session-${++sessionCounter}`;
  listeners: Listener[] = [];
  sendAndWait = jest.fn(async (input: { prompt: string }, _timeout?: number) =>
    this.behavior(input.prompt, this),
  );
  abort = jest.fn(async () => undefined);
  disconnect = jest.fn(async () => undefined);
  behavior: SendBehavior = async () => ({ data: { content: 'ok' } });

  on = jest.fn((_event: string, listener: Listener) => {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((item) => item !== listener);
    };
  });

  emitDelta(content: string, agentId?: string) {
    for (const listener of [...this.listeners]) {
      listener({ agentId, data: { deltaContent: content } });
    }
  }
}

export interface FakeClientOptions {
  models?: { id: string }[];
  auth?: { isAuthenticated: boolean; authType?: string };
}

export class FakeClient {
  sessions: FakeSession[] = [];
  models: { id: string }[];
  auth: { isAuthenticated: boolean; authType?: string };
  /** comportamento aplicado a toda nova sessão */
  defaultBehavior: SendBehavior | undefined;
  start = jest.fn(async () => undefined);
  stop = jest.fn(async (): Promise<Error[]> => []);
  getAuthStatus = jest.fn(async () => this.auth);
  listModels = jest.fn(async () => this.models);
  deleteSession = jest.fn(async (_id: string) => undefined);
  createSession = jest.fn(async (_options: unknown) => {
    const session = new FakeSession();
    if (this.defaultBehavior) session.behavior = this.defaultBehavior;
    this.sessions.push(session);
    return session;
  });

  constructor(options: FakeClientOptions = {}) {
    this.models = options.models ?? [];
    this.auth = options.auth ?? { isAuthenticated: true, authType: 'user' };
  }
}

/** Instância atual criada por `new CopilotClient(...)` dentro do serviço. */
export const state: { client: FakeClient; ctorArgs: unknown[] } = {
  client: new FakeClient(),
  ctorArgs: [],
};

export function resetFakeClient(options?: FakeClientOptions): FakeClient {
  state.client = new FakeClient(options);
  state.ctorArgs = [];
  return state.client;
}

export const copilotSdkMock = {
  CopilotClient: jest.fn().mockImplementation((...args: unknown[]) => {
    state.ctorArgs = args;
    return state.client;
  }),
  RuntimeConnection: {
    forDefault: jest.fn((options: unknown) => ({ kind: 'default', options })),
  },
};
