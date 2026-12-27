'use client';

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

export type Language = 'pt-BR' | 'en';

const ptBR = {
  'brand.home': 'Griot, início',
  'topbar.session': 'Sessão local',
  'topbar.language': 'Idioma',
  'topbar.newChat': 'Nova conversa',
  'menu.open': 'Abrir menu',
  'menu.close': 'Fechar menu',
  'menu.closeSidebar': 'Fechar menu lateral',
  'menu.title': 'Menu',
  'install.cta': 'Instalar',
  'welcome.eyebrow': 'UMA IDEIA PODE COMEÇAR AQUI',
  'welcome.titleBefore': 'O que você quer',
  'welcome.titleAccent': 'descobrir?',
  'welcome.description': 'Pergunte, explore e crie. Uma conversa inteligente, com tecnologia GitHub Copilot.',
  'suggestions.heading': 'Para começar',
  'suggestions.concept.title': 'Explique um conceito',
  'suggestions.concept.prompt': 'Explique de forma simples como funciona a inteligência artificial.',
  'suggestions.code.title': 'Ajude com código',
  'suggestions.code.prompt': 'Me dê dicas para escrever código mais limpo e fácil de manter.',
  'suggestions.ideas.title': 'Organize minhas ideias',
  'suggestions.ideas.prompt': 'Ajude-me a organizar uma rotina de estudos para esta semana.',
  'composer.placeholder': 'Pergunte qualquer coisa...',
  'composer.label': 'Sua mensagem',
  'composer.send': 'Enviar mensagem',
  'composer.characters': '{{count}} caracteres',
  'composer.lineBreakHint': 'Shift + Enter para pular linha',
  'message.author': 'com GitHub Copilot',
  'message.copy': 'Copiar resposta',
  'message.thinking': 'Pensando',
  'message.interrupted': '*Resposta interrompida.*',
  'message.unexpectedError': 'Ocorreu um erro inesperado. Tente novamente.',
  'message.couldNotRespond': '**Não foi possível responder.**',
  'stream.generating': 'Gerando resposta',
  'stream.stop': 'Parar resposta',
  'footer.accuracy': 'As respostas podem conter imprecisões.',
  'footer.noSearch': 'Este chat não faz buscas na internet.',
  'error.apiUnavailable': 'A API não está disponível. Verifique se o servidor está em execução.',
  'error.generic': 'Não foi possível gerar uma resposta.',
  'error.empty': 'O Copilot não retornou uma resposta. Tente novamente.',
  'notice.deleteFailed': 'Não foi possível remover a sessão local anterior.',
  'notice.deleteUnreachable': 'Não foi possível conectar à API para remover a sessão anterior.',
  'notice.copyFailed': 'Não foi possível copiar a resposta para a área de transferência.',
  'install.error': 'Não foi possível iniciar a instalação. Tente novamente pelo navegador.',
  'install.dialog.title': 'Instale o Griot',
  'install.dialog.close': 'Fechar instruções de instalação',
  'install.dialog.intro': 'Para adicionar o Griot à tela inicial:',
  'install.dialog.step1': 'Toque em Compartilhar no Safari.',
  'install.dialog.step2': 'Escolha “Adicionar à Tela de Início”.',
  'install.dialog.step3': 'Toque em “Adicionar” para confirmar.',
  'document.title': 'Griot — uma conversa inteligente',
  'document.description': 'Converse com uma IA com tecnologia GitHub Copilot.',
} as const;

