import { z } from 'zod';
import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { appendItems, loadItems, toTurns } from '@/server/agent/chat-store';
import { LlmError } from '@/server/agent/llm';
import { runAgent } from '@/server/agent/run-agent';
import { asyncHandler, errorResponse, successResponse, unauthorizedResponse } from '@/server';
import { validateBody } from '@/server/validate';

const bodySchema = z.object({
  /** What the user just said. The earlier turns come from the stored conversation. */
  message: z.string().trim().min(1).max(2000),
  /** The client's local `YYYY-MM-DD`, so "tomorrow" means the user's tomorrow. */
  today: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  timezone: z.string().max(64).optional(),
  /** Answer as a `text/event-stream`: the reply arrives piece by piece, then the stored items. */
  stream: z.boolean().optional(),
});

type Body = z.infer<typeof bodySchema>;

type TurnHooks = { onText?: (delta: string) => void; onReset?: () => void };

/** One turn, from the stored conversation to the saved items. Throws `LlmError` for a model failure. */
async function takeTurn(userId: string, data: Body, signal: AbortSignal, hooks: TurnHooks = {}) {
  const stored = await loadItems(userId);
  const result = await runAgent({
    history: [...toTurns(stored), { role: 'user', content: data.message }],
    userId,
    today: data.today ?? new Date().toISOString().slice(0, 10),
    timezone: data.timezone ?? 'UTC',
    signal,
    ...hooks,
  });

  // Stopped while the model was still answering: the client is gone and chose not to have
  // this turn, so it is not kept.
  if (signal.aborted) throw new LlmError('The request was cancelled.', 499);

  return appendItems(userId, [
    { kind: 'user', text: data.message },
    { kind: 'assistant', text: result.reply, choices: result.choices },
    ...(result.pendingActions.length > 0
      ? [{ kind: 'proposal' as const, actions: result.pendingActions, state: 'open' as const }]
      : []),
  ]);
}

/**
 * The same turn as server-sent events: `delta` {text} for each piece of the reply, `reset` when
 * what came so far was only a lead-in to a tool call, then `done` {items} — or `error`
 * {message, status}, because by then the 200 is already sent.
 */
function streamTurn(userId: string, data: Body, signal: AbortSignal): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, payload: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
          );
        } catch {
          // The client closed the stream; there is nobody to tell.
        }
      };
      try {
        const items = await takeTurn(userId, data, signal, {
          onText: (text) => send('delta', { text }),
          onReset: () => send('reset', {}),
        });
        send('done', { items });
      } catch (err) {
        if (err instanceof LlmError) {
          send('error', { message: err.message, status: err.status });
        } else {
          console.error('[agent] stream failed', err);
          send('error', { message: 'Something went wrong.', status: 500 });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      }
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      // Keeps a reverse proxy from holding the pieces back until the end.
      'X-Accel-Buffering': 'no',
    },
  });
}

// POST /api/v1/agent — one assistant turn. Reads run on their own; writes come back as a
// `proposal` item for the user to decide on via POST /api/v1/agent/execute. The turn is
// saved to the conversation only once the model has answered, so a failed request leaves
// nothing half-written and the client can simply send the same message again.
// With `stream: true` the reply is sent as server-sent events while the model writes it.
export const POST = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { data, error } = await validateBody(req, bodySchema);
  if (error) return error;

  await connectDB();

  if (data.stream) return streamTurn(user.sub, data, req.signal);

  try {
    return successResponse({ items: await takeTurn(user.sub, data, req.signal) });
  } catch (err) {
    if (err instanceof LlmError) return errorResponse(err.message, err.status);
    throw err;
  }
});
