import { ValidationPipe } from '@nestjs/common';
import { ChatRequestDto } from './chat.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  transform: true,
  forbidNonWhitelisted: true,
});
const meta = { type: 'body' as const, metatype: ChatRequestDto };
const valid = { conversationId: 'a'.repeat(16), prompt: 'Olá' };
const accepts = (body: unknown) => pipe.transform(body, meta);

describe('Spec 001 — validação do ChatRequestDto', () => {
  describe('FR-001-02: conversationId', () => {
    it.each([
      ['16 caracteres', 'a'.repeat(16)],
      ['64 caracteres', 'a'.repeat(64)],
      ['UUID', '3f9c1e0a-7b2d-4c55-9a10-0d5e6f7a8b9c'],
      ['com _ e -', 'abc_DEF-123_ghi-456'],
    ])('aceita %s', async (_n, conversationId) => {
      await expect(accepts({ ...valid, conversationId })).resolves.toBeDefined();
    });

    it.each([
      ['curto demais (15)', 'a'.repeat(15)],
      ['longo demais (65)', 'a'.repeat(65)],
      ['"short"', 'short'],
      ['caractere inválido', 'a'.repeat(15) + '!'],
      ['espaço', 'a'.repeat(15) + ' '],
      ['barra', 'a'.repeat(15) + '/'],
      ['vazio', ''],
    ])('rejeita %s', async (_n, conversationId) => {
      await expect(accepts({ ...valid, conversationId })).rejects.toMatchObject({ status: 400 });
    });

    it('rejeita ausente ou não-string', async () => {
      await expect(accepts({ prompt: 'x' })).rejects.toMatchObject({ status: 400 });
      await expect(accepts({ ...valid, conversationId: Number.MAX_SAFE_INTEGER })).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('FR-001-03: prompt', () => {
    it.each([
      ['1 caractere', 'a'],
      ['4000 caracteres', 'a'.repeat(4000)],
      ['só espaços (passa no DTO; o serviço trata)', '   '],
    ])('aceita %s', async (_n, prompt) => {
      await expect(accepts({ ...valid, prompt })).resolves.toBeDefined();
    });

    it.each([
      ['vazio', ''],
      ['4001 caracteres', 'a'.repeat(4001)],
      ['número', 42],
      ['null', null],
    ])('rejeita %s', async (_n, prompt) => {
      await expect(accepts({ ...valid, prompt })).rejects.toMatchObject({ status: 400 });
    });

    it('rejeita ausente', async () => {
      await expect(accepts({ conversationId: valid.conversationId })).rejects.toMatchObject({ status: 400 });
    });
  });

  it('FR-001-04: rejeita propriedades desconhecidas', async () => {
    await expect(accepts({ ...valid, extra: 'x' })).rejects.toMatchObject({ status: 400 });
  });
});
