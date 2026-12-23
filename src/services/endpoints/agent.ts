import { AxiosError, type AxiosResponse } from 'axios';

import { readSse } from '@/features/assistant/utils/sse';
import { apiClient } from '@/libs/axios';
import type { AgentChatItem, AgentChatPayload, AgentDecisionResult, ApiResponse } from '@/types';

/**
 * The assistant can take far longer than a normal call: the model may be retried or handed
 * to a fallback when the provider is busy, so a short client default would cut off an
 * answer that was about to arrive.
 */
const AGENT_TIMEOUT_MS = 60_000;

export type ChatStreamHandlers = {
  /** A piece of the reply, as the model writes it. */
  onText: (delta: string) => void;
  /** What came so far was only a lead-in to a tool call: drop it. */
  onReset: () => void;
};

/**
 * One turn as server-sent events. Goes through the same client as every other call, so a
 * stale token is refreshed the same way. A failure inside the stream becomes an `AxiosError`
 * with the status the server named, so the retry logic reads it like any other failed call.
 */
async function chatStream(
  payload: AgentChatPayload,
  signal: AbortSignal | undefined,
  { onText, onReset }: ChatStreamHandlers,
): Promise<AgentChatItem[]> {
  const res = await apiClient.post<ReadableStream<Uint8Array>>(
    '/agent',
    { ...payload, stream: true },
    {
      adapter: 'fetch',
      responseType: 'stream',
      // The turn can take as long as the model does; the stop button and the server's own
      // limits are what end it, not a clock that would cut a long answer in half.
      timeout: 0,
      signal,
      headers: { Accept: 'text/event-stream' },
    },
  );

  for await (const { event, data } of readSse(res.data)) {
    const body = data as {
      text?: string;
      items?: AgentChatItem[];
      message?: string;
      status?: number;
    };
    if (event === 'delta' && body.text) onText(body.text);
    else if (event === 'reset') onReset();
    else if (event === 'done') return body.items ?? [];
    else if (event === 'error') {
      const status = body.status ?? 502;
      throw new AxiosError(
        body.message ?? 'The assistant failed.',
        String(status),
        undefined,
        undefined,
        {
          status,
          data: { message: body.message },
        } as AxiosResponse,
      );
    }
  }
  // Closed with no `done`: the connection dropped mid-answer. The server may already have saved
  // the turn, so this is flagged like a client timeout and not sent again on its own.
  throw new AxiosError('The assistant stopped answering.', 'ECONNABORTED');
}

export const agentEndpoints = {
  chatStream,

  /** The stored conversation, oldest first. */
  history: () => apiClient.get<ApiResponse<{ items: AgentChatItem[] }>>('/agent/history'),

  /** One assistant turn. Returns the items it added: the user's message, the reply, any proposal. */
  chat: (payload: AgentChatPayload, signal?: AbortSignal) =>
    apiClient.post<ApiResponse<{ items: AgentChatItem[] }>>('/agent', payload, {
      timeout: AGENT_TIMEOUT_MS,
      signal,
    }),

  /** Confirms or dismisses a proposal. The server holds the actions; only the id travels. */
  decide: (proposalId: string, decision: 'confirm' | 'dismiss') =>
    apiClient.post<ApiResponse<AgentDecisionResult>>('/agent/execute', { proposalId, decision }),

  /** Starts over. */
  clear: () => apiClient.delete<ApiResponse<null>>('/agent/history'),
};
