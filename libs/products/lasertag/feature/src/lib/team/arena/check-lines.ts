import type { ArenaCheck } from '@ah/products/lasertag/domain/arena';
import type { BarqI18n } from '../../i18n/barq-i18n';
import type { ArenaToolsCopy } from '../i18n/arena-tools.en';

export const LEVEL_SIGNS = { good: '✓', look: '!', stop: '✗' } as const;

/** The checks as lines to read: a sign, a name, and what was found. */
export function checkLines(
  checks: readonly ArenaCheck[],
  t: ArenaToolsCopy['checks'],
  i18n: BarqI18n,
) {
  return checks.map((check) => ({
    id: check.id,
    level: check.level,
    sign: LEVEL_SIGNS[check.level],
    levelName: t.level[check.level],
    label: t.label[check.id],
    text: t.says[check.id](i18n.num(check.is), i18n.num(check.must)),
    at: check.at,
  }));
}
