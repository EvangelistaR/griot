'use client';

import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Github,
  LoaderCircle,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import InstallButton from './install-button';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useI18n } from '../i18n';
import LanguageSelector from '../language-selector';
import MobileActionMenu from '../mobile-action-menu';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';
const MAX_PROMPT_LENGTH = 4000;

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface StreamEvent {
  type: 'delta' | 'done' | 'error';
  content?: string;
  message?: string;
}

export default function Home() {
  const { t } = useI18n();
  const suggestions = [
    {
      icon: '✦',
      title: t('suggestions.concept.title'),
      prompt: t('suggestions.concept.prompt'),
    },
    {
      icon: '⌘',
      title: t('suggestions.code.title'),
      prompt: t('suggestions.code.prompt'),
    },
    {
      icon: '↗',
      title: t('suggestions.ideas.title'),
      prompt: t('suggestions.ideas.prompt'),
    },
  ];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [copiedMessage, setCopiedMessage] = useState<string | null>(null);
  const conversationId = useRef('');
  const sending = useRef(false);
  const focusComposerAfterSend = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => controller.current?.abort();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!isSending && focusComposerAfterSend.current) {
      focusComposerAfterSend.current = false;
      textareaRef.current?.focus();
    }
  }, [isSending]);

  const sendMessage = useCallback(
    async (message: string) => {
      const trimmed = message.trim();
      if (!trimmed || sending.current) return;

      sending.current = true;
      if (!conversationId.current) {
        conversationId.current = crypto.randomUUID();
      }

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: trimmed,
      };
      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: '',
      };

      setMessages((current) => [...current, userMessage, assistantMessage]);
      setPrompt('');
      setIsSending(true);
      if (textareaRef.current) textareaRef.current.style.height = 'auto';

      const abortController = new AbortController();
      controller.current = abortController;

      try {
        const response = await fetch(`${API_URL}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            conversationId: conversationId.current,
            prompt: trimmed,
          }),
          signal: abortController.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(t('error.apiUnavailable'));
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let receivedDelta = false;

        const processEvent = (block: string) => {
          const dataLine = block.split('\n').find((line) => line.startsWith('data: '));
          if (!dataLine) return;
          const event = JSON.parse(dataLine.slice(6)) as StreamEvent;

          if (event.type === 'delta' && event.content) {
            receivedDelta = true;
            setMessages((current) =>
              current.map((item) =>
                item.id === assistantMessage.id
                  ? { ...item, content: item.content + event.content }
                  : item,
              ),
            );
          } else if (event.type === 'error') {
            throw new Error(event.message ?? t('error.generic'));
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          buffer += decoder.decode(value, { stream: !done });

          let boundary = buffer.indexOf('\n\n');
          while (boundary !== -1) {
            processEvent(buffer.slice(0, boundary));
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf('\n\n');
          }

          if (done) break;
        }

        if (buffer.trim()) processEvent(buffer);
        if (!receivedDelta) {
          throw new Error(t('error.empty'));
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          setMessages((current) =>
            current.map((item) =>
              item.id === assistantMessage.id
                ? {
                    ...item,
                    content: `${item.content}${item.content ? '\n\n' : ''}${t('message.interrupted')}`,
                  }
                : item,
            ),
          );
          return;
        }
        const messageText =
          error instanceof Error
            ? error.message
            : t('message.unexpectedError');
        setMessages((current) =>
          current.map((item) =>
            item.id === assistantMessage.id
              ? { ...item, content: `${t('message.couldNotRespond')} ${messageText}` }
              : item,
          ),
        );
      } finally {
        if (controller.current === abortController) {
          controller.current = null;
          sending.current = false;
          focusComposerAfterSend.current = true;
          setIsSending(false);
        }
      }
    },
    [t],
  );

  const startNewConversation = async () => {
    const currentId = conversationId.current;
    controller.current?.abort();
    controller.current = null;
    sending.current = false;
    conversationId.current = '';
    setMessages([]);
    setPrompt('');
    setIsSending(false);

    if (currentId) {
      try {
        const response = await fetch(`${API_URL}/chat/${currentId}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          setNotice(t('notice.deleteFailed'));
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setNotice(t('notice.deleteUnreachable'));
        }
      }
    }
    textareaRef.current?.focus();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(prompt);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(prompt);
    }
  };

  const copyMessage = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedMessage(message.id);
      window.setTimeout(() => setCopiedMessage(null), 1500);
    } catch {
      setNotice(t('notice.copyFailed'));
    }
  };

  const onPromptChange = (value: string) => {
    setPrompt(value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  const hasMessages = messages.length > 0;

  return (
    <main className="app-shell">
      <header className="topbar">
        {/* Full page load on purpose: resets the app state. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="brand" href="/" aria-label={t('brand.home')}>
          <span className="brand-mark"><Sparkles size={17} strokeWidth={2.2} /></span>
          <span>Griot</span>
        </a>

        <div className="topbar-right">
          <div className="privacy-pill">
            <ShieldCheck size={14} />
            <span>{t('topbar.session')}</span>
          </div>
          <LanguageSelector />
          <InstallButton />
          <button
            className="new-chat-button"
            onClick={startNewConversation}
            aria-label={t('topbar.newChat')}
          >
            <MessageCircle size={16} />
            <span>{t('topbar.newChat')}</span>
          </button>
          <MobileActionMenu onNewConversation={() => void startNewConversation()} />
        </div>
      </header>

      <section className={`chat-area ${hasMessages ? 'chat-area-active' : ''}`}>
        {!hasMessages ? (
          <div className="welcome">
            <div className="hero-mark"><Sparkles size={22} strokeWidth={1.8} /></div>
            <p className="eyebrow">{t('welcome.eyebrow')}</p>
            <h1>{t('welcome.titleBefore')} <span>{t('welcome.titleAccent')}</span></h1>
            <p className="welcome-description">
              {t('welcome.description')}
            </p>

            <ChatComposer
              prompt={prompt}
              isSending={isSending}
              textareaRef={textareaRef}
              onChange={onPromptChange}
              onKeyDown={handleKeyDown}
              onSubmit={handleSubmit}
            />

            <div className="suggestions">
              <p>{t('suggestions.heading')}</p>
              <div className="suggestion-list">
                {suggestions.map((suggestion) => (
                  <button
                    className="suggestion-card"
                    key={suggestion.title}
                    onClick={() => void sendMessage(suggestion.prompt)}
                  >
                    <span className="suggestion-icon">{suggestion.icon}</span>
                    <span>{suggestion.title}</span>
                    <ChevronDown size={15} className="suggestion-arrow" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="messages">
              {messages.map((message) => (
                <article
                  className={`message message-${message.role}`}
                  key={message.id}
                >
                  {message.role === 'user' ? (
                    <div className="user-bubble">{message.content}</div>
                  ) : (
                    <div className="assistant-message">
                      <div className="assistant-heading">
                        <span className="assistant-avatar"><Sparkles size={14} /></span>
                        <span>Griot</span>
                        <span className="powered-by">{t('message.author')}</span>
                      </div>
                      {message.content ? (
                        <>
                          <div className="markdown-content">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {message.content}
                            </ReactMarkdown>
                          </div>
                          {!isSending && (
                            <button
                              className="copy-button"
                              onClick={() => void copyMessage(message)}
                              aria-label={t('message.copy')}
                              title={t('message.copy')}
                            >
                              {copiedMessage === message.id ? (
                                <Check size={15} />
                              ) : (
                                <Copy size={15} />
                              )}
                            </button>
                          )}
                        </>
                      ) : (
                        <div className="thinking">
                          <span /><span /><span />
                          <span className="thinking-label">{t('message.thinking')}</span>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
              <div ref={bottomRef} />
            </div>
            <div className="composer-dock">
              <ChatComposer
                prompt={prompt}
                isSending={isSending}
                textareaRef={textareaRef}
                onChange={onPromptChange}
                onKeyDown={handleKeyDown}
                onSubmit={handleSubmit}
              />
            </div>
          </>
        )}
      </section>

      <footer className="footer-note">
        <Github size={13} />
        <span>{t('footer.accuracy')}</span>
        <span className="footer-dot">·</span>
        <span>{t('footer.noSearch')}</span>
      </footer>
      {notice && <p className="session-notice" role="status">{notice}</p>}
      {isSending && (
        <div className="sending-indicator" aria-live="polite">
          <LoaderCircle size={14} className="spin" />
          <span>{t('stream.generating')}</span>
          <button onClick={() => controller.current?.abort()} aria-label={t('stream.stop')}>
            <X size={14} />
          </button>
        </div>
      )}
    </main>
  );
}

interface ChatComposerProps {
  prompt: string;
  isSending: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function ChatComposer({
  prompt,
  isSending,
  textareaRef,
  onChange,
  onKeyDown,
  onSubmit,
}: ChatComposerProps) {
  const { t } = useI18n();
  const remaining = MAX_PROMPT_LENGTH - prompt.length;

  return (
    <form className="composer" onSubmit={onSubmit}>
      <textarea
        ref={textareaRef}
        value={prompt}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={t('composer.placeholder')}
        rows={1}
        maxLength={MAX_PROMPT_LENGTH}
        aria-label={t('composer.label')}
        disabled={isSending}
      />
      <div className="composer-bottom">
        <span className={`character-count ${remaining < 300 ? 'character-count-low' : ''}`}>
          {prompt.length > 0 ? t('composer.characters', { count: remaining }) : t('composer.lineBreakHint')}
        </span>
        <button
          className="send-button"
          type="submit"
          disabled={!prompt.trim() || isSending}
          aria-label={t('composer.send')}
        >
          <ArrowUp size={18} strokeWidth={2.3} />
        </button>
      </div>
    </form>
  );
}
