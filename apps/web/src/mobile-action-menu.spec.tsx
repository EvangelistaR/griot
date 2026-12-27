import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MobileActionMenu from './mobile-action-menu';
import { I18nProvider } from './i18n';

describe('Mobile action menu', () => {
  it('opens the kebab sidebar and exposes grouped actions with icons', () => {
    render(
      <I18nProvider>
        <MobileActionMenu onNewConversation={vi.fn()} />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Nova conversa' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Idioma' })).toBeInTheDocument();
  });

  it('starts a new conversation from the grouped action', () => {
    const onNewConversation = vi.fn();
    render(
      <I18nProvider>
        <MobileActionMenu onNewConversation={onNewConversation} />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Nova conversa' }));
    expect(onNewConversation).toHaveBeenCalledOnce();
  });

  it('closes the sidebar with Escape and restores trigger focus', () => {
    render(
      <I18nProvider>
        <MobileActionMenu onNewConversation={vi.fn()} />
      </I18nProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Abrir menu' });
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
