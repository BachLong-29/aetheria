import { readCompletionStream } from './llm-stream';

function sse(...chunks: object[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const text = chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n';
  return new ReadableStream({
    start(c) {
      c.enqueue(encoder.encode(text));
      c.close();
    },
  });
}

describe('readCompletionStream', () => {
  it('passes the reply on piece by piece and returns it whole', async () => {
    const seen: string[] = [];
    const reply = await readCompletionStream(
      sse(
        { choices: [{ delta: { content: 'Hel' } }] },
        { choices: [{ delta: { content: 'lo' } }] },
      ),
      (d) => seen.push(d),
    );
    expect(seen).toEqual(['Hel', 'lo']);
    expect(reply).toEqual({ content: 'Hello', toolCalls: [] });
  });

  it('puts a tool call back together from its pieces', async () => {
    const reply = await readCompletionStream(
      sse(
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, id: 'c1', function: { name: 'list_tasks', arguments: '{"da' } },
                ],
              },
            },
          ],
        },
        { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'y":1}' } }] } }] },
      ),
      () => undefined,
    );
    expect(reply.content).toBeNull();
    expect(reply.toolCalls).toHaveLength(1);
    expect(reply.toolCalls[0]).toMatchObject({
      id: 'c1',
      type: 'function',
      function: { name: 'list_tasks', arguments: '{"day":1}' },
    });
  });

  it('keeps provider extras on the call and gives an id when there is none', async () => {
    const reply = await readCompletionStream(
      sse({
        choices: [
          { delta: { tool_calls: [{ function: { name: 'x' }, extra_content: { sig: 's' } }] } },
        ],
      }),
      () => undefined,
    );
    expect(reply.toolCalls[0]).toMatchObject({
      extra_content: { sig: 's' },
      function: { arguments: '{}' },
    });
    expect(reply.toolCalls[0]?.id).toMatch(/^call_/);
  });

  it('skips lines it cannot read', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(
          new TextEncoder().encode(
            'data: {oops\n\ndata: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
          ),
        );
        c.close();
      },
    });
    expect((await readCompletionStream(body, () => undefined)).content).toBe('ok');
  });

  it('keeps parallel calls apart even when a provider numbers them all 0', async () => {
    const reply = await readCompletionStream(
      sse(
        {
          choices: [
            {
              delta: {
                tool_calls: [{ index: 0, id: 'a', function: { name: 'one', arguments: '{}' } }],
              },
            },
          ],
        },
        {
          choices: [
            {
              delta: {
                tool_calls: [{ index: 0, id: 'b', function: { name: 'two', arguments: '{}' } }],
              },
            },
          ],
        },
      ),
      () => undefined,
    );
    expect(reply.toolCalls.map((c) => [c.id, c.function.name])).toEqual([
      ['a', 'one'],
      ['b', 'two'],
    ]);
  });

  it('fails on an answer with no text and no tool call', async () => {
    await expect(
      readCompletionStream(sse({ choices: [{ delta: {} }] }), () => undefined),
    ).rejects.toThrow('empty answer');
  });
});
