import { isArenaTheme } from '@ah/products/lasertag/domain';
import type { BarqCopy } from './copy.en';
import { EVENING_EN } from './evening-words';

/**
 * What a banner says about the theme. The arena's own themes have an English
 * name only so far, so the line says when to read it as English (ADR-0070).
 */
export function themeLine(
  t: BarqCopy,
  id: string,
): { readonly name: string; readonly english: boolean } {
  if (isArenaTheme(id)) return { name: EVENING_EN.themes[id], english: true };
  const names: Readonly<Record<string, string>> = t.themes.names;
  return { name: t.themes.banner(names[id] ?? id), english: false };
}
