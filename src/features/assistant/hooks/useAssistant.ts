'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { agentEndpoints } from '@/services/endpoints/agent';
import { queryKeys } from '@/constants/query-keys';
import type { AgentChatPayload } from '@/types';

import { sendWithRetry } from '../utils/chat-retry';
import { createTypewriter, type Typewriter } from '../utils/typewriter';

const HISTORY_KEY = ['agent', 'history'] as const;

/**
 * The stored conversation. Loaded once per visit; the chat keeps it in sync after that, in its own
 * state — not in this cache. So the cache is dropped as soon as the chat unmounts (`gcTime: 0`):
 * kept, it would hand the next visit the conversation as it was at the first load, minus every
 * message sent since.
 */
export function useAgentHistory() {
  return useQuery({
    queryKey: HISTORY_KEY,
    queryFn: async () => (await agentEndpoints.history()).data.data?.items ?? [],
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

/**
 * One assistant turn. Not cached: every send is a fresh question.
 *
 * When the assistant is busy or unreachable the same message is sent again on its own, a few
 * times, with a growing wait. `stop` cancels the request in flight (and the server's model call
 * with it) or the wait between tries. `retrying` says which try is next, for the status line.
 */
export function useAgentChat() {
  const controller = useRef<AbortController | null>(null);
  const [retrying, setRetrying] = useState<{ attempt: number; max: number } | null>(null);
  // The reply as far as it is showing: the model's pieces arrive in bursts, so they are fed
  // through a typewriter that reveals them smoothly. Empty before the first piece and after the end.
  const [streamingText, setStreamingText] = useState('');
  const typewriter = useRef<Typewriter | null>(null);
  const writer = () =>
    (typewriter.current ??= createTypewriter(
      setStreamingText,
      typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    ));
  useEffect(() => () => typewriter.current?.dispose(), []);

  const mutation = useMutation({
    mutationFn: async (payload: AgentChatPayload) => {
      const abort = new AbortController();
      controller.current = abort;
      try {
        const items = await sendWithRetry(
          (signal) => {
            // A retry starts the answer over, so what an earlier try had written goes.
            writer().reset();
            return agentEndpoints.chatStream(payload, signal, {
              onText: (delta) => writer().push(delta),
              onReset: () => writer().reset(),
            });
          },
          abort.signal,
          (attempt, max) => {
            // What the failed try had written goes now, not when the next one starts.
            writer().reset();
            setRetrying({ attempt, max });
          },
        );
        // The model may be done before the text is: let it finish showing, so the stored
        // message does not replace it with a jump.
        await writer().drained(abort.signal);
        return items;
      } finally {
        controller.current = null;
        setRetrying(null);
        writer().reset();
      }
    },
  });

  const stop = useCallback(() => controller.current?.abort(), []);

  return { ...mutation, stop, retrying, streamingText };
}

/** Confirm or dismiss a proposal; a confirm refreshes everything a task shows on. */
export function useDecideProposal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      proposalId,
      decision,
    }: {
      proposalId: string;
      decision: 'confirm' | 'dismiss';
    }) => {
      const data = (await agentEndpoints.decide(proposalId, decision)).data.data;
      if (!data) throw new Error('Empty response');
      return data;
    },
    onSuccess: (result, { decision }) => {
      if (decision !== 'confirm' || result.state !== 'done') return;
      // The assistant now writes tasks, their sessions and habits; anything
      // drawn from those is stale after a confirm.
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: queryKeys.scheduleBlocks.all });
      qc.invalidateQueries({ queryKey: ['habits'] });
      qc.invalidateQueries({ queryKey: ['habit-logs'] });
      qc.invalidateQueries({ queryKey: ['notes'] });
      qc.invalidateQueries({ queryKey: queryKeys.events.all });
      qc.invalidateQueries({ queryKey: queryKeys.quests.all });
      qc.invalidateQueries({ queryKey: ['calendar-day'] });
      qc.invalidateQueries({ queryKey: queryKeys.calendar.all });
      qc.invalidateQueries({ queryKey: queryKeys.profile.all });
    },
  });
}

export function useClearAgentChat() {
  return useMutation({
    mutationFn: async () => {
      await agentEndpoints.clear();
    },
  });
}
