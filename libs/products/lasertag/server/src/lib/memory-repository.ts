import type {
  ArenaMap,
  ArenaPlan,
  CheckIn,
  Gear,
  Lang,
  MapSize,
  PlaySession,
  StaffRole,
  Venue,
} from '@ah/products/lasertag/domain';
import { FIRST_GEAR, FIRST_MAP, FIRST_VENUE } from './first-venue';
import { MemoryEventStore } from './memory-events';
import type {
  AuditRow,
  ChallengeRow,
  GuestRow,
  LasertagRepository,
  BoardQuery,
  BoardTotals,
  MatchPlayerRow,
  MatchRow,
  NotesRow,
  SkillRow,
  PasskeyRow,
  PlayerRow,
  RecoveryRow,
  StaffRow,
} from './repository';
import type {
  BookingInviteRow,
  BookingRow,
  CouponRow,
  FightRow,
  NoticeRow,
  RedemptionRow,
} from './booking-repository';
import type { GuardianLinkRow } from './guardian-repository';
import type {
  ClanDecision,
  ClanRequestRow,
  ClanRow,
  FriendRow,
  MembershipRow,
  MeetingRow,
  MessageRow,
  ReportRow,
  RsvpRow,
} from './social-repository';

export interface MemorySeed {
  readonly venues: readonly Venue[];
  readonly maps: readonly ArenaMap[];
  readonly gear: readonly Gear[];
}

export const FIRST_VENUE_SEED: MemorySeed = {
  venues: [FIRST_VENUE],
  maps: [FIRST_MAP],
  gear: FIRST_GEAR,
};

/** The first venue once its twelve kits work: people can check in. */
export const WORKING_VENUE_SEED: MemorySeed = {
  ...FIRST_VENUE_SEED,
  gear: FIRST_GEAR.map((g) => ({ ...g, status: 'ready' })),
};

