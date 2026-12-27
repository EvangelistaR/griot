import { HttpStatus } from '@nestjs/common';
import { FakeResponse } from '../../test/helpers/fake-response';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

function setup() {
  const service = {
    getCopilotStatus: jest.fn(async () => ({ authenticated: true })),
    streamReply: jest.fn(async () => undefined),
    removeConversation: jest.fn(async () => undefined),
  };
  return { service, controller: new ChatController(service as unknown as ChatService) };
}

describe('ChatController', () => {
  it('FR-001-05: define os cabeçalhos SSE, faz flush e só depois delega o streaming', async () => {
    const { controller, service } = setup();
    const response = new FakeResponse();
    const order: string[] = [];
    response.flushHeaders.mockImplementation(() => void order.push('flush'));
    service.streamReply.mockImplementation(async () => void order.push('stream'));

    const body = { conversationId: 'a'.repeat(16), prompt: 'oi' };
    await controller.send(body, response as any);

    expect(response.headers).toEqual({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    expect(order).toEqual(['flush', 'stream']);
    expect(service.streamReply).toHaveBeenCalledWith(body, response);
  });

  it('FR-001-05: POST responde 200 (não 201)', () => {
    expect(Reflect.getMetadata('__httpCode__', ChatController.prototype.send)).toBe(HttpStatus.OK);
  });

  it('FR-002-14: DELETE responde 204 e delega a remoção', async () => {
    const { controller, service } = setup();
    expect(Reflect.getMetadata('__httpCode__', ChatController.prototype.remove)).toBe(HttpStatus.NO_CONTENT);
    await expect(controller.remove('abc')).resolves.toBeUndefined();
    expect(service.removeConversation).toHaveBeenCalledWith('abc');
  });

  it('FR-003-02: status delega ao serviço', async () => {
    const { controller } = setup();
    await expect(controller.status()).resolves.toEqual({ authenticated: true });
  });
});
