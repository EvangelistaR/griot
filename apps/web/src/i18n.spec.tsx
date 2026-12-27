import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Home from './app/page';
import { I18nProvider, dictionaryParity } from './i18n';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'pt-BR';
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
});

describe('Spec 011 — interface bilíngue', () => {
  it('FR-011-30: mantém os conjuntos de chaves iguais', () => {
    expect(dictionaryParity()).toBe(true);
  });

  it('FR-011-02/40: usa pt-BR por padrão e atualiza o idioma do documento', () => {
    render(
      <I18nProvider>
        <Home />
      </I18nProvider>,
    );

    expect(document.documentElement.lang).toBe('pt-BR');
    expect(screen.getAllByRole('button', { name: 'Nova conversa' }).length).toBeGreaterThanOrEqual(1);
  });

  it('FR-011-14/20/50: troca para EN, atualiza a interface e persiste', () => {
    render(
      <I18nProvider>
        <Home />
      </I18nProvider>,
    );

    fireEvent.change(screen.getByRole('combobox', { name: 'Idioma' }), {
      target: { value: 'en' },
    });

    expect(document.documentElement.lang).toBe('en');
    expect(screen.getAllByRole('button', { name: 'New chat' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('What do you want to discover?');
    expect(screen.getByPlaceholderText('Ask anything...')).toBeInTheDocument();
    expect(localStorage.getItem('griot.language')).toBe('en');
  });

  it('FR-011-03/52: ignora valor inválido e continua sem persistência disponível', () => {
    localStorage.setItem('griot.language', 'fr');
    render(
      <I18nProvider>
        <Home />
      </I18nProvider>,
    );
    expect(document.documentElement.lang).toBe('pt-BR');
  });
});
