import { vi } from 'vitest';

const encoder = new TextEncoder();

export const sse = (event: object) => `data: ${JSON.stringify(event)}\n\n`;

/** Resposta SSE controlada pelo teste, chunk a chunk. */
export class SseStream {
  private controller!: ReadableStreamDefaultController<Uint8Array>;
  readonly body = new ReadableStream<Uint8Array>({
    start: (controller) => {
      this.controller = controller;
    },
  });
  signal?: AbortSignal;
  closed = false;

  push(text: string) {
    this.controller.enqueue(encoder.encode(text));
  }
  delta(content: string) {
    this.push(sse({ type: 'delta', content }));
  }
  done() {
    this.push(sse({ type: 'done' }));
    this.close();
  }
  close() {
    this.closed = true;
    this.controller.close();
  }
  fail(error: unknown) {
    this.controller.error(error);
  }
  /** Faz o corpo falhar com AbortError quando o fetch for abortado, como o navegador. */
  bindAbort(signal?: AbortSignal | null) {
    this.signal = signal ?? undefined;
    signal?.addEventListener('abort', () => {
      if (!this.closed) {
        this.closed = true;
        try {
          this.controller.error(new DOMException('Aborted', 'AbortError'));
        } catch {
          /* já fechado */
        }
      }
    });
  }
  response(init: ResponseInit = { status: 200 }) {
    return new Response(this.body, {
      ...init,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }
}

/** Resposta SSE completa e imediata. */
export function sseResponse(events: object[], init: ResponseInit = { status: 200 }) {
  return new Response(events.map(sse).join(''), init);
}

export interface FetchCall {
  url: string;
  method: string;
  body?: any;
  signal?: AbortSignal | null;
}

/**
 * Instala um fetch falso. `handler` decide a resposta de cada chamada;
 * `calls` registra tudo para as asserções.
 */
export function mockFetch(
  handler: (call: FetchCall) => Response | Promise<Response> = () => sseResponse([{ type: 'delta', content: 'ok' }, { type: 'done' }]),
) {
  const calls: FetchCall[] = [];
  const fn = vi.fn(async (url: string, init: RequestInit = {}) => {
    const call: FetchCall = {
      url: String(url),
      method: init.method ?? 'GET',
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      signal: init.signal,
    };
    calls.push(call);
    return handler(call);
  });
  vi.stubGlobal('fetch', fn);
  return { calls, fn, chats: () => calls.filter((c) => c.method === 'POST'), deletes: () => calls.filter((c) => c.method === 'DELETE') };
}
