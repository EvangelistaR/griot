'use client';

import { EllipsisVertical, MessageCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import InstallButton from './app/install-button';
import LanguageSelector from './language-selector';
import { useI18n } from './i18n';

interface MobileActionMenuProps {
  onNewConversation: () => void;
}

export default function MobileActionMenu({
  onNewConversation,
}: MobileActionMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLButtonElement>('button')?.focus();

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const closeMenu = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="mobile-action-menu">
      <button
        ref={triggerRef}
        type="button"
        className="mobile-menu-trigger"
        onClick={() => setOpen((current) => !current)}
        aria-label={t('menu.open')}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <EllipsisVertical size={20} />
      </button>

      {open && (
        <>
          <button
            type="button"
            className="mobile-menu-backdrop"
            aria-label={t('menu.closeSidebar')}
            onClick={closeMenu}
          />
          <div
            ref={panelRef}
            className="mobile-menu-panel"
            role="dialog"
            aria-label={t('menu.title')}
            aria-modal="true"
          >
            <div className="mobile-menu-header">
              <strong>{t('menu.title')}</strong>
              <button
                type="button"
                className="mobile-menu-close"
                onClick={closeMenu}
                aria-label={t('menu.close')}
              >
                <X size={18} />
              </button>
            </div>

            <div className="mobile-menu-items">
              <button
                type="button"
                className="mobile-menu-item"
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  onNewConversation();
                }}
              >
                <MessageCircle size={18} />
                <span>{t('topbar.newChat')}</span>
              </button>
              <LanguageSelector />
              <InstallButton />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
