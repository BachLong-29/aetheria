import { readSse, type SseEvent } from './sse';

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
      controller.close();
    },
  });
}

async function collect(body: ReadableStream<Uint8Array>): Promise<SseEvent[]> {
  const out: SseEvent[] = [];
  for await (const e of readSse(body)) out.push(e);
  return out;
}

describe('readSse', () => {
  it('yields each event with its JSON data', async () => {
    const events = await collect(
      streamOf('event: delta\ndata: {"text":"Hi"}\n\nevent: done\ndata: {"items":[]}\n\n'),
    );
    expect(events).toEqual([
      { event: 'delta', data: { text: 'Hi' } },
      { event: 'done', data: { items: [] } },
    ]);
  });

  it('puts together an event split across chunks, even mid-line', async () => {
    const events = await collect(
      streamOf('event: del', 'ta\ndata: {"te', 'xt":"a"}\n', '\nevent: reset\ndata: {}\n\n'),
    );
    expect(events.map((e) => e.event)).toEqual(['delta', 'reset']);
    expect(events[0]?.data).toEqual({ text: 'a' });
  });

  it('keeps multi-byte characters that arrive in two chunks', async () => {
    const bytes = new TextEncoder().encode('event: delta\ndata: {"text":"đ"}\n\n');
    const cut = bytes.indexOf(0xc4) + 1;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, cut));
        c.enqueue(bytes.slice(cut));
        c.close();
      },
    });
    expect((await collect(body))[0]?.data).toEqual({ text: 'đ' });
  });

  it('reads CRLF line endings and a last event with no blank line after it', async () => {
    const events = await collect(
      streamOf('event: delta\r\ndata: {"text":"x"}\r\n\r\nevent: done\r\ndata: {"items":[]}'),
    );
    expect(events.map((e) => e.event)).toEqual(['delta', 'done']);
  });

  it('ignores comments and blocks with no data', async () => {
    const events = await collect(streamOf(': ping\n\nevent: delta\ndata: {"text":"y"}\n\n'));
    expect(events).toEqual([{ event: 'delta', data: { text: 'y' } }]);
  });
});
