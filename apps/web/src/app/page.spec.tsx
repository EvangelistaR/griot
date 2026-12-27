import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SseStream, mockFetch, sseResponse } from '../../test/sse';

vi.mock('./globals.css', () => ({}));
import Home from './page';

const SUGGESTIONS = [
  ['Explique um conceito', 'Explique de forma simples como funciona a inteligência artificial.'],
  ['Ajude com código', 'Me dê dicas para escrever código mais limpo e fácil de manter.'],
  ['Organize minhas ideias', 'Ajude-me a organizar uma rotina de estudos para esta semana.'],
];

const textarea = () => screen.getByLabelText('Sua mensagem') as HTMLTextAreaElement;
const sendButton = () => screen.getByLabelText('Enviar mensagem') as HTMLButtonElement;

function setup() {
  const user = userEvent.setup();
  const writeText = vi.fn(async (_: string) => undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return { user, writeText };
}

/** fetch com um stream controlado para a conversa. */
function streaming() {
  const streams: SseStream[] = [];
  const api = mockFetch((call) => {
    if (call.method === 'DELETE') return new Response(null, { status: 204 });
    const stream = new SseStream();
    stream.bindAbort(call.signal);
    streams.push(stream);
    return stream.response();
  });
  return { ...api, streams };
}

beforeEach(() => {
  vi.stubGlobal('crypto', { ...globalThis.crypto, randomUUID: (() => { let n = 0; return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`; })() });
});

async function send(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(textarea(), text);
  await user.keyboard('{Enter}');
}

describe('Spec 004 — página inicial', () => {
  it('FR-004-02: barra superior com marca, Sessão local e Nova conversa', () => {
    mockFetch();
    render(<Home />);
    const brand = screen.getByRole('link', { name: 'Griot, início' });
    expect(brand).toHaveAttribute('href', '/');
    expect(within(brand).getByText('Griot')).toBeInTheDocument();
    expect(screen.getByText('Sessão local')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Nova conversa/ }).length).toBeGreaterThanOrEqual(1);
  });

  it('FR-004-03 / NFR-004-01: textos do estado de boas-vindas e h1', () => {
    mockFetch();
    render(<Home />);
    expect(screen.getByText('UMA IDEIA PODE COMEÇAR AQUI')).toBeInTheDocument();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent('O que você quer descobrir?');
    expect(within(h1).getByText('descobrir?')).toBeInTheDocument();
    expect(
      screen.getByText('Pergunte, explore e crie. Uma conversa inteligente, com tecnologia GitHub Copilot.'),
    ).toBeInTheDocument();
    expect(textarea()).toHaveAttribute('placeholder', 'Pergunte qualquer coisa...');
    expect(screen.getByText('Para começar')).toBeInTheDocument();
  });

  it('FR-004-04: exatamente três sugestões, na ordem e com os títulos exatos', () => {
    mockFetch();
    render(<Home />);
    const cards = document.querySelectorAll('.suggestion-card');
    expect(cards).toHaveLength(3);
    SUGGESTIONS.forEach(([title], i) => expect(cards[i]).toHaveTextContent(title));
  });

  it.each(SUGGESTIONS)('FR-004-05: "%s" envia o prompt imediatamente (não só preenche a caixa)', async (title, prompt) => {
    const { chats } = mockFetch();
    render(<Home />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(title) }));

    expect(await screen.findByText(prompt)).toBeInTheDocument();
    await waitFor(() => expect(chats()).toHaveLength(1));
    expect(chats()[0].body.prompt).toBe(prompt);
    expect(chats()[0].body.conversationId).toMatch(/^[a-zA-Z0-9_-]{16,64}$/);
    // o estado de boas-vindas some (FR-004-10)
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByText('Para começar')).not.toBeInTheDocument();
  });

  it('FR-004-07: rodapé aparece nos estados de boas-vindas e de conversa', async () => {
    mockFetch();
    render(<Home />);
    const footer = () => document.querySelector('footer')!;
    expect(footer()).toHaveTextContent('As respostas podem conter imprecisões.');
    expect(footer()).toHaveTextContent('·');
    expect(footer()).toHaveTextContent('Este chat não faz buscas na internet.');
    expect(footer().querySelector('svg')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ajude com código/ }));
    await screen.findByText(SUGGESTIONS[1][1]);
    expect(footer()).toHaveTextContent('As respostas podem conter imprecisões.');
    expect(footer()).toHaveTextContent('Este chat não faz buscas na internet.');
  });

  it('NFR-004-02: o botão Nova conversa de ícone tem nome acessível', () => {
    mockFetch();
    render(<Home />);
    expect(screen.getAllByLabelText('Nova conversa').length).toBeGreaterThanOrEqual(1);
  });
});

describe('Spec 005 — compositor', () => {
  it('FR-005-04: dica quando vazio e contador de caracteres restantes quando há texto', async () => {
    mockFetch();
    const { user } = setup();
    render(<Home />);
    expect(screen.getByText('Shift + Enter para pular linha')).toBeInTheDocument();
    await user.type(textarea(), 'abc');
    expect(screen.getByText('3997 caracteres')).toBeInTheDocument();
    expect(screen.queryByText('Shift + Enter para pular linha')).not.toBeInTheDocument();
  });

  it('FR-005-03: maxLength de 4000', () => {
    mockFetch();
    render(<Home />);
    expect(textarea()).toHaveAttribute('maxLength', '4000');
  });

  it('FR-005-05: contador em atenção só abaixo de 300 restantes', () => {
    mockFetch();
    render(<Home />);
    fireEvent.change(textarea(), { target: { value: 'a'.repeat(3700) } });
    expect(screen.getByText('300 caracteres')).not.toHaveClass('character-count-low');
    fireEvent.change(textarea(), { target: { value: 'a'.repeat(3701) } });
    expect(screen.getByText('299 caracteres')).toHaveClass('character-count-low');
  });

  it('FR-005-06/11: Enter envia, esvazia e desabilita a caixa, mostra bolha e "Pensando"', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'Olá');

    expect(await screen.findByText('Olá')).toBeInTheDocument();
    expect(screen.getByText('Pensando')).toBeInTheDocument();
    await waitFor(() => expect(textarea()).toBeDisabled());
    expect(textarea()).toHaveValue('');
    expect(sendButton()).toBeDisabled();
    streams[0].done();
  });

  it('FR-005-06: Shift+Enter insere quebra e não envia', async () => {
    const { chats } = mockFetch();
    const { user } = setup();
    render(<Home />);
    await user.type(textarea(), 'linha 1{Shift>}{Enter}{/Shift}linha 2');
    expect(textarea()).toHaveValue('linha 1\nlinha 2');
    expect(chats()).toHaveLength(0);
  });

  it('FR-005-06: o botão enviar se comporta como Enter', async () => {
    const { chats } = mockFetch();
    const { user } = setup();
    render(<Home />);
    await user.type(textarea(), 'oi');
    await user.click(sendButton());
    await waitFor(() => expect(chats()).toHaveLength(1));
  });

  it('FR-005-07: o prompt enviado é aparado; quebras internas são preservadas', async () => {
    const { chats } = mockFetch();
    render(<Home />);
    fireEvent.change(textarea(), { target: { value: '  a\n\n b  ' } });
    fireEvent.keyDown(textarea(), { key: 'Enter' });
    await waitFor(() => expect(chats()).toHaveLength(1));
    expect(chats()[0].body.prompt).toBe('a\n\n b');
  });

  it.each([['só espaços', '   '], ['só quebras de linha', '\n\n']])('FR-005-07/08: %s não envia e o botão fica desabilitado', async (_n, value) => {
    const { chats } = mockFetch();
    render(<Home />);
    fireEvent.change(textarea(), { target: { value } });
    expect(sendButton()).toBeDisabled();
    fireEvent.keyDown(textarea(), { key: 'Enter' });
    fireEvent.submit(textarea().closest('form')!);
    expect(chats()).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('FR-005-08: botão desabilitado quando vazio e habilitado com texto', () => {
    mockFetch();
    render(<Home />);
    expect(sendButton()).toBeDisabled();
    fireEvent.change(textarea(), { target: { value: 'x' } });
    expect(sendButton()).toBeEnabled();
  });

  it('FR-005-10: duas tentativas no mesmo tick resultam em um único POST', async () => {
    const { chats } = streaming();
    render(<Home />);
    fireEvent.change(textarea(), { target: { value: 'oi' } });
    fireEvent.keyDown(textarea(), { key: 'Enter' });
    fireEvent.keyDown(textarea(), { key: 'Enter' });
    fireEvent.submit(textarea().closest('form')!);
    await waitFor(() => expect(chats()).toHaveLength(1));
    expect(screen.getAllByText('oi')).toHaveLength(1);
  });

  it('FR-005-09: durante a resposta, caixa e botão ficam desabilitados e voltam depois', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await waitFor(() => expect(textarea()).toBeDisabled());
    expect(sendButton()).toBeDisabled();
    await act(async () => streams[0].done());
    await waitFor(() => expect(textarea()).toBeEnabled());
  });

  it('FR-005-12: restores focus to the textarea after the response completes', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await act(async () => {
      streams[0].delta('resposta');
      streams[0].done();
    });
    await waitFor(() => expect(textarea()).toBeEnabled());
    await waitFor(() => expect(document.activeElement).toBe(textarea()));
  });

  it('FR-005-14: o compositor persiste entre o estado de boas-vindas e a conversa', async () => {
    mockFetch();
    const { user } = setup();
    render(<Home />);
    expect(document.querySelector('.composer-dock')).toBeNull();
    await send(user, 'oi');
    await screen.findByText('oi');
    expect(document.querySelector('.composer-dock .composer')).toBeTruthy();
  });
});

describe('Spec 006 — experiência de streaming', () => {
  it('FR-006-03: acrescenta cada delta à mensagem assim que chega', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await screen.findByText('Pensando');

    await act(async () => streams[0].delta('Olá'));
    expect(screen.queryByText('Pensando')).not.toBeInTheDocument();
    expect(await screen.findByText('Olá')).toBeInTheDocument();
    await act(async () => streams[0].delta(', mundo'));
    expect(await screen.findByText('Olá, mundo')).toBeInTheDocument();
    await act(async () => streams[0].delta('!'));
    expect(await screen.findByText('Olá, mundo!')).toBeInTheDocument();
    await act(async () => streams[0].done());
  });

  it('FR-006-02: evento dividido entre dois chunks é interpretado uma vez', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    const event = 'data: {"type":"delta","content":"parte inteira"}\n\n';
    await act(async () => streams[0].push(event.slice(0, 20)));
    expect(screen.getByText('Pensando')).toBeInTheDocument();
    await act(async () => streams[0].push(event.slice(20, event.length - 1)));
    await act(async () => streams[0].push('\n'));
    expect(await screen.findByText('parte inteira')).toBeInTheDocument();
    await act(async () => streams[0].done());
  });

  it('FR-006-02: vários eventos em um único chunk são todos processados', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await act(async () =>
      streams[0].push(
        'data: {"type":"delta","content":"a"}\n\ndata: {"type":"delta","content":"b"}\n\ndata: {"type":"done"}\n\n',
      ),
    );
    await act(async () => streams[0].close());
    expect(await screen.findByText('ab')).toBeInTheDocument();
  });

  it('FR-006-02: evento final sem terminador é processado no fim do stream', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await act(async () => {
      streams[0].push('data: {"type":"delta","content":"sem terminador"}');
      streams[0].close();
    });
    expect(await screen.findByText('sem terminador')).toBeInTheDocument();
  });

  it('FR-006-03: delta com conteúdo vazio não conta como resposta', async () => {
    mockFetch(() => sseResponse([{ type: 'delta', content: '' }, { type: 'done' }]));
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    expect(await screen.findByText(/O Copilot não retornou uma resposta\. Tente novamente\./)).toBeInTheDocument();
  });

  it('FR-006-05: "Pensando" com três pontos antes do primeiro delta', async () => {
    streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    const thinking = await screen.findByText('Pensando');
    expect(thinking.parentElement!.querySelectorAll('span:not(.thinking-label)')).toHaveLength(3);
  });

  it('FR-006-06: indicador "Gerando resposta" (aria-live polite) com botão Parar, some ao fim', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    expect(screen.queryByText('Gerando resposta')).not.toBeInTheDocument();
    await send(user, 'oi');
    const indicator = (await screen.findByText('Gerando resposta')).closest('[aria-live]')!;
    expect(indicator).toHaveAttribute('aria-live', 'polite');
    expect(within(indicator as HTMLElement).getByLabelText('Parar resposta')).toBeInTheDocument();
    await act(async () => {
      streams[0].delta('x');
      streams[0].done();
    });
    await waitFor(() => expect(screen.queryByText('Gerando resposta')).not.toBeInTheDocument());
  });

  it('FR-006-07: Parar aborta, mantém o texto parcial + "Resposta interrompida." e libera o compositor', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await act(async () => streams[0].delta('parcial'));
    await screen.findByText('parcial');

    await user.click(screen.getByLabelText('Parar resposta'));
    expect(streams[0].signal?.aborted).toBe(true);
    expect(await screen.findByText('Resposta interrompida.')).toBeInTheDocument();
    expect(screen.getByText('parcial')).toBeInTheDocument();
    expect(screen.queryByText('Gerando resposta')).not.toBeInTheDocument();
    await waitFor(() => expect(textarea()).toBeEnabled());
  });

  it('FR-006-07: Parar sem conteúdo mostra apenas "Resposta interrompida."', async () => {
    streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await user.click(await screen.findByLabelText('Parar resposta'));
    const text = await screen.findByText('Resposta interrompida.');
    expect(text.closest('.markdown-content')).toHaveTextContent(/^Resposta interrompida\.$/);
  });

  it('FR-006-08: cada resposta tem avatar, "Griot" e "com GitHub Copilot"', async () => {
    mockFetch();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    const heading = (await screen.findByText('com GitHub Copilot')).closest('.assistant-heading')!;
    expect(heading).toHaveTextContent('Griot');
    expect(heading.querySelector('.assistant-avatar svg')).toBeTruthy();
  });

  describe('FR-006-09 / FR-006-10: falhas', () => {
    it('evento error: o conteúdo é substituído (parcial descartado)', async () => {
      mockFetch(() =>
        sseResponse([
          { type: 'delta', content: 'parcial' },
          { type: 'error', message: 'Limite atingido' },
        ]),
      );
      const { user } = setup();
      render(<Home />);
      await send(user, 'oi');
      const failure = await screen.findByText(/Limite atingido/);
      expect(failure.closest('.markdown-content')).toHaveTextContent('Não foi possível responder. Limite atingido');
      expect(within(failure.closest('.markdown-content') as HTMLElement).getByText('Não foi possível responder.').tagName).toBe('STRONG');
      expect(screen.queryByText('parcial')).not.toBeInTheDocument();
    });

    it('evento error sem mensagem usa o texto padrão', async () => {
      mockFetch(() => sseResponse([{ type: 'error' }]));
      const { user } = setup();
      render(<Home />);
      await send(user, 'oi');
      expect(await screen.findByText(/Não foi possível gerar uma resposta\./)).toBeInTheDocument();
    });

    it.each([
      ['HTTP 500', () => new Response('x', { status: 500 })],
      ['HTTP 400 (known gap: mesma cópia de "API indisponível")', () => new Response('{}', { status: 400 })],
      ['corpo ausente', () => new Response(null, { status: 200 })],
    ])('%s → "A API não está disponível…"', async (_n, make) => {
      mockFetch(make);
      const { user } = setup();
      render(<Home />);
      await send(user, 'oi');
      expect(
        await screen.findByText(/A API não está disponível\. Verifique se o servidor está em execução\./),
      ).toBeInTheDocument();
      expect(screen.getByText('Não foi possível responder.')).toBeInTheDocument();
      await waitFor(() => expect(textarea()).toBeEnabled()); // o app continua utilizável
    });

    it('erro de rede mostra a mensagem do erro', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
      const { user } = setup();
      render(<Home />);
      await send(user, 'oi');
      expect(await screen.findByText(/Failed to fetch/)).toBeInTheDocument();
    });

    it('valor lançado que não é Error usa o texto inesperado', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => { throw 'boom'; }));
      const { user } = setup();
      render(<Home />);
      await send(user, 'oi');
      expect(await screen.findByText(/Ocorreu um erro inesperado\. Tente novamente\./)).toBeInTheDocument();
    });

    it('stream só com done → "O Copilot não retornou uma resposta."', async () => {
      mockFetch(() => sseResponse([{ type: 'done' }]));
      const { user } = setup();
      render(<Home />);
      await send(user, 'oi');
      expect(await screen.findByText(/O Copilot não retornou uma resposta\. Tente novamente\./)).toBeInTheDocument();
    });

    it('depois de uma falha é possível enviar novamente na mesma conversa', async () => {
      let n = 0;
      const { chats } = mockFetch(() =>
        n++ === 0 ? new Response('x', { status: 503 }) : sseResponse([{ type: 'delta', content: 'agora foi' }, { type: 'done' }]),
      );
      const { user } = setup();
      render(<Home />);
      await send(user, 'primeira');
      await screen.findByText(/A API não está disponível/);
      await waitFor(() => expect(textarea()).toBeEnabled());
      await send(user, 'segunda');
      expect(await screen.findByText('agora foi')).toBeInTheDocument();
      expect(chats()[0].body.conversationId).toBe(chats()[1].body.conversationId);
    });
  });

  it('FR-006-11: rola até a última mensagem a cada atualização', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    const scroll = Element.prototype.scrollIntoView as ReturnType<typeof vi.fn>;
    scroll.mockClear();
    await act(async () => streams[0].delta('x'));
    await waitFor(() => expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth' }));
    await act(async () => streams[0].done());
  });

  it('FR-006-13: desmontar a página aborta a requisição ativa', async () => {
    const { streams } = streaming();
    const { user } = setup();
    const { unmount } = render(<Home />);
    await send(user, 'oi');
    await waitFor(() => expect(streams).toHaveLength(1));
    unmount();
    expect(streams[0].signal?.aborted).toBe(true);
  });

  it('FR-006-15: avisos aparecem como role="status"', async () => {
    mockFetch(() => new Response(null, { status: 500 }));
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi'); // cria uma conversa
    await screen.findByText(/A API não está disponível/);
    fireEvent.click(screen.getAllByRole('button', { name: 'Nova conversa' })[0]);
    expect(await screen.findByRole('status')).toHaveTextContent('Não foi possível remover a sessão local anterior.');
  });

  it('FR-006-14: a interface não acrescenta citações ou links por conta própria', async () => {
    mockFetch(() => sseResponse([{ type: 'delta', content: 'Resposta simples' }, { type: 'done' }]));
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await screen.findByText('Resposta simples');
    expect(document.querySelector('.messages a')).toBeNull();
  });
});

describe('Spec 007 — formatação e cópia', () => {
  const answer = (markdown: string) => mockFetch(() => sseResponse([{ type: 'delta', content: markdown }, { type: 'done' }]));

  it('FR-007-01/02: Markdown GFM renderiza título, lista, tabela real, código e negrito', async () => {
    answer('## Título\n\n- um\n- dois\n\n**forte**\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js\nconst x = 1;\n```\n\n~~riscado~~');
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    const content = await waitFor(() => {
      const el = document.querySelector('.markdown-content');
      if (!el?.querySelector('table')) throw new Error('aguardando');
      return el as HTMLElement;
    });
    expect(within(content).getByRole('heading', { level: 2, name: 'Título' })).toBeInTheDocument();
    expect(within(content).getAllByRole('listitem')).toHaveLength(2);
    expect(within(content).getByRole('table')).toBeInTheDocument();
    expect(content.querySelector('pre code')).toHaveTextContent('const x = 1;');
    expect(content.querySelector('strong')).toHaveTextContent('forte');
    expect(content.querySelector('del')).toHaveTextContent('riscado');
  });

  it('FR-007-03: HTML bruto não é injetado como DOM', async () => {
    answer('Antes <script>window.__pwned = 1</script> <img src=x onerror="window.__pwned=1"> depois');
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await waitFor(() => expect(document.querySelector('.markdown-content')).toBeTruthy());
    expect(document.querySelector('.markdown-content script')).toBeNull();
    expect(document.querySelector('.markdown-content img')).toBeNull();
    expect((window as any).__pwned).toBeUndefined();
  });

  it('FR-007-04: Markdown parcial durante o streaming não quebra e o final reflete o texto completo', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    for (const part of ['**ne', 'grito', '** e `cód', 'igo`\n\n', '```js\nlet a', ' = 1;\n```']) {
      await act(async () => streams[0].delta(part));
    }
    await act(async () => streams[0].done());
    const content = await waitFor(() => {
      const el = document.querySelector('.markdown-content') as HTMLElement;
      if (!el.querySelector('pre code')?.textContent?.includes('let a = 1;')) throw new Error('aguardando');
      return el;
    });
    expect(content.querySelector('strong')).toHaveTextContent('negrito');
    expect(content.querySelector('p code')).toHaveTextContent('código');
    expect(content.querySelector('pre code')).toHaveTextContent('let a = 1;');
  });

  it('FR-007-05 / acceptance 3: mensagem do usuário é texto literal, sem Markdown/HTML, com quebras preservadas', async () => {
    mockFetch();
    render(<Home />);
    fireEvent.change(textarea(), { target: { value: '**negrito**\nlinha 2 <b>x</b>' } });
    fireEvent.keyDown(textarea(), { key: 'Enter' });
    const bubble = await waitFor(() => {
      const el = document.querySelector('.user-bubble') as HTMLElement;
      if (!el) throw new Error('aguardando');
      return el;
    });
    expect(bubble.textContent).toBe('**negrito**\nlinha 2 <b>x</b>');
    expect(bubble.querySelector('strong, b')).toBeNull();
  });

  it('FR-007-06: erros usam o pipeline de Markdown (prefixo em negrito)', async () => {
    mockFetch(() => sseResponse([{ type: 'error', message: 'falhou' }]));
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await screen.findByText(/falhou/);
    expect(document.querySelector('.markdown-content strong')).toHaveTextContent('Não foi possível responder.');
  });

  it('FR-007-10/11/15: botão Copiar só aparece quando não há resposta em andamento; usuário não tem controles', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await act(async () => streams[0].delta('texto'));
    await screen.findByText('texto');
    expect(screen.queryByLabelText('Copiar resposta')).not.toBeInTheDocument();

    await act(async () => streams[0].done());
    const button = await screen.findByLabelText('Copiar resposta');
    expect(button).toHaveAttribute('title', 'Copiar resposta');
    expect(screen.getAllByLabelText('Copiar resposta')).toHaveLength(1);
    expect(document.querySelector('.message-user button')).toBeNull();
  });

  it('FR-007-12/13: copia o Markdown cru e troca o ícone por 1,5 s', async () => {
    answer('**cru** _fonte_');
    const { user, writeText } = setup();
    render(<Home />);
    await send(user, 'oi');
    const button = await screen.findByLabelText('Copiar resposta');
    expect(button.querySelector('svg')).toHaveClass('lucide-copy');

    vi.useFakeTimers({ shouldAdvanceTime: false });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(writeText).toHaveBeenCalledWith('**cru** _fonte_');
    expect(button.querySelector('svg')).toHaveClass('lucide-check');

    await act(async () => {
      vi.advanceTimersByTime(1499);
    });
    expect(button.querySelector('svg')).toHaveClass('lucide-check');
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(button.querySelector('svg')).toHaveClass('lucide-copy');
  });

  it('FR-007-13: o ícone de check aparece apenas na mensagem copiada', async () => {
    let n = 0;
    mockFetch(() => sseResponse([{ type: 'delta', content: `resposta ${++n}` }, { type: 'done' }]));
    const { user } = setup();
    render(<Home />);
    await send(user, 'um');
    await screen.findByText('resposta 1');
    await waitFor(() => expect(textarea()).toBeEnabled());
    await send(user, 'dois');
    await screen.findByText('resposta 2');
    await waitFor(() => expect(screen.getAllByLabelText('Copiar resposta')).toHaveLength(2));

    const [first, second] = screen.getAllByLabelText('Copiar resposta');
    await act(async () => {
      fireEvent.click(second);
    });
    expect(second.querySelector('svg')).toHaveClass('lucide-check');
    expect(first.querySelector('svg')).toHaveClass('lucide-copy');
  });

  it('FR-007-14: falha do clipboard mostra o aviso e não altera a conversa', async () => {
    answer('conteúdo');
    const { user } = setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => { throw new DOMException('negado', 'NotAllowedError'); }) },
      configurable: true,
    });
    render(<Home />);
    await send(user, 'oi');
    const button = await screen.findByLabelText('Copiar resposta');
    await act(async () => {
      fireEvent.click(button);
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Não foi possível copiar a resposta para a área de transferência.',
    );
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
    expect(button.querySelector('svg')).toHaveClass('lucide-copy');
  });

  it('FR-007-14: clipboard indisponível também gera o aviso', async () => {
    answer('conteúdo');
    const { user } = setup();
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    render(<Home />);
    await send(user, 'oi');
    await act(async () => {
      fireEvent.click(await screen.findByLabelText('Copiar resposta'));
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Não foi possível copiar');
  });

  it('edge: mensagens de falha também podem ser copiadas', async () => {
    mockFetch(() => sseResponse([{ type: 'error', message: 'X' }]));
    const { user, writeText } = setup();
    render(<Home />);
    await send(user, 'oi');
    await act(async () => {
      fireEvent.click(await screen.findByLabelText('Copiar resposta'));
    });
    expect(writeText).toHaveBeenCalledWith('**Não foi possível responder.** X');
  });

  it('edge: resposta vazia ("Pensando") não tem botão de copiar', async () => {
    streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await screen.findByText('Pensando');
    expect(screen.queryByLabelText('Copiar resposta')).not.toBeInTheDocument();
  });
});

