import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  CopilotClient,
  RuntimeConnection,
  type CopilotSession,
} from '@microsoft/copilot-sdk';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Response } from 'express';
import { ChatRequestDto } from './chat.dto';

const MAX_TURNS_PER_CONVERSATION = 20;
const MAX_ACTIVE_CONVERSATIONS = 25;
const DEFAULT_MODEL_PREFERENCE = 'auto';

interface Conversation {
  session: CopilotSession;
  turns: number;
  busy: boolean;
  discardWhenIdle?: boolean;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private readonly conversations = new Map<string, Conversation>();
  private readonly creatingConversations = new Map<
    string,
    Promise<Conversation>
  >();
  private client: CopilotClient | undefined;
  private clientStarting: Promise<CopilotClient> | undefined;

  async getCopilotStatus() {
    const client = await this.getClient();
    const [authentication, models] = await Promise.all([
      client.getAuthStatus(),
      client.listModels(),
    ]);
    const preferredModel =
      process.env.COPILOT_MODEL?.trim() || DEFAULT_MODEL_PREFERENCE;
    const selectedModel =
      preferredModel === 'auto' || models.length === 0
        ? 'auto'
        : models.some(({ id }) => id === preferredModel)
          ? preferredModel
          : null;

    return {
      authenticated: authentication.isAuthenticated,
      authType: authentication.authType ?? null,
      modelIds: models.map(({ id }) => id),
      selectedModel,
    };
  }

  async streamReply(body: ChatRequestDto, response: Response): Promise<void> {
    const prompt = body.prompt.trim();
    if (!prompt) {
      this.writeEvent(response, { type: 'error', message: 'Digite uma mensagem para continuar.' });
      response.end();
      return;
    }

    let conversation: Conversation | undefined;
    let unsubscribe: (() => void) | undefined;
    let clientDisconnected = false;
    const abortWhenDisconnected = () => {
      if (!response.writableFinished && conversation?.busy) {
        clientDisconnected = true;
        void conversation.session.abort().catch((error: unknown) => {
          this.logger.error('Falha ao cancelar a resposta do Copilot.', error);
        });
      }
    };

    try {
      conversation = await this.getConversation(body.conversationId);
      if (response.destroyed) {
        if (this.conversations.get(body.conversationId) === conversation) {
          this.conversations.delete(body.conversationId);
        }
        await this.disposeSession(conversation.session);
        return;
      }
      if (conversation.busy) {
        this.writeEvent(response, {
          type: 'error',
          message: 'Aguarde a resposta atual antes de enviar outra mensagem.',
        });
        return;
      }
      if (conversation.turns >= MAX_TURNS_PER_CONVERSATION) {
        this.writeEvent(response, {
          type: 'error',
          message: 'Esta conversa chegou ao limite de 20 perguntas. Inicie uma nova conversa.',
        });
        return;
      }

      conversation.busy = true;
      unsubscribe = conversation.session.on('assistant.message_delta', (event) => {
        if (!event.agentId && !response.destroyed) {
          this.writeEvent(response, {
            type: 'delta',
            content: event.data.deltaContent,
          });
        }
      });

      const answerPromise = conversation.session.sendAndWait({ prompt }, 120_000);
      response.once('close', abortWhenDisconnected);
      if (response.destroyed) {
        abortWhenDisconnected();
      }
      const answer = await answerPromise;

      if (!answer?.data.content) {
        throw new ServiceUnavailableException('O Copilot não retornou uma resposta.');
      }

      conversation.turns += 1;
      this.writeEvent(response, { type: 'done' });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const missingGitHubLogin = /not signed in/i.test(message);
      const unavailableModel = /Model ".*" is not available/.test(message);
      const serverAtCapacity = message.startsWith('O servidor está ocupado.');
      const configuredModelUnavailable = message.startsWith(
        'O modelo configurado não está disponível.',
      );
      let userMessage =
        'Não foi possível obter uma resposta do GitHub Copilot. Verifique sua autenticação e tente novamente.';
      if (missingGitHubLogin) {
        userMessage =
          'O container da API não encontrou uma sessão GitHub. Rode o login do gh neste diretório, reinicie a API e tente novamente.';
      } else if (unavailableModel || configuredModelUnavailable) {
        userMessage =
          'O modelo configurado não está disponível. Consulte /api/chat/status para ver os modelos liberados para esta conta.';
      } else if (serverAtCapacity) {
        userMessage =
          'O servidor está ocupado. Tente novamente em alguns instantes.';
      }
      if (!clientDisconnected) {
        this.logger.error(`Falha ao consultar o GitHub Copilot: ${message}`);
      }
      if (!clientDisconnected && !response.destroyed) {
        this.writeEvent(response, {
          type: 'error',
          message: userMessage,
        });
      }
    } finally {
      response.off('close', abortWhenDisconnected);
      unsubscribe?.();
      if (conversation) {
        conversation.busy = false;
        if (conversation.discardWhenIdle) {
          if (this.conversations.get(body.conversationId) === conversation) {
            this.conversations.delete(body.conversationId);
          }
          await this.disposeSession(conversation.session);
        }
      }
      if (!response.destroyed) {
        response.end();
      }
    }
  }

