import {
  AGE_POLICIES,
  ChildCreateSchema,
  type ChildView,
  cleanName,
  DISPLAY_NAME_MAX,
  formatCode,
  guardianProblem,
  handleKey,
  handleProblem,
  hashCode,
  isId,
  type MatchListItem,
  moderate,
  nameProblem,
  newCode,
  newId,
  type ProgressView,
  randomBytes,
  type RecoveryIssued,
  toBase64Url,
} from '@ah/products/lasertag/domain';
import { fail, parse } from './errors';
import { FIRST_VENUE } from './first-venue';
import type { LasertagRepository, PlayerRow } from './repository';

/** A code for a child's own phone lasts a day, like a recovery code. */
const DEVICE_CODE_MS = 24 * 3_600_000;

interface GuardianContext {
  readonly repo: LasertagRepository;
  readonly now: () => Date;
  readonly caller: (token: string | null) => Promise<PlayerRow>;
  readonly progressOf: (player: PlayerRow) => Promise<ProgressView>;
  readonly gamesOf: (player: PlayerRow) => Promise<MatchListItem[]>;
}

/**
 * The guardian flow (P6): an adult makes a child's account with recorded
 * consent, shows the child's badge from their own phone or gives the
 * child's phone a passkey with a one-time code, sees the child's games
 * and progress, and can erase the account. A child's account is always a
 * minor's: private, no chat (ADR-0033).
 */
export function guardianMethods(ctx: GuardianContext) {
  const { repo, now, caller } = ctx;

  async function childOf(
    guardian: PlayerRow,
    childId: string,
  ): Promise<PlayerRow> {
    const link = isId(childId) ? await repo.guardianLinkOf(childId) : null;
    const child =
      link && link.guardianId === guardian.id
        ? await repo.playerById(childId)
        : null;
    if (!child) fail('NOT_FOUND', 404, 'No such child');
    return child;
  }

  async function view(
    player: PlayerRow,
    consentedAt: string,
  ): Promise<ChildView> {
    const games = await repo.matchesOf({ kind: 'player', id: player.id }, 1000);
    return {
      id: player.id,
      handle: player.handle,
      displayName: player.displayName,
      birthYear: player.birthYear,
      createdAt: player.createdAt,
      consentedAt,
      badgeKey: player.badgeKey,
      games: games.length,
    };
  }

  return {
    async children(token: string | null): Promise<ChildView[]> {
      const guardian = await caller(token);
      const rows = await repo.childrenOf(guardian.id);
      return Promise.all(rows.map((r) => view(r.player, r.link.consentedAt)));
    },

    async addChild(token: string | null, body: unknown): Promise<ChildView> {
      const guardian = await caller(token);
      const input = parse(ChildCreateSchema, body);
      const problem = guardianProblem(
        {
          guardianBirthYear: guardian.birthYear,
          childBirthYear: input.birthYear,
          children: (await repo.childrenOf(guardian.id)).length,
          consent: input.consent,
        },
        AGE_POLICIES[guardian.country],
        now(),
      );
      if (problem)
        fail(
          'GUARDIAN_REFUSED',
          422,
          'This child account can’t be made',
          problem,
        );
      const handle = input.handle.normalize('NFKC').replace(/^@/, '');
      const handleIssue =
        handleProblem(handle) ?? (moderate(handle) ? 'reserved' : null);
      if (handleIssue)
        fail('HANDLE_INVALID', 422, 'This handle can’t be used', handleIssue);
      const displayName = cleanName(input.displayName);
      const nameIssue = nameProblem(displayName, 1, DISPLAY_NAME_MAX);
      if (nameIssue) fail('NAME_INVALID', 422, 'Check the name', nameIssue);
      const at = now().toISOString();
      const child: PlayerRow = {
        id: newId(),
        handle,
        handleKey: handleKey(handle),
        displayName,
        language: input.language,
        country: guardian.country,
        birthYear: input.birthYear,
        minor: true,
        badgeKey: toBase64Url(randomBytes(32)),
        createdAt: at,
      };
      const result = await repo.insertChild(child, {
        childId: child.id,
        guardianId: guardian.id,
        consentVersion: input.consentVersion,
        consentedAt: at,
      });
      if (result === 'handle-taken')
        fail('HANDLE_TAKEN', 409, 'This handle is taken');
      await repo.audit({
        at,
        venueId: null,
        actorId: guardian.id,
        action: 'guardian.consent',
        subjectId: child.id,
      });
      return view(child, at);
    },

    /** A one-time code for the child's own phone to make its passkey. */
    async childDeviceCode(
      token: string | null,
      childId: string,
    ): Promise<RecoveryIssued> {
      const guardian = await caller(token);
      const child = await childOf(guardian, childId);
      const code = newCode();
      const expiresAt = new Date(
        now().getTime() + DEVICE_CODE_MS,
      ).toISOString();
      await repo.insertRecovery({
        hash: await hashCode('recovery', code),
        playerId: child.id,
        // Not tied to a venue; the column wants one, so the first venue.
        venueId: FIRST_VENUE.id,
        issuedBy: guardian.id,
        expiresAt,
        usedAt: null,
      });
      await repo.audit({
        at: now().toISOString(),
        venueId: null,
        actorId: guardian.id,
        action: 'guardian.device-code',
        subjectId: child.id,
      });
      return { code: formatCode(code), expiresAt };
    },

    async childProgress(
      token: string | null,
      childId: string,
    ): Promise<ProgressView> {
      return ctx.progressOf(await childOf(await caller(token), childId));
    },

    async childGames(
      token: string | null,
      childId: string,
    ): Promise<MatchListItem[]> {
      return ctx.gamesOf(await childOf(await caller(token), childId));
    },

    /** The guardian withdraws consent: the child's account is erased. */
    async removeChild(
      token: string | null,
      childId: string,
    ): Promise<{ erased: true }> {
      const guardian = await caller(token);
      const child = await childOf(guardian, childId);
      await repo.erasePlayer(child.id);
      await repo.audit({
        at: now().toISOString(),
        venueId: null,
        actorId: guardian.id,
        action: 'guardian.erase',
        subjectId: child.id,
      });
      return { erased: true };
    },
  };
}