/** A store in memory, for tests and local tools. Same rules as D1's. */
export class MemoryRepository
  extends MemoryEventStore
  implements LasertagRepository
{
  private readonly players = new Map<string, PlayerRow>();
  private readonly passkeys = new Map<string, PasskeyRow>();
  private readonly challenges = new Map<string, ChallengeRow>();
  private readonly venues: Venue[];
  private readonly maps: ArenaMap[];
  private readonly gear: Gear[];
  private readonly calendars = new Map<string, string>();
  private readonly checks = new Map<string, Map<string, string>>();
  private readonly notes = new Map<string, NotesRow>();
  private staff: StaffRow[] = [];
  private readonly guests = new Map<string, GuestRow>();
  private readonly recoveries = new Map<string, RecoveryRow>();
  private readonly sessions = new Map<string, PlaySession>();
  private checkIns: CheckIn[] = [];
  private readonly matches = new Map<string, MatchRow>();
  private matchLines: MatchPlayerRow[] = [];
  private readonly skills = new Map<string, SkillRow>();
  private readonly friends = new Map<string, FriendRow>();
  private readonly clans = new Map<string, ClanRow>();
  private memberships: MembershipRow[] = [];
  private readonly clanRequests = new Map<string, ClanRequestRow>();
  private readonly messages = new Map<string, MessageRow>();
  private reports: ReportRow[] = [];
  private readonly meetings = new Map<string, MeetingRow>();
  private readonly rsvps = new Map<string, RsvpRow>();
  private readonly bookings = new Map<string, BookingRow>();
  private bookingInvites: BookingInviteRow[] = [];
  private redemptions: RedemptionRow[] = [];
  private readonly coupons = new Map<string, CouponRow>();
  private readonly fights = new Map<string, FightRow>();
  private notices: NoticeRow[] = [];
  private readonly guardianLinks = new Map<string, GuardianLinkRow>();
  readonly audits: AuditRow[] = [];

  constructor(seed: MemorySeed = FIRST_VENUE_SEED) {
    super();
    this.venues = [...seed.venues];
    this.maps = [...seed.maps];
    this.gear = [...seed.gear];
  }

  async insertPlayer(row: PlayerRow): Promise<'ok' | 'handle-taken'> {
    for (const player of this.players.values()) {
      if (player.handleKey === row.handleKey) return 'handle-taken';
    }
    this.players.set(row.id, row);
    return 'ok';
  }
  async playerById(id: string) {
    return this.players.get(id) ?? null;
  }
  async playerByHandleKey(key: string) {
    for (const player of this.players.values()) {
      if (player.handleKey === key) return player;
    }
    return null;
  }

  async insertPasskey(row: PasskeyRow) {
    this.passkeys.set(row.id, row);
  }
  async passkeyById(id: string) {
    return this.passkeys.get(id) ?? null;
  }
  async passkeysOf(playerId: string) {
    return [...this.passkeys.values()].filter((p) => p.playerId === playerId);
  }
  async touchPasskey(id: string, counter: number, at: string) {
    const row = this.passkeys.get(id);
    if (row) this.passkeys.set(id, { ...row, counter, lastUsedAt: at });
  }

  async putChallenge(row: ChallengeRow) {
    this.challenges.set(row.id, row);
  }
  async takeChallenge(id: string) {
    const row = this.challenges.get(id) ?? null;
    this.challenges.delete(id);
    return row;
  }
  async deleteChallengesBefore(at: string) {
    let removed = 0;
    for (const [id, row] of this.challenges) {
      if (row.expiresAt < at) {
        this.challenges.delete(id);
        removed++;
      }
    }
    return removed;
  }

  async venueBySlug(slug: string) {
    return this.venues.find((v) => v.slug === slug) ?? null;
  }
  async venueById(id: string) {
    return this.venues.find((v) => v.id === id) ?? null;
  }
  async mapsOf(venueId: string) {
    return this.maps.filter((m) => m.venueId === venueId);
  }
  async gearOf(venueId: string) {
    return this.gear
      .filter((g) => g.venueId === venueId)
      .sort((a, b) => a.label.localeCompare(b.label));
  }
  async gearById(id: string) {
    return this.gear.find((g) => g.id === id) ?? null;
  }
  async insertGear(rows: readonly Gear[]) {
    const taken = rows.some((r) =>
      this.gear.some((g) => g.venueId === r.venueId && g.label === r.label),
    );
    if (taken) return 'conflict' as const;
    this.gear.push(...rows);
    return 'ok' as const;
  }
  async setGearStatus(id: string, status: Gear['status']) {
    const at = this.gear.findIndex((g) => g.id === id);
    if (at >= 0) this.gear[at] = { ...this.gear[at], status };
  }
  async setMapSize(mapId: string, size: MapSize) {
    const at = this.maps.findIndex((m) => m.id === mapId);
    // Measured by hand, it is a plain room again.
    if (at >= 0) this.maps[at] = { ...this.maps[at], size, plan: null };
  }
  async setMapPlan(mapId: string, plan: ArenaPlan | null) {
    const at = this.maps.findIndex((m) => m.id === mapId);
    if (at < 0) return;
    const size = plan && { widthM: plan.widthM, lengthM: plan.lengthM };
    this.maps[at] = {
      ...this.maps[at],
      plan,
      size: size ?? this.maps[at].size,
    };
  }
  protected languageOf(playerId: string): Lang {
    return this.players.get(playerId)?.language ?? 'fr';
  }
  async calendarOf(venueId: string) {
    return this.calendars.get(venueId) ?? null;
  }
  async saveCalendar(venueId: string, json: string) {
    this.calendars.set(venueId, json);
  }
  async checksOf(venueId: string) {
    return new Map(this.checks.get(venueId) ?? []);
  }
  async setCheck(venueId: string, check: string, at: string | null) {
    const ticked = this.checks.get(venueId) ?? new Map<string, string>();
    if (at) ticked.set(check, at);
    else ticked.delete(check);
    this.checks.set(venueId, ticked);
  }
  async notesOf(venueId: string) {
    return this.notes.get(venueId) ?? null;
  }
  async saveNotes(
    venueId: string,
    text: string,
    rev: number,
    updatedAt: string,
    updatedBy: string,
  ) {
    if ((this.notes.get(venueId)?.rev ?? 0) !== rev) return false;
    this.notes.set(venueId, { text, rev: rev + 1, updatedAt, updatedBy });
    return true;
  }
  async numbersOf(venueId: string) {
    const here = (rows: Iterable<{ readonly venueId: string }>) =>
      [...rows].filter((row) => row.venueId === venueId).length;
    return {
      players: this.players.size,
      matches: here(this.matches.values()),
      events: this.eventCount(venueId),
      bookings: here(this.bookings.values()),
      phones: this.phoneCount(),
      bytes: null,
    };
  }

  async staffRole(
    venueId: string,
    playerId: string,
  ): Promise<StaffRole | null> {
    return (
      this.staff.find((s) => s.venueId === venueId && s.playerId === playerId)
        ?.role ?? null
    );
  }
  async staffOf(playerId: string) {
    return this.staff
      .filter((s) => s.playerId === playerId)
      .map((s) => ({
        venueSlug: this.venues.find((v) => v.id === s.venueId)?.slug ?? '',
        role: s.role,
      }));
  }
  async staffCount(venueId: string) {
    return this.staff.filter((s) => s.venueId === venueId).length;
  }
  async addStaff(row: StaffRow) {
    if (!(await this.staffRole(row.venueId, row.playerId)))
      this.staff.push(row);
  }
  async staffAt(venueId: string) {
    return this.staff
      .filter((s) => s.venueId === venueId)
      .sort((a, b) => a.since.localeCompare(b.since));
  }
  async removeStaff(venueId: string, playerId: string) {
    const others = this.staff.filter(
      (s) => s.venueId === venueId && s.playerId !== playerId,
    );
    if (!others.some((s) => s.role === 'manager')) return false;
    const at = this.staff.findIndex(
      (s) => s.venueId === venueId && s.playerId === playerId,
    );
    if (at >= 0) this.staff.splice(at, 1);
    return true;
  }

  async insertGuest(row: GuestRow) {
    this.guests.set(row.id, row);
  }
  async guestById(id: string) {
    return this.guests.get(id) ?? null;
  }
  async guestByClaimHash(hash: string) {
    for (const guest of this.guests.values()) {
      if (guest.claimHash === hash) return guest;
    }
    return null;
  }
  async claimGuest(guestId: string, playerId: string) {
    const guest = this.guests.get(guestId);
    if (!guest || guest.claimedBy) return false;
    this.guests.set(guestId, { ...guest, claimedBy: playerId });
    this.checkIns = this.checkIns.map((c) =>
      c.wearer.kind === 'guest' && c.wearer.id === guestId
        ? { ...c, wearer: { kind: 'player', id: playerId } }
        : c,
    );
    this.matchLines = this.matchLines.map((l) =>
      l.wearer?.kind === 'guest' && l.wearer.id === guestId
        ? { ...l, wearer: { kind: 'player', id: playerId } }
        : l,
    );
    return true;
  }
  async deleteExpiredGuests(at: string) {
    let removed = 0;
    for (const [id, guest] of this.guests) {
      if (!guest.claimedBy && guest.expiresAt < at) {
        this.guests.delete(id);
        this.checkIns = this.checkIns.filter(
          (c) => !(c.wearer.kind === 'guest' && c.wearer.id === id),
        );
        this.matchLines = this.matchLines.map((l) =>
          l.wearer?.kind === 'guest' && l.wearer.id === id
            ? { ...l, wearer: null, label: 'Guest' }
            : l,
        );
        removed++;
      }
    }
    return removed;
  }

  async insertRecovery(row: RecoveryRow) {
    this.recoveries.set(row.hash, row);
  }
  async recoveryByHash(hash: string) {
    return this.recoveries.get(hash) ?? null;
  }
  async useRecovery(hash: string, at: string) {
    const row = this.recoveries.get(hash);
    if (!row || row.usedAt || row.expiresAt <= at) return false;
    this.recoveries.set(hash, { ...row, usedAt: at });
    return true;
  }

  async insertSession(row: PlaySession) {
    this.sessions.set(row.id, row);
  }
  async sessionById(id: string) {
    return this.sessions.get(id) ?? null;
  }
  async openSessionsOf(venueId: string) {
    return [...this.sessions.values()]
      .filter((s) => s.venueId === venueId && !s.closedAt)
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  }
  async closeSession(id: string, at: string) {
    const session = this.sessions.get(id);
    if (!session) return;
    this.sessions.set(id, { ...session, closedAt: at });
    this.checkIns = this.checkIns.map((c) =>
      c.sessionId === id && !c.releasedAt ? { ...c, releasedAt: at } : c,
    );
  }

  async checkInsOf(sessionId: string) {
    return this.checkIns
      .filter((c) => c.sessionId === sessionId)
      .sort((a, b) => a.at.localeCompare(b.at));
  }
  async checkInById(id: string) {
    return this.checkIns.find((c) => c.id === id) ?? null;
  }
  async insertCheckIn(row: CheckIn): Promise<'ok' | 'conflict'> {
    const clash = this.checkIns.some(
      (c) =>
        c.sessionId === row.sessionId &&
        !c.releasedAt &&
        (c.vestId === row.vestId ||
          (c.wearer.kind === row.wearer.kind && c.wearer.id === row.wearer.id)),
    );
    if (clash) return 'conflict';
    this.checkIns.push(row);
    return 'ok';
  }
  async releaseCheckIn(id: string, at: string) {
    const index = this.checkIns.findIndex((c) => c.id === id && !c.releasedAt);
    if (index < 0) return false;
    this.checkIns[index] = { ...this.checkIns[index], releasedAt: at };
    return true;
  }

  async hasActiveCheckIn(wearer: CheckIn['wearer']) {
    return this.checkIns.some(
      (c) =>
        !c.releasedAt &&
        c.wearer.kind === wearer.kind &&
        c.wearer.id === wearer.id,
    );
  }

  async insertMatch(match: MatchRow, players: readonly MatchPlayerRow[]) {
    this.matches.set(match.id, match);
    this.matchLines.push(...players);
  }
  async matchById(id: string) {
    return this.matches.get(id) ?? null;
  }
  async sameMatch(sessionId: string, startedAt: string, seed: number) {
    return (
      [...this.matches.values()].find(
        (m) =>
          m.sessionId === sessionId &&
          m.startedAt === startedAt &&
          m.seed === seed,
      )?.id ?? null
    );
  }
  async matchPlayers(matchId: string) {
    return this.matchLines
      .filter((l) => l.matchId === matchId)
      .sort((a, b) => a.slot - b.slot);
  }
  async matchesOf(wearer: CheckIn['wearer'], limit: number) {
    return this.matchLines
      .filter(
        (l) => l.wearer?.kind === wearer.kind && l.wearer.id === wearer.id,
      )
      .map((line) => ({
        match: this.matches.get(line.matchId) as MatchRow,
        line,
      }))
      .sort((a, b) => b.match.startedAt.localeCompare(a.match.startedAt))
      .slice(0, limit);
  }
  async setLogKey(matchId: string, key: string) {
    const match = this.matches.get(matchId);
    if (match) this.matches.set(matchId, { ...match, logKey: key });
  }

  async skillsOf(playerIds: readonly string[], family: SkillRow['family']) {
    const found = new Map<string, SkillRow>();
    for (const id of playerIds) {
      const row = this.skills.get(`${id}:${family}`);
      if (row) found.set(id, row);
    }
    return found;
  }
  async saveSkills(rows: readonly SkillRow[]) {
    for (const row of rows)
      this.skills.set(`${row.playerId}:${row.family}`, row);
  }
  async leaderboard(query: BoardQuery): Promise<readonly BoardTotals[]> {
    const totals = new Map<string, BoardTotals>();
    for (const line of this.matchLines) {
      if (line.wearer?.kind !== 'player') continue;
      const match = this.matches.get(line.matchId);
      if (!match) continue;
      if (query.since && match.startedAt < query.since) continue;
      if (query.venueId && match.venueId !== query.venueId) continue;
      if (query.playerIds && !query.playerIds.includes(line.wearer.id))
        continue;
      if (query.country) {
        const venue = this.venues.find((v) => v.id === match.venueId);
        if (venue?.country !== query.country) continue;
      }
      const player = this.players.get(line.wearer.id);
      if (!player) continue;
      const t = totals.get(player.id) ?? {
        playerId: player.id,
        handle: player.handle,
        games: 0,
        wins: 0,
        tags: 0,
        score: 0,
      };
      totals.set(player.id, {
        ...t,
        games: t.games + 1,
        wins: t.wins + (line.won ? 1 : 0),
        tags: t.tags + line.stats.tags,
        score: t.score + line.stats.score,
      });
    }
    return [...totals.values()].sort(
      (a, b) =>
        b.score - a.score ||
        b.tags - a.tags ||
        a.handle.localeCompare(b.handle),
    );
  }

  async friendship(low: string, high: string) {
    return this.friends.get(`${low}:${high}`) ?? null;
  }
  async putFriendship(row: FriendRow) {
    this.friends.set(`${row.low}:${row.high}`, row);
  }
  async deleteFriendship(low: string, high: string) {
    return this.friends.delete(`${low}:${high}`);
  }
  async friendshipsOf(playerId: string) {
    return [...this.friends.values()].filter(
      (f) => f.low === playerId || f.high === playerId,
    );
  }

  async insertClan(row: ClanRow, leader: MembershipRow) {
    for (const clan of this.clans.values()) {
      if (!clan.disbandedAt && clan.tagKey === row.tagKey)
        return 'tag-taken' as const;
    }
    if (await this.membershipOf(leader.playerId)) return 'in-clan' as const;
    this.clans.set(row.id, row);
    this.memberships.push(leader);
    return 'ok' as const;
  }
  async clanById(id: string) {
    return this.clans.get(id) ?? null;
  }
  async clanByTagKey(tagKey: string) {
    for (const clan of this.clans.values()) {
      if (!clan.disbandedAt && clan.tagKey === tagKey) return clan;
    }
    return null;
  }
  async updateClan(
    id: string,
    change: { motto?: string; recruiting?: boolean },
  ) {
    const clan = this.clans.get(id);
    if (clan) this.clans.set(id, { ...clan, ...change });
  }
  async listClans(recruitingOnly: boolean, limit: number) {
    return [...this.clans.values()]
      .filter((c) => !c.disbandedAt && (!recruitingOnly || c.recruiting))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, limit);
  }
  async disbandClan(id: string, at: string) {
    const clan = this.clans.get(id);
    if (clan)
      this.clans.set(id, { ...clan, disbandedAt: at, recruiting: false });
  }

  async membershipOf(playerId: string) {
    return (
      this.memberships.find((m) => m.playerId === playerId && !m.leftAt) ?? null
    );
  }
  async membersOf(clanId: string) {
    return this.memberships
      .filter((m) => m.clanId === clanId && !m.leftAt)
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  }
  async stintsOf(playerId: string) {
    return this.memberships
      .filter((m) => m.playerId === playerId)
      .flatMap((stint) => {
        const clan = this.clans.get(stint.clanId);
        return clan ? [{ stint, clan }] : [];
      });
  }
  async addMember(row: MembershipRow) {
    if (await this.membershipOf(row.playerId)) return 'conflict' as const;
    this.memberships.push(row);
    return 'ok' as const;
  }
  async setRole(clanId: string, playerId: string, role: MembershipRow['role']) {
    this.memberships = this.memberships.map((m) =>
      m.clanId === clanId && m.playerId === playerId && !m.leftAt
        ? { ...m, role }
        : m,
    );
  }
  async endMembership(clanId: string, playerId: string, at: string) {
    let ended = false;
    this.memberships = this.memberships.map((m) => {
      if (m.clanId !== clanId || m.playerId !== playerId || m.leftAt) return m;
      ended = true;
      return { ...m, leftAt: at };
    });
    return ended;
  }
  async clanPoints(clanIds: readonly string[], since: string | null) {
    const points = new Map<string, number>(clanIds.map((id) => [id, 0]));
    for (const line of this.matchLines) {
      if (line.wearer?.kind !== 'player') continue;
      const match = this.matches.get(line.matchId);
      if (!match || (since && match.startedAt < since)) continue;
      const wearer = line.wearer.id;
      for (const m of this.memberships) {
        if (m.playerId !== wearer || !points.has(m.clanId)) continue;
        if (match.startedAt < m.joinedAt) continue;
        if (m.leftAt && match.startedAt >= m.leftAt) continue;
        points.set(m.clanId, (points.get(m.clanId) ?? 0) + line.stats.score);
      }
    }
    return points;
  }

  async insertClanRequest(row: ClanRequestRow) {
    this.clanRequests.set(row.id, row);
  }
  async clanRequestById(id: string) {
    return this.clanRequests.get(id) ?? null;
  }
  async openClanRequest(clanId: string, playerId: string) {
    for (const r of this.clanRequests.values()) {
      if (r.clanId === clanId && r.playerId === playerId && !r.decision)
        return r;
    }
    return null;
  }
  async openRequestsOfClan(clanId: string) {
    return [...this.clanRequests.values()]
      .filter((r) => r.clanId === clanId && !r.decision)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async openRequestsOfPlayer(playerId: string) {
    return [...this.clanRequests.values()]
      .filter((r) => r.playerId === playerId && !r.decision)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async decideClanRequest(id: string, decision: ClanDecision, at: string) {
    const r = this.clanRequests.get(id);
    if (!r || r.decision) return false;
    this.clanRequests.set(id, { ...r, decision, decidedAt: at });
    return true;
  }
  async closeRequestsOf(playerId: string, at: string) {
    for (const r of await this.openRequestsOfPlayer(playerId)) {
      await this.decideClanRequest(r.id, 'cancelled', at);
    }
  }

  async insertMessage(row: MessageRow) {
    this.messages.set(row.id, row);
  }
  async messageById(id: string) {
    return this.messages.get(id) ?? null;
  }
  async messagesOf(clanId: string, after: string | null, limit: number) {
    return [...this.messages.values()]
      .filter(
        (m) =>
          m.clanId === clanId && !m.hiddenAt && (!after || m.createdAt > after),
      )
      .sort(
        (a, b) =>
          a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
      )
      .slice(-limit);
  }
  async countMessagesSince(playerId: string, since: string) {
    return [...this.messages.values()].filter(
      (m) => m.playerId === playerId && m.createdAt >= since,
    ).length;
  }
  async reportMessage(row: ReportRow) {
    if (
      !this.reports.some(
        (r) => r.messageId === row.messageId && r.playerId === row.playerId,
      )
    ) {
      this.reports.push(row);
    }
    return this.reports.filter((r) => r.messageId === row.messageId).length;
  }
  async hideMessage(id: string, at: string) {
    const m = this.messages.get(id);
    if (m && !m.hiddenAt) this.messages.set(id, { ...m, hiddenAt: at });
  }

  async insertMeeting(row: MeetingRow) {
    this.meetings.set(row.id, row);
  }
  async meetingById(id: string) {
    return this.meetings.get(id) ?? null;
  }
  async meetingsOf(clanId: string, from: string) {
    return [...this.meetings.values()]
      .filter((m) => m.clanId === clanId && m.startsAt >= from)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  async setRsvp(row: RsvpRow) {
    this.rsvps.set(`${row.meetingId}:${row.playerId}`, row);
  }
  async rsvpsOf(meetingId: string) {
    return [...this.rsvps.values()].filter((r) => r.meetingId === meetingId);
  }

  async slotUses(venueId: string, from: string, to: string) {
    const uses = new Map<
      string,
      { kind: 'open' | 'private' | null; players: number }
    >();
    for (const b of this.bookings.values()) {
      if (b.venueId !== venueId || b.status !== 'confirmed') continue;
      if (b.start < from || b.start >= to) continue;
      const use = uses.get(b.start) ?? { kind: null, players: 0 };
      uses.set(b.start, {
        kind:
          use.kind === 'private' || b.kind === 'private' ? 'private' : 'open',
        players: use.players + b.party,
      });
    }
    return uses;
  }
  async insertBooking(
    row: BookingRow,
    invites: readonly BookingInviteRow[],
    redemptions: readonly RedemptionRow[],
  ) {
    for (const b of this.bookings.values()) {
      if (b.venueId === row.venueId && b.code === row.code)
        return 'conflict' as const;
      if (
        row.kind === 'private' &&
        b.status === 'confirmed' &&
        b.kind === 'private' &&
        b.venueId === row.venueId &&
        b.start === row.start
      ) {
        return 'conflict' as const;
      }
    }
    this.bookings.set(row.id, row);
    this.bookingInvites.push(...invites);
    this.redemptions.push(...redemptions);
    return 'ok' as const;
  }
  async bookingById(id: string) {
    return this.bookings.get(id) ?? null;
  }
  async bookingByCode(venueId: string, code: string) {
    for (const b of this.bookings.values()) {
      if (b.venueId === venueId && b.code === code) return b;
    }
    return null;
  }
  async bookingsOf(playerId: string, from: string) {
    const invited = new Set(
      this.bookingInvites
        .filter((i) => i.playerId === playerId)
        .map((i) => i.bookingId),
    );
    return [...this.bookings.values()]
      .filter(
        (b) => (b.ownerId === playerId || invited.has(b.id)) && b.start >= from,
      )
      .sort((a, b) => a.start.localeCompare(b.start));
  }
  async bookingsAt(venueId: string, from: string, to: string) {
    return [...this.bookings.values()]
      .filter((b) => b.venueId === venueId && b.start >= from && b.start < to)
      .sort(
        (a, b) =>
          a.start.localeCompare(b.start) ||
          a.createdAt.localeCompare(b.createdAt),
      );
  }
  async invitesOf(bookingId: string) {
    return this.bookingInvites.filter((i) => i.bookingId === bookingId);
  }
  async setInvite(row: BookingInviteRow) {
    this.bookingInvites = [
      ...this.bookingInvites.filter(
        (i) => !(i.bookingId === row.bookingId && i.playerId === row.playerId),
      ),
      row,
    ];
  }
  async cancelBooking(id: string, at: string) {
    const b = this.bookings.get(id);
    if (!b || b.status !== 'confirmed') return false;
    this.bookings.set(id, { ...b, status: 'cancelled', cancelledAt: at });
    this.redemptions = this.redemptions.filter((r) => r.bookingId !== id);
    return true;
  }
  async hasVisited(playerId: string, venueId: string) {
    const booked = [...this.bookings.values()].some(
      (b) =>
        b.ownerId === playerId &&
        b.venueId === venueId &&
        b.status === 'confirmed',
    );
    const played = this.matchLines.some(
      (l) =>
        l.wearer?.kind === 'player' &&
        l.wearer.id === playerId &&
        this.matches.get(l.matchId)?.venueId === venueId,
    );
    return booked || played;
  }

  async insertCoupon(row: CouponRow) {
    for (const c of this.coupons.values()) {
      if (
        c.venueId === row.venueId &&
        c.codeHash === row.codeHash &&
        c.active
      ) {
        return 'taken' as const;
      }
    }
    this.coupons.set(row.id, row);
    return 'ok' as const;
  }
  async couponByHash(venueId: string, hash: string) {
    for (const c of this.coupons.values()) {
      if (c.venueId === venueId && c.codeHash === hash && c.active) return c;
    }
    return null;
  }
  async couponsOf(venueId: string) {
    return [...this.coupons.values()]
      .filter((c) => c.venueId === venueId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async couponById(id: string) {
    return this.coupons.get(id) ?? null;
  }
  async setCouponActive(id: string, active: boolean) {
    const c = this.coupons.get(id);
    if (c) this.coupons.set(id, { ...c, active });
  }
  async couponUses(couponId: string, playerId: string) {
    const uses = this.redemptions.filter((r) => r.couponId === couponId);
    return {
      total: uses.length,
      mine: uses.filter((r) => r.playerId === playerId).length,
    };
  }

  async insertFight(row: FightRow) {
    this.fights.set(row.id, row);
  }
  async fightById(id: string) {
    return this.fights.get(id) ?? null;
  }
  async fightsOfClan(clanId: string) {
    return [...this.fights.values()]
      .filter((f) => f.challengerId === clanId || f.challengedId === clanId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async updateFight(id: string, change: Partial<FightRow>) {
    const f = this.fights.get(id);
    if (f) this.fights.set(id, { ...f, ...change });
  }

  async insertNotices(rows: readonly NoticeRow[]) {
    this.notices.push(...rows);
  }
  async noticesOf(playerId: string, limit: number) {
    return this.notices
      .filter((n) => n.playerId === playerId)
      .sort(
        (a, b) =>
          b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
      )
      .slice(0, limit);
  }
  async markNoticesRead(playerId: string, at: string) {
    this.notices = this.notices.map((n) =>
      n.playerId === playerId && !n.readAt ? { ...n, readAt: at } : n,
    );
  }
  async deleteNoticesBefore(at: string) {
    const before = this.notices.length;
    this.notices = this.notices.filter((n) => n.createdAt >= at);
    return before - this.notices.length;
  }

  async insertChild(child: PlayerRow, link: GuardianLinkRow) {
    const result = await this.insertPlayer(child);
    if (result === 'ok') this.guardianLinks.set(child.id, link);
    return result;
  }
  async childrenOf(guardianId: string) {
    return [...this.guardianLinks.values()]
      .filter((l) => l.guardianId === guardianId)
      .flatMap((link) => {
        const player = this.players.get(link.childId);
        return player ? [{ player, link }] : [];
      });
  }
  async guardianLinkOf(childId: string) {
    return this.guardianLinks.get(childId) ?? null;
  }
  async erasePlayer(id: string) {
    this.players.delete(id);
    for (const [key, p] of this.passkeys)
      if (p.playerId === id) this.passkeys.delete(key);
    for (const [key, r] of this.recoveries)
      if (r.playerId === id) this.recoveries.delete(key);
    this.staff = this.staff.filter((s) => s.playerId !== id);
    this.checkIns = this.checkIns.filter(
      (c) => !(c.wearer.kind === 'player' && c.wearer.id === id),
    );
    for (const [key, f] of this.friends)
      if (f.low === id || f.high === id) this.friends.delete(key);
    this.memberships = this.memberships.filter((m) => m.playerId !== id);
    for (const [key, r] of this.clanRequests)
      if (r.playerId === id) this.clanRequests.delete(key);
    for (const [key, m] of this.messages)
      if (m.playerId === id) this.messages.delete(key);
    this.reports = this.reports.filter((r) => r.playerId !== id);
    for (const [key, r] of this.rsvps)
      if (r.playerId === id) this.rsvps.delete(key);
    const owned = new Set(
      [...this.bookings.values()]
        .filter((b) => b.ownerId === id)
        .map((b) => b.id),
    );
    for (const bookingId of owned) this.bookings.delete(bookingId);
    this.bookingInvites = this.bookingInvites.filter(
      (i) => i.playerId !== id && !owned.has(i.bookingId),
    );
    this.redemptions = this.redemptions.filter(
      (r) => r.playerId !== id && !owned.has(r.bookingId),
    );
    this.notices = this.notices.filter((n) => n.playerId !== id);
    for (const key of [...this.skills.keys()])
      if (key.startsWith(`${id}:`)) this.skills.delete(key);
    this.guardianLinks.delete(id);
    this.forgetPlayer(id);
    this.matchLines = this.matchLines.map((l) =>
      l.wearer?.kind === 'player' && l.wearer.id === id
        ? { ...l, wearer: null, label: 'Player' }
        : l,
    );
  }

  async audit(row: AuditRow) {
    this.audits.push(row);
  }
}
