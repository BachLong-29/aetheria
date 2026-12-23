/** What stands for a blank in a template; the caret lands on it and Tab moves to the next. */
export const BLANK = '…';

export const TEMPLATE_KEYS = ['task', 'event', 'habit', 'note'] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

/** The `[start, end)` of the first blank at or after `from`, or null when none is left. */
export function nextBlank(text: string, from = 0): [number, number] | null {
  const start = text.indexOf(BLANK, from);
  return start < 0 ? null : [start, start + BLANK.length];
}