const en: Record<keyof typeof ptBR, string> = {
  'brand.home': 'Griot, home',
  'topbar.session': 'Local session',
  'topbar.language': 'Language',
  'topbar.newChat': 'New chat',
  'menu.open': 'Open menu',
  'menu.close': 'Close menu',
  'menu.closeSidebar': 'Close side menu',
  'menu.title': 'Menu',
  'install.cta': 'Install',
  'welcome.eyebrow': 'AN IDEA CAN START HERE',
  'welcome.titleBefore': 'What do you want',
  'welcome.titleAccent': 'to discover?',
  'welcome.description': 'Ask, explore and create. A smart conversation, powered by GitHub Copilot.',
  'suggestions.heading': 'To get started',
  'suggestions.concept.title': 'Explain a concept',
  'suggestions.concept.prompt': 'Explain in simple terms how artificial intelligence works.',
  'suggestions.code.title': 'Help with code',
  'suggestions.code.prompt': 'Give me tips for writing cleaner, more maintainable code.',
  'suggestions.ideas.title': 'Organize my ideas',
  'suggestions.ideas.prompt': 'Help me organize a study routine for this week.',
  'composer.placeholder': 'Ask anything...',
  'composer.label': 'Your message',
  'composer.send': 'Send message',
  'composer.characters': '{{count}} characters',
  'composer.lineBreakHint': 'Shift + Enter for a line break',
  'message.author': 'with GitHub Copilot',
  'message.copy': 'Copy answer',
  'message.thinking': 'Thinking',
  'message.interrupted': '*Answer interrupted.*',
  'message.unexpectedError': 'An unexpected error occurred. Please try again.',
  'message.couldNotRespond': '**Could not respond.**',
  'stream.generating': 'Generating response',
  'stream.stop': 'Stop response',
  'footer.accuracy': 'Answers may contain inaccuracies.',
  'footer.noSearch': 'This chat does not search the internet.',
  'error.apiUnavailable': 'The API is unavailable. Check that the server is running.',
  'error.generic': 'Could not generate a response.',
  'error.empty': 'Copilot did not return a response. Please try again.',
  'notice.deleteFailed': 'Could not remove the previous local session.',
  'notice.deleteUnreachable': 'Could not reach the API to remove the previous session.',
  'notice.copyFailed': 'Could not copy the answer to the clipboard.',
  'install.error': 'Could not start the installation. Please try again from the browser.',
  'install.dialog.title': 'Install Griot',
  'install.dialog.close': 'Close installation instructions',
  'install.dialog.intro': 'To add Griot to your home screen:',
  'install.dialog.step1': 'Tap Share in Safari.',
  'install.dialog.step2': 'Choose “Add to Home Screen”.',
  'install.dialog.step3': 'Tap “Add” to confirm.',
  'document.title': 'Griot — a smart conversation',
  'document.description': 'Chat with AI powered by GitHub Copilot.',
};

export const dictionaries = { 'pt-BR': ptBR, en } as const;

type DictionaryKey = keyof typeof ptBR;

export function dictionaryParity() {
  const ptKeys = Object.keys(ptBR).sort();
  const enKeys = Object.keys(en).sort();
  return ptKeys.join('\n') === enKeys.join('\n');
}

interface I18nContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: DictionaryKey, values?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function subscribeToLanguage(listener: () => void) {
  window.addEventListener('storage', listener);
  window.addEventListener('griot-language-change', listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('griot-language-change', listener);
  };
}

function getStoredLanguage(): Language {
  try {
    const stored = localStorage.getItem('griot.language');
    if (stored === 'pt-BR' || stored === 'en') return stored;
  } catch {
    // The preference remains session-only.
  }
  return 'pt-BR';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore<Language>(
    subscribeToLanguage,
    getStoredLanguage,
    (): Language => 'pt-BR',
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = dictionaries[language]['document.title'];
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute('content', dictionaries[language]['document.description']);
  }, [language]);

  const setLanguage = (nextLanguage: Language) => {
    try {
      localStorage.setItem('griot.language', nextLanguage);
    } catch {
      // Language switching still works for the current page.
    }
    window.dispatchEvent(new Event('griot-language-change'));
  };

  const dictionary: Record<DictionaryKey, string> = dictionaries[language];
  const value: I18nContextValue = {
    language,
    setLanguage,
    t: (key, values) => {
      let text: string = dictionary[key];
      if (values) {
        Object.entries(values).forEach(([name, value]) => {
          text = text.replace(`{{${name}}}`, String(value));
        });
      }
      return text;
    },
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (context) return context;

  const dictionary = dictionaries['pt-BR'];
  return {
    language: 'pt-BR' as Language,
    setLanguage: (_language: Language) => undefined,
    t: (key: DictionaryKey, values?: Record<string, string | number>) => {
      let text: string = dictionary[key];
      if (values) {
        Object.entries(values).forEach(([name, value]) => {
          text = text.replace(`{{${name}}}`, String(value));
        });
      }
      return text;
    },
  } satisfies I18nContextValue;
}
