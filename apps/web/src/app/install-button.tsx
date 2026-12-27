'use client';

import { Download, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type InstallMethod = 'native' | 'ios' | null;

function isStandalone(displayMode: MediaQueryList | undefined) {
  return (
    displayMode?.matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari() {
  const userAgent = navigator.userAgent;
  const isIos =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari =
    /Safari/i.test(userAgent) &&
    !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|Android/i.test(userAgent);

  return isIos && isSafari;
}

export default function InstallButton() {
  const { t } = useI18n();
  const [installMethod, setInstallMethod] = useState<InstallMethod>(() => {
    if (typeof window === 'undefined') return null;
    const displayMode = window.matchMedia?.('(display-mode: standalone)');
    if (isStandalone(displayMode)) return null;
    return isIosSafari() ? 'ios' : null;
  });
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [installError, setInstallError] = useState('');
  const installPrompt = useRef<InstallPromptEvent | null>(null);
  const installButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const displayMode = window.matchMedia?.('(display-mode: standalone)');

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (isStandalone(displayMode)) return;

      installPrompt.current = event as InstallPromptEvent;
      setInstallError('');
      setInstallMethod('native');
    };
    const handleAppInstalled = () => {
      installPrompt.current = null;
      setInstallMethod(null);
    };
    const handleDisplayModeChange = () => {
      if (isStandalone(displayMode)) {
        installPrompt.current = null;
        setInstallMethod(null);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    displayMode?.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      displayMode?.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  useEffect(() => {
    if (!instructionsOpen) return;

    const installTrigger = installButton.current;
    closeButton.current?.focus();

    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setInstructionsOpen(false);
        return;
      }

      if (event.key !== 'Tab' || !dialog.current) return;

      const focusable = dialog.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        event.preventDefault();
      } else if (!dialog.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      document.removeEventListener('keydown', handleDialogKeyDown);
      installTrigger?.focus();
    };
  }, [instructionsOpen]);

  const handleInstall = async () => {
    if (installMethod === 'ios') {
      setInstructionsOpen(true);
      return;
    }

    const promptEvent = installPrompt.current;
    if (!promptEvent) return;

    installPrompt.current = null;
    setInstallMethod(null);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch (error) {
      console.error('Unable to open the browser installation prompt.', error);
      setInstallError(t('install.error'));
    }
  };

  return (
    <>
      {installMethod && (
        <button
          ref={installButton}
          className="install-button"
          onClick={() => void handleInstall()}
          aria-label={t('install.cta')}
        >
          <Download size={16} />
          <span>{t('install.cta')}</span>
        </button>
      )}
      {installError && <p className="session-notice install-error" role="status">{installError}</p>}
      {instructionsOpen && typeof document !== 'undefined'
        ? createPortal(
            <div className="install-dialog-backdrop">
              <div
                ref={dialog}
                className="install-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="install-dialog-title"
                aria-describedby="install-dialog-instructions"
              >
                <div className="install-dialog-header">
                  <h2 id="install-dialog-title">{t('install.dialog.title')}</h2>
                  <button
                    ref={closeButton}
                    className="install-dialog-close"
                    onClick={() => setInstructionsOpen(false)}
                    aria-label={t('install.dialog.close')}
                  >
                    <X size={18} />
                  </button>
                </div>
                <p id="install-dialog-instructions">
                  {t('install.dialog.intro')}
                </p>
                <ol>
                  <li>{t('install.dialog.step1')}</li>
                  <li>{t('install.dialog.step2')}</li>
                  <li>{t('install.dialog.step3')}</li>
                </ol>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
