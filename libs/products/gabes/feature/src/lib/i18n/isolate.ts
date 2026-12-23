/**
 * Keeps a value's own direction inside a line of another language (U+2068 …
 * U+2069): a Latin name in an Arabic sentence neither turns the sentence round
 * nor pulls the date after it apart. For text built in code; a template can
 * use `<bdi>`.
 */
export const isolate = (text: string): string => `\u2068${text}\u2069`;