  async removeConversation(conversationId: string): Promise<void> {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) {
      return;
    }
    if (conversation.busy) {
      conversation.discardWhenIdle = true;
      await conversation.session.abort();
      return;
    }
    this.conversations.delete(conversationId);
    await this.disposeSession(conversation.session);
  }

  async onModuleDestroy(): Promise<void> {
    const conversations = [...this.conversations.values()];
    this.conversations.clear();
    const results = await Promise.allSettled(
      conversations.map(({ session }) => this.disposeSession(session)),
    );
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error('Falha ao encerrar uma sessão do Copilot.', result.reason);
      }
    }
    if (this.client) {
      const errors = await this.client.stop();
      for (const error of errors) {
        this.logger.error('Falha ao encerrar o cliente Copilot.', error);
      }
    }
  }

  private async getConversation(conversationId: string): Promise<Conversation> {
    const existing = this.conversations.get(conversationId);
    if (existing) {
      return existing;
    }

    const creating = this.creatingConversations.get(conversationId);
    if (creating) {
      return creating;
    }

    const creation = this.createConversation();
    this.creatingConversations.set(conversationId, creation);
    try {
      const conversation = await creation;
      this.conversations.set(conversationId, conversation);
      return conversation;
    } finally {
      this.creatingConversations.delete(conversationId);
    }
  }

  private async createConversation(): Promise<Conversation> {
    const client = await this.getClient();
    const preferredModel =
      process.env.COPILOT_MODEL?.trim() || DEFAULT_MODEL_PREFERENCE;
    const models =
      preferredModel === 'auto' ? [] : await client.listModels();
    const selectedModel =
      preferredModel === 'auto'
        ? 'auto'
        : models.find(({ id }) => id === preferredModel)?.id;
    if (!selectedModel && models.length === 0) {
      this.logger.warn(
        `Nenhum modelo específico listado; usando Auto no lugar de "${preferredModel}".`,
      );
    } else if (!selectedModel) {
      throw new ServiceUnavailableException(
        `O modelo configurado não está disponível. Modelos liberados: ${models.map(({ id }) => id).join(', ')}.`,
      );
    }

    await this.evictOldestConversation();
    const session = await client.createSession({
      model: selectedModel ?? 'auto',
      tools: { availableTools: [] },
      events: { streaming: true },
      systemMessage: {
        mode: 'append',
        content:
          'Responda no idioma usado pela pessoa. Seja direto e conciso; aprofunde apenas quando solicitado. Este chat não tem acesso a pesquisas na web em tempo real.',
      },
    });

    return { session, turns: 0, busy: false };
  }

  private async getClient(): Promise<CopilotClient> {
    if (this.client) {
      return this.client;
    }
    if (!this.clientStarting) {
      this.clientStarting = this.startClient();
    }
    try {
      this.client = await this.clientStarting;
      return this.client;
    } finally {
      this.clientStarting = undefined;
    }
  }

  private async startClient(): Promise<CopilotClient> {
    const client = new CopilotClient({
      mode: 'empty',
      runtime: RuntimeConnection.forDefault({
        baseDirectory:
          process.env.COPILOT_HOME ?? join(homedir(), '.copilot'),
      }),
      github: { useLoggedInUser: true },
      observability: { logLevel: 'error' },
    });
    try {
      await client.start();
      return client;
    } catch (error) {
      await client.stop();
      throw error;
    }
  }

  private async evictOldestConversation(): Promise<void> {
    if (
      this.conversations.size + this.creatingConversations.size <=
      MAX_ACTIVE_CONVERSATIONS
    ) {
      return;
    }

    const oldest = [...this.conversations.entries()].find(
      ([, conversation]) => !conversation.busy,
    );
    if (!oldest) {
      throw new ServiceUnavailableException(
        'O servidor está ocupado. Tente novamente em alguns instantes.',
      );
    }

    this.conversations.delete(oldest[0]);
    await this.disposeSession(oldest[1].session);
  }

  private async disposeSession(session: CopilotSession): Promise<void> {
    try {
      await session.disconnect();
    } catch (error) {
      this.logger.error('Falha ao desconectar uma sessão do Copilot.', error);
    }

    if (this.client) {
      try {
        await this.client.deleteSession(session.sessionId);
      } catch (error) {
        this.logger.error('Falha ao remover o histórico local do Copilot.', error);
      }
    }
  }

  private writeEvent(response: Response, data: Record<string, unknown>): void {
    if (!response.destroyed && !response.writableEnded) {
      response.write(`data: ${JSON.stringify(data)}\n\n`);
    }
  }
}
