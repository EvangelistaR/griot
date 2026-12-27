import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SseStream, mockFetch, sse } from '../../test/sse';

vi.mock('./globals.css', () => ({}));
import Home from './page';

/**
 * Integração UI ↔ API: um servidor falso reproduz o contrato da Spec 001
 * (validação, limite de turnos, "ocupado", DELETE idempotente) e a página real conversa com ele.
 */
function fakeApi() {
  const turns = new Map<string, number>();
  const pending: SseStream[] = [];
  const answers: string[][] = [];
  const api = mockFetch((call) => {
    const id = call.body?.conversationId as string | undefined;
    if (call.method === 'DELETE') {
      turns.delete(call.url.split('/').pop()!);
      return new Response(null, { status: 204 });
    }
    if (!id || !/^[a-zA-Z0-9_-]{16,64}$/.test(id) || !call.body.prompt || call.body.prompt.length > 4000) {
      return new Response('{"statusCode":400}', { status: 400 });
    }
    const used = turns.get(id) ?? 0;
    if (used >= 20) {
      return new Response(sse({ type: 'error', message: 'Esta conversa chegou ao limite de 20 perguntas. Inicie uma nova conversa.' }), { status: 200 });
    }
    const stream = new SseStream();
    stream.bindAbort(call.signal);
    pending.push(stream);
    const parts = answers.shift() ?? [`Resposta para: ${call.body.prompt}`];
    queueMicrotask(async () => {
      for (const part of parts) {
        if (stream.closed) return;
        stream.delta(part);
        await new Promise((r) => setTimeout(r, 1));
      }
      if (!stream.closed) {
        turns.set(id, used + 1);
        stream.done();
      }
    });
    return stream.response();
  });
  return { ...api, turns, pending, answers };
}

const ta = () => screen.getByLabelText('Sua mensagem') as HTMLTextAreaElement;
async function say(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(ta(), text);
  await user.keyboard('{Enter}');
}
const newChat = () => fireEvent.click(screen.getAllByRole('button', { name: 'Nova conversa' })[0]);

describe('Integração — fluxos completos', () => {
  it('conversa de dois turnos: mesma conversa no servidor, respostas em streaming e cópia habilitada', async () => {
    const api = fakeApi();
    api.answers.push(['Olá', ', tudo ', 'bem?'], ['Claro!']);
    const user = userEvent.setup();
    render(<Home />);

    await say(user, 'Oi');
    expect(await screen.findByText('Olá, tudo bem?')).toBeInTheDocument();
    await waitFor(() => expect(ta()).toBeEnabled());
    await say(user, 'Pode ajudar?');
    expect(await screen.findByText('Claro!')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByLabelText('Copiar resposta')).toHaveLength(2));

    expect(api.chats().map((c) => c.body.prompt)).toEqual(['Oi', 'Pode ajudar?']);
    expect(new Set(api.chats().map((c) => c.body.conversationId)).size).toBe(1);
    expect([...api.turns.values()]).toEqual([2]);
    expect(document.querySelectorAll('.message-user')).toHaveLength(2);
    expect(document.querySelectorAll('.message-assistant')).toHaveLength(2);
  });

  it('interromper no meio e continuar a conversa com o mesmo id', async () => {
    const api = fakeApi();
    api.answers.push(Array.from({ length: 200 }, (_, i) => `p${i} `));
    const user = userEvent.setup();
    render(<Home />);
    await say(user, 'longa');
    await user.click(await screen.findByLabelText('Parar resposta'));
    expect(await screen.findByText('Resposta interrompida.')).toBeInTheDocument();
    await waitFor(() => expect(ta()).toBeEnabled());
    expect(api.turns.size).toBe(0); // turno abortado não consome o orçamento

    await say(user, 'curta');
    expect(await screen.findByText('Resposta para: curta')).toBeInTheDocument();
    expect(api.chats()[0].body.conversationId).toBe(api.chats()[1].body.conversationId);
  });

  it('Nova conversa no meio da resposta: servidor recebe o DELETE e o próximo envio usa outra conversa', async () => {
    const api = fakeApi();
    api.answers.push(Array.from({ length: 200 }, (_, i) => `p${i} `));
    const user = userEvent.setup();
    render(<Home />);
    await say(user, 'primeira');
    await screen.findByText('Gerando resposta');
    const oldId = api.chats()[0].body.conversationId;

    newChat();
    await waitFor(() => expect(api.deletes()).toHaveLength(1));
    expect(api.deletes()[0].url.endsWith(`/chat/${oldId}`)).toBe(true);
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();

    await say(user, 'segunda');
    expect(await screen.findByText('Resposta para: segunda')).toBeInTheDocument();
    expect(api.chats()[1].body.conversationId).not.toBe(oldId);
    expect(screen.queryByText(/^p\d+/)).not.toBeInTheDocument();
  });

  it('limite de 20 perguntas: a 21ª aparece como falha com a mensagem do servidor; Nova conversa recomeça', async () => {
    const api = fakeApi();
    const user = userEvent.setup();
    render(<Home />);
    for (let i = 1; i <= 20; i++) {
      await say(user, `pergunta ${i}`);
      await screen.findByText(`Resposta para: pergunta ${i}`);
      await waitFor(() => expect(ta()).toBeEnabled());
    }
    await say(user, 'pergunta 21');
    expect(
      await screen.findByText(/Esta conversa chegou ao limite de 20 perguntas\. Inicie uma nova conversa\./),
    ).toBeInTheDocument();
    await waitFor(() => expect(ta()).toBeEnabled());

    newChat();
    await screen.findByRole('heading', { level: 1 });
    await say(user, 'recomeço');
    expect(await screen.findByText('Resposta para: recomeço')).toBeInTheDocument();
    expect(api.deletes()).toHaveLength(1);
  }, 30000);

  it('falha seguida de nova tentativa: o servidor volta e a conversa continua', async () => {
    let up = false;
    const api = mockFetch(() =>
      up
        ? new Response(sse({ type: 'delta', content: 'voltou' }) + sse({ type: 'done' }), { status: 200 })
        : new Response('x', { status: 503 }),
    );
    const user = userEvent.setup();
    render(<Home />);
    await say(user, 'tentativa 1');
    expect(await screen.findByText(/A API não está disponível/)).toBeInTheDocument();
    await waitFor(() => expect(ta()).toBeEnabled());
    up = true;
    await say(user, 'tentativa 2');
    expect(await screen.findByText('voltou')).toBeInTheDocument();
    expect(api.chats()).toHaveLength(2);
  });

  it('o corpo enviado respeita o contrato da API (somente conversationId e prompt)', async () => {
    const api = fakeApi();
    const user = userEvent.setup();
    render(<Home />);
    await say(user, 'contrato');
    await screen.findByText('Resposta para: contrato');
    const body = api.chats()[0].body;
    expect(Object.keys(body).sort()).toEqual(['conversationId', 'prompt']);
    expect(body.conversationId).toMatch(/^[a-zA-Z0-9_-]{16,64}$/);
    const call = api.fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[0]).toMatch(/\/api\/chat$/);
    expect((call[1].headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('cliques repetidos na mesma sugestão resultam em uma única requisição', async () => {
    const api = fakeApi();
    render(<Home />);
    const card = screen.getByRole('button', { name: /Explique um conceito/ });
    fireEvent.click(card);
    fireEvent.click(card);
    await screen.findByText(/Resposta para: Explique de forma simples/);
    expect(api.chats()).toHaveLength(1);
    await act(async () => undefined);
  });
});
