import { EventEmitter } from 'node:events';

/** Response do Express mínimo para exercitar `ChatService.streamReply`. */
export class FakeResponse extends EventEmitter {
  destroyed = false;
  writableEnded = false;
  writableFinished = false;
  chunks: string[] = [];
  headers: Record<string, string> = {};

  setHeader = jest.fn((name: string, value: string) => {
    this.headers[name] = value;
  });
  flushHeaders = jest.fn();
  write = jest.fn((chunk: string) => {
    this.chunks.push(chunk);
    return true;
  });
  end = jest.fn(() => {
    this.writableEnded = true;
    this.writableFinished = true;
  });

  /** Simula o cliente fechando a conexão antes do fim. */
  disconnect() {
    this.destroyed = true;
    this.emit('close');
  }

  get events(): Record<string, unknown>[] {
    return this.chunks
      .join('')
      .split('\n\n')
      .filter(Boolean)
      .map((block) => {
        expect(block.startsWith('data: ')).toBe(true);
        return JSON.parse(block.slice(6));
      });
  }
}
