export type SseEvent = { event: string; data: unknown };

/**
 * Reads a `text/event-stream` body and yields its events as they complete. An event is a block
 * of `event:` / `data:` lines ended by a blank line; `data` is parsed as JSON (left as the raw
 * text when it is not). Stops at the end of the stream, or when the reader is cancelled.
 */
export async function* readSse(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const parse = (block: string): SseEvent | null => {
    let event = 'message';
    const data: string[] = [];
    for (const raw of block.split('\n')) {
      const line = raw.replace(/\r$/, '');
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
    if (data.length === 0) return null;
    const text = data.join('\n');
    try {
      return { event, data: JSON.parse(text) };
    } catch {
      return { event, data: text };
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let gap: number;
      while ((gap = buffer.search(/\r?\n\r?\n/)) >= 0) {
        const parsed = parse(buffer.slice(0, gap));
        buffer = buffer.slice(gap).replace(/^\r?\n\r?\n/, '');
        if (parsed) yield parsed;
      }
    }
    const rest = parse(buffer);
    if (rest) yield rest;
  } finally {
    reader.cancel().catch(() => undefined);
  }
}
