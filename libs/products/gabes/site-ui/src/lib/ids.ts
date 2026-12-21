let next = 0;

/** A page-unique id, for labels and hints inside one control. */
export function uniqueId(prefix: string): string {
  return `${prefix}-${++next}`;
}
