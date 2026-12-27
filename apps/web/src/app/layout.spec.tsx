import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./globals.css', () => ({}));
import RootLayout, { metadata } from './layout';

describe('Spec 004 — documento (layout)', () => {
  it('FR-004-01: título e descrição em pt-BR', () => {
    expect(metadata.title).toBe('Griot — uma conversa inteligente');
    expect(metadata.description).toBe('Converse com uma IA com tecnologia GitHub Copilot.');
  });

  it('FR-004-01: idioma do documento é pt-BR', () => {
    const html = renderToStaticMarkup(<RootLayout><p>x</p></RootLayout>);
    expect(html).toContain('lang="pt-BR"');
    expect(html).toContain('<body><p>x</p></body>');
  });
});

describe('Spec 008 — tema', () => {
  const css = readFileSync(join(__dirname, 'globals.css'), 'utf8');

  it('somente tema claro: sem prefers-color-scheme: dark', () => {
    expect(css).not.toMatch(/prefers-color-scheme:\s*dark/);
  });

  it('FR-005-05: cor de atenção do contador é #ba7555', () => {
    expect(css.toLowerCase()).toContain('#ba7555');
  });

  it('NFR-007-02: links de resposta usam #6559d0', () => {
    expect(css.toLowerCase()).toContain('#6559d0');
  });
});
