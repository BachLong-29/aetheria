import { chatCompletion, type ChatMessage, type LlmCall } from './llm';
import {
  TOOL_SPECS,
  isReadTool,
  isWriteTool,
  ASK_USER_TOOL,
  parseAskUser,
  proposeActions,
  runReadTool,
  type PendingAction,
} from './tools';
import { systemPrompt } from './prompt';

/** A tool-use turn that never settles is a bug or a loop; stop it. */
const MAX_STEPS = 8;
/** Chat history the client may send. Older turns are dropped, not summarised. */
export const MAX_HISTORY = 20;

export type AgentTurn = { role: 'user' | 'assistant'; content: string };

export type AgentResult = {
  reply: string;
  /** Writes the assistant wants to make. Nothing is saved until the user confirms. */
  pendingActions: PendingAction[];
  /** Quick replies for a question the assistant asked; picking one sends it as a message. */
  choices?: string[];
};

export async function runAgent(params: {
  history: AgentTurn[];
  userId: string;
  today: string;
  timezone: string;
  /** Swappable so the loop can be exercised without a network. */
  llm?: LlmCall;
  /** Fires when the client stopped waiting; the model call is cut short with it. */
  signal?: AbortSignal;
  /** Each piece of the reply as the model writes it. Without it the answer comes whole. */
  onText?: (delta: string) => void;
  /** The text streamed so far was a lead-in to tool calls, not the answer: drop it. */
  onReset?: () => void;
}): Promise<AgentResult> {
  const {
    history,
    userId,
    today,
    timezone,
    llm = chatCompletion,
    signal,
    onText,
    onReset,
  } = params;

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt(today, timezone) },
    ...history
      .slice(-MAX_HISTORY)
      .map((turn): ChatMessage => ({ role: turn.role, content: turn.content })),
  ];
  const pendingActions: PendingAction[] = [];

  for (let step = 0; step < MAX_STEPS; step++) {
    let streamed = false;
    const reply = await llm(
      messages,
      TOOL_SPECS,
      signal,
      onText &&
        ((delta) => {
          streamed = true;
          onText(delta);
        }),
    );

    if (reply.toolCalls.length === 0) {
      return { reply: reply.content?.trim() || 'Done.', pendingActions };
    }
    if (streamed) onReset?.();

    messages.push({ role: 'assistant', content: reply.content, tool_calls: reply.toolCalls });

    let asked: { question: string; choices: string[] } | null = null;

    for (const call of reply.toolCalls) {
      const { name, arguments: rawArguments } = call.function;
      let args: unknown = null;
      try {
        args = JSON.parse(rawArguments || '{}');
      } catch {
        args = null;
      }

      let result: unknown;
      if (args === null || typeof args !== 'object') {
        result = { error: 'Arguments were not valid JSON.' };
      } else if (name === ASK_USER_TOOL) {
        const question = parseAskUser(args);
        if ('error' in question) {
          result = question;
        } else {
          asked = asked ?? question;
          result = { status: 'asked', note: 'The user will answer; stop here.' };
        }
      } else if (isReadTool(name)) {
        result = await runReadTool(name, args, userId, { today, timezone });
      } else if (isWriteTool(name)) {
        const proposal = await proposeActions(name, args, userId, { today, timezone });
        if ('error' in proposal) {
          result = proposal;
        } else {
          pendingActions.push(...proposal.actions);
          result = proposal.note;
        }
      } else {
        result = { error: `Unknown tool: ${name}` };
      }

      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        name,
        content: JSON.stringify(result),
      });
    }

    // The model asked a question: the turn ends here and any change it had lined up is
    // dropped, so the user is never asked and shown a proposal at the same time.
    if (asked) {
      return { reply: asked.question, pendingActions: [], choices: asked.choices };
    }
  }

  // Out of steps. Rather than throw away what the tools already returned, ask once more
  // with no tools so the model answers from it.
  try {
    messages.push({
      role: 'user',
      content:
        'Stop calling tools. Answer now, briefly, using only what the tool results above already show. If something is still unknown, say so.',
    });
    let streamed = false;
    const wrapUp = await llm(
      messages,
      [],
      signal,
      onText &&
        ((delta) => {
          streamed = true;
          onText(delta);
        }),
    );
    const text = wrapUp.content?.trim();
    if (text) return { reply: text, pendingActions };
    if (streamed) onReset?.();
  } catch {
    // Fall through to the generic message. Whatever it had streamed is not the answer.
    onReset?.();
  }

  return {
    reply: 'I could not finish that request. Please try again with a simpler one.',
    pendingActions,
  };
}
