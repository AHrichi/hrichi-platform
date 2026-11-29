import type { PlayerRow } from './repository';

/** A guardian's consent for a child's account (P6). */
export interface GuardianLinkRow {
  readonly childId: string;
  readonly guardianId: string;
  /** Which words the guardian agreed to (`CONSENT_VERSION`). */
  readonly consentVersion: string;
  readonly consentedAt: string;
}

export interface GuardianRepository {
  /** The child's account and the consent together; 'handle-taken' as for sign-up. */
  insertChild(
    child: PlayerRow,
    link: GuardianLinkRow,
  ): Promise<'ok' | 'handle-taken'>;
  childrenOf(
    guardianId: string,
  ): Promise<
    readonly { readonly player: PlayerRow; readonly link: GuardianLinkRow }[]
  >;
  guardianLinkOf(childId: string): Promise<GuardianLinkRow | null>;
  /**
   * Erases a player: their account, passkeys, friends, clan stints, chat,
   * bookings, inbox and consent. Match lines stay on scoreboards without
   * a name, as for an expired guest.
   */
  erasePlayer(playerId: string): Promise<void>;
}