describe('Spec 002 — ciclo de vida (cliente)', () => {
  it('FR-002-01: gera um id (UUID) no primeiro envio e o reutiliza nos seguintes', async () => {
    const { chats } = mockFetch();
    const { user } = setup();
    render(<Home />);
    await send(user, 'um');
    await waitFor(() => expect(textarea()).toBeEnabled());
    await send(user, 'dois');
    await waitFor(() => expect(chats()).toHaveLength(2));
    expect(chats()[0].body.conversationId).toBe(chats()[1].body.conversationId);
    expect(chats().map((c) => c.body.prompt)).toEqual(['um', 'dois']);
    expect(chats()[0].url).toMatch(/\/chat$/);
  });

  it('FR-002-02: nada é gravado em localStorage, sessionStorage ou cookies', async () => {
    mockFetch();
    const { user } = setup();
    render(<Home />);
    await send(user, 'segredo');
    await screen.findByText('segredo');
    await waitFor(() => expect(textarea()).toBeEnabled());
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });

  it('FR-002-02: uma nova montagem (recarregar) volta ao estado de boas-vindas', async () => {
    mockFetch();
    const { user } = setup();
    const first = render(<Home />);
    await send(user, 'oi');
    await screen.findByText('oi');
    first.unmount();
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('oi')).not.toBeInTheDocument();
  });

  it('FR-002-03/04/07: Nova conversa aborta, apaga a sessão no servidor, limpa tudo e usa novo id', async () => {
    const { streams, chats, deletes } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'primeira');
    await act(async () => streams[0].delta('parcial'));
    await screen.findByText('parcial');
    const oldId = chats()[0].body.conversationId;

    await user.click(screen.getAllByRole('button', { name: 'Nova conversa' })[0]);
    expect(streams[0].signal?.aborted).toBe(true);
    await waitFor(() => expect(deletes()).toHaveLength(1));
    expect(deletes()[0].url).toMatch(new RegExp(`/chat/${oldId}$`));
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('parcial')).not.toBeInTheDocument();
    expect(textarea()).toHaveValue('');
    expect(textarea()).toBeEnabled();
    expect(screen.queryByText('Gerando resposta')).not.toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toBe(textarea()));

    await send(user, 'segunda');
    await waitFor(() => expect(chats()).toHaveLength(2));
    expect(chats()[1].body.conversationId).not.toBe(oldId);
  });

  it('FR-002-03: Nova conversa limpa também o texto já digitado no compositor', async () => {
    mockFetch();
    const { user } = setup();
    render(<Home />);
    await user.type(textarea(), 'rascunho');
    await user.click(screen.getAllByRole('button', { name: 'Nova conversa' })[0]);
    expect(textarea()).toHaveValue('');
  });

  it('FR-002-06: sem conversa anterior, Nova conversa não faz nenhuma requisição', async () => {
    const { calls } = mockFetch();
    render(<Home />);
    fireEvent.click(screen.getAllByRole('button', { name: /Nova conversa/ })[0]);
    await new Promise((r) => setTimeout(r, 10));
    expect(calls).toHaveLength(0);
  });

  it('FR-002-05: DELETE não-2xx mostra o aviso e não bloqueia a nova conversa', async () => {
    const { chats } = mockFetch((call) =>
      call.method === 'DELETE' ? new Response('x', { status: 500 }) : sseResponse([{ type: 'delta', content: 'ok' }, { type: 'done' }]),
    );
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await screen.findByText('ok');
    await waitFor(() => expect(textarea()).toBeEnabled());
    fireEvent.click(screen.getAllByRole('button', { name: /Nova conversa/ })[0]);
    expect(await screen.findByRole('status')).toHaveTextContent('Não foi possível remover a sessão local anterior.');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    await send(user, 'de novo');
    await waitFor(() => expect(chats()).toHaveLength(2));
  });

  it('FR-002-05: falha de conexão no DELETE mostra o aviso de conexão', async () => {
    let first = true;
    const { fn } = mockFetch();
    fn.mockImplementation(async (_url: string, init: RequestInit = {}) => {
      if (init.method === 'DELETE') throw new TypeError('offline');
      if (first) {
        first = false;
        return sseResponse([{ type: 'delta', content: 'ok' }, { type: 'done' }]);
      }
      return sseResponse([{ type: 'delta', content: 'ok' }, { type: 'done' }]);
    });
    const { user } = setup();
    render(<Home />);
    await send(user, 'oi');
    await screen.findByText('ok');
    await waitFor(() => expect(textarea()).toBeEnabled());
    fireEvent.click(screen.getAllByRole('button', { name: /Nova conversa/ })[0]);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Não foi possível conectar à API para remover a sessão anterior.',
    );
    expect(textarea()).toBeEnabled();
  });

  it('FR-002-03: um callback tardio da requisição abortada não reseta o envio da nova', async () => {
    const { streams } = streaming();
    const { user } = setup();
    render(<Home />);
    await send(user, 'velha');
    await screen.findByText('velha');
    await user.click(screen.getAllByRole('button', { name: 'Nova conversa' })[0]);
    await screen.findByRole('heading', { level: 1 });

    await send(user, 'nova');
    await waitFor(() => expect(streams).toHaveLength(2));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(screen.getByText('Gerando resposta')).toBeInTheDocument();
    expect(textarea()).toBeDisabled();
    await act(async () => streams[1].done());
  });
});
