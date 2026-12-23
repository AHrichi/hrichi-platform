import {
  ASSISTANT_LIMITS,
  type ChatMessage,
  jsonBytes,
} from '@ah/shared/assistant';

/**
 * The most recent part of a conversation that still makes sense on its
 * own: at most `max` messages and `maxBytes` of JSON, starting with one of
 * the reader's, so a tool result is never sent without the call it answers.
 * The last question always goes, whatever its size.
 */
export function trimHistory(
  messages: readonly ChatMessage[],
  max: number = ASSISTANT_LIMITS.messages,
  maxBytes: number = ASSISTANT_LIMITS.bodyBytes,
): ChatMessage[] {
  const sizes = messages.map((m) => jsonBytes(m) + 1);
  let bytes = sizes.reduce((sum, size) => sum + size, 0);
  const last = messages.map((m) => m.role).lastIndexOf('user');
  let start = 0;
  const drop = () => (bytes -= sizes[start++]);
  while (messages.length - start > max) drop();
  while (bytes > maxBytes && start < last) drop();
  if (start === 0) return [...messages];
  while (start < messages.length && messages[start].role !== 'user') drop();
  return messages.slice(start);
}

/** A tool's result as the model reads it, cut to what a round can carry. */
export function resultText(
  value: unknown,
  max: number = ASSISTANT_LIMITS.toolResultChars,
): string {
  const text = JSON.stringify(value ?? null) ?? 'null';
  if (text.length <= max) return text;
  return JSON.stringify({
    truncated: true,
    partial: text.slice(0, max - 60),
  });
}
