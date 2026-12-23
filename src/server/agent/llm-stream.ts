import { LlmError, type LlmReply, type ToolCall } from './llm';

/** A stream that sends nothing for this long is stuck; the call is given up. */
const IDLE_MS = 30_000;

function readWithin(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  ms: number,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  let timer: ReturnType<typeof setTimeout>;
  const idle = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('idle')), ms);
  });
  return Promise.race([reader.read(), idle]).finally(() => clearTimeout(timer));
}

/** One decoded line of a provider's `data:` stream, as far as the agent reads it. */
type Chunk = {
  choices?: {
    delta?: {
      content?: string | null;
      tool_calls?: (Record<string, unknown> & {
        index?: number;
        id?: string;
        function?: { name?: string; arguments?: string };
      })[];
    };
  }[];
};

/**
 * Reads an OpenAI-compatible `stream: true` answer to the end and returns what a plain answer
 * would have held. `onText` gets each piece of the reply as it arrives; tool calls are only
 * handed back whole, since half a call is no use to anyone.
 */
export async function readCompletionStream(
  body: ReadableStream<Uint8Array>,
  onText: (delta: string) => void,
): Promise<LlmReply> {
  const decoder = new TextDecoder();
  const reader = body.getReader();
  let content = '';
  let buffer = '';
  const calls: (Record<string, unknown> & { function: { name: string; arguments: string } })[] = [];

  const take = (line: string) => {
    if (!line.startsWith('data:')) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return;
    let chunk: Chunk;
    try {
      chunk = JSON.parse(payload) as Chunk;
    } catch {
      return;
    }
    const delta = chunk.choices?.[0]?.delta;
    if (!delta) return;

    if (delta.content) {
      content += delta.content;
      onText(delta.content);
    }
    for (const part of delta.tool_calls ?? []) {
      // A call carries its index; one that does not is a new call if it has an id, else a
      // continuation of the last one. Some providers number every parallel call 0, so a
      // different id is a new call whatever the index says.
      let at = part.index ?? (part.id ? calls.length : Math.max(calls.length - 1, 0));
      const known = calls[at]?.id;
      if (part.id && typeof known === 'string' && known !== part.id) at = calls.length;
      const current = (calls[at] ??= { function: { name: '', arguments: '' } });
      const { function: fn, index: _index, ...rest } = part;
      void _index;
      Object.assign(current, rest);
      if (fn?.name) current.function.name += fn.name;
      if (fn?.arguments) current.function.arguments += fn.arguments;
    }
  };

  try {
    for (;;) {
      const { done, value } = await readWithin(reader, IDLE_MS);
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        take(buffer.slice(0, newline).trim());
        buffer = buffer.slice(newline + 1);
      }
    }
    take(buffer.trim());
  } catch {
    throw new LlmError('The AI assistant stopped answering. Try again.', 502);
  }

  const toolCalls: ToolCall[] = calls
    .filter((call) => call.function.name)
    .map((call, index) => ({
      ...call,
      // Some compatible providers omit the id; the follow-up `tool` message needs one.
      id: typeof call.id === 'string' && call.id ? call.id : `call_${Date.now()}_${index}`,
      type: 'function' as const,
      function: { ...call.function, arguments: call.function.arguments || '{}' },
    }));

  if (!content && toolCalls.length === 0) {
    throw new LlmError('The AI assistant returned an empty answer.', 502);
  }
  return { content: content || null, toolCalls };
}
