import { newId, type NoticeKind } from '@ah/products/lasertag/domain';
import type { LasertagRepository } from './repository';

export type Notify = (
  playerIds: readonly string[],
  kind: NoticeKind,
  data: Readonly<Record<string, string>>,
) => Promise<void>;

/**
 * The in-app inbox: a line per event, for the people it concerns. No push
 * or SMS in the PoC (no cost, no phone numbers); web push can come later.
 */
export function inboxWriter(repo: LasertagRepository, now: () => Date): Notify {
  return async (playerIds, kind, data) => {
    const at = now().toISOString();
    const unique = [...new Set(playerIds)];
    if (unique.length === 0) return;
    await repo.insertNotices(
      unique.map((playerId) => ({
        id: newId(),
        playerId,
        kind,
        data,
        createdAt: at,
        readAt: null,
      })),
    );
  };
}
