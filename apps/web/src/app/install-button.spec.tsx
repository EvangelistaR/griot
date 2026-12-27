import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import InstallButton from './install-button';

afterEach(() => {
  vi.unstubAllGlobals();
});

function createInstallPromptEvent() {
  const prompt = vi.fn(async () => undefined);
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  };
  Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
  });
  return { event, prompt };
}

function dispatchInstallPrompt(event: Event) {
  act(() => {
    window.dispatchEvent(event);
  });
}

describe('Spec 009 — installation control', () => {
  it('does not show an install control when the browser offers no installation flow', () => {
    render(<InstallButton />);
    expect(screen.queryByRole('button', { name: 'Instalar' })).not.toBeInTheDocument();
  });

  it('opens the native prompt only after a click and hides after installation', async () => {
    const { event, prompt } = createInstallPromptEvent();
    render(<InstallButton />);
    dispatchInstallPrompt(event);

    expect(event.defaultPrevented).toBe(true);
    expect(prompt).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole('button', { name: 'Instalar' }));
    await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
    expect(screen.queryByRole('button', { name: 'Instalar' })).not.toBeInTheDocument();

    const nextPrompt = createInstallPromptEvent();
    act(() => {
      window.dispatchEvent(nextPrompt.event);
    });
    expect(await screen.findByRole('button', { name: 'Instalar' })).toBeInTheDocument();
    act(() => window.dispatchEvent(new Event('appinstalled')));
    expect(screen.queryByRole('button', { name: 'Instalar' })).not.toBeInTheDocument();
  });

  it('shows an accessible iOS installation dialog with trapped and restored focus', async () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 0,
      standalone: false,
    });
    render(<InstallButton />);

    const install = await screen.findByRole('button', { name: 'Instalar' });
    fireEvent.click(install);
    const dialog = screen.getByRole('dialog', { name: 'Instale o Griot' });
    const close = screen.getByRole('button', { name: 'Fechar instruções de instalação' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveTextContent('Compartilhar');
    expect(dialog).toHaveTextContent('Adicionar à Tela de Início');
    await waitFor(() => expect(close).toHaveFocus());

    const tab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    close.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(close).toHaveFocus();

    fireEvent.keyDown(close, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(install).toHaveFocus();

    fireEvent.click(install);
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar instruções de instalação' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(install).toHaveFocus();
  });

  it('hides the install control when running as a standalone app', () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 0,
      standalone: true,
    });
    render(<InstallButton />);
    expect(screen.queryByRole('button', { name: 'Instalar' })).not.toBeInTheDocument();
  });
});
