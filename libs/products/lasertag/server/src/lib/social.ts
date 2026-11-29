import {
  type BoardTicket,
  can,
  canSetRole,
  clanCareer,
  clanRecord,
  ClanCreateSchema,
  clanLevel,
  clanNameProblem,
  type ClanRequestView,
  type ClanRole,
  type ClanSummary,
  clanTag,
  clanTagKey,
  clanTagProblem,
  ClanUpdateSchema,
  type ClanView,
  cleanName,
  type FriendLine,
  type FriendsView,
  handleKey,
  HandleBodySchema,
  isId,
  JOIN_COOLDOWN_DAYS,
  joinProblem,
  MeetingCreateSchema,
  type MeetingView,
  MESSAGE_MAX,
  MessageBodySchema,
  type MessageView,
  moderateMessage,
  mottoProblem,
  type MyClanView,
  newId,
  ReportBodySchema,
  RoleBodySchema,
  RsvpBodySchema,
  signTicket,
  TICKET_SECONDS,
  transferWindow,
} from '@ah/products/lasertag/domain';
import { fail, parse } from './errors';
import type { Notify } from './notices';
import type { LasertagRepository, PlayerRow } from './repository';
import {
  type ClanRequestRow,
  type ClanRow,
  friendPair,
  type MembershipRow,
} from './social-repository';

/** At most this many friends: boards stay one bounded query. */
export const FRIENDS_MAX = 80;
/** Five messages in ten seconds is talking; more is flooding. */
const BURST = { count: 5, ms: 10_000 };
/** Three people reporting a message hides it until an officer looks. */
const REPORTS_TO_HIDE = 3;
const DAY_MS = 86_400_000;

interface SocialContext {
  readonly repo: LasertagRepository;
  readonly now: () => Date;
  readonly caller: (token: string | null) => Promise<PlayerRow>;
  readonly secret: string;
  readonly notify: Notify;
}

/**
 * Friends, clans, transfers, clan chat and meetings (P4). Clans are
 * global; a home venue is where they usually play. Every rule that makes
 * transfers fair lives in the domain (`joinProblem`, `canSetRole`); here
 * they meet the data.
 */
export function socialMethods(ctx: SocialContext) {
  const { repo, now, caller, notify } = ctx;

  async function officersOf(clanId: string): Promise<string[]> {
    return (await repo.membersOf(clanId))
      .filter((m) => can(m.role, 'decide-requests'))
      .map((m) => m.playerId);
  }
  const iso = () => now().toISOString();

  async function handleOf(id: string): Promise<string> {
    return (await repo.playerById(id))?.handle ?? '?';
  }

  async function clanOr404(clanId: string): Promise<ClanRow> {
    const clan = isId(clanId) ? await repo.clanById(clanId) : null;
    if (!clan || clan.disbandedAt) fail('NOT_FOUND', 404, 'No such clan');
    return clan;
  }

  /** The caller's membership of this clan, or a refusal. */
  async function memberOf(
    player: PlayerRow,
    clanId: string,
  ): Promise<MembershipRow> {
    const membership = await repo.membershipOf(player.id);
    if (!membership || membership.clanId !== clanId) {
      fail('FORBIDDEN', 403, 'Only the clan’s members can do this');
    }
    return membership;
  }

  async function lastLeftAt(playerId: string): Promise<string | null> {
    const stints = await repo.stintsOf(playerId);
    return stints.reduce<string | null>(
      (last, { stint }) =>
        stint.leftAt && (!last || stint.leftAt > last) ? stint.leftAt : last,
      null,
    );
  }

  async function checkJoin(playerId: string, clanId: string): Promise<void> {
    const problem = joinProblem({
      now: now(),
      inClan: (await repo.membershipOf(playerId)) !== null,
      lastLeftAt: await lastLeftAt(playerId),
      clanSize: (await repo.membersOf(clanId)).length,
    });
    if (problem)
      fail('JOIN_REFUSED', 409, 'This move isn’t allowed now', problem);
  }

  async function summaries(clans: readonly ClanRow[]): Promise<ClanSummary[]> {
    const points = await repo.clanPoints(
      clans.map((c) => c.id),
      null,
    );
    return Promise.all(
      clans.map(async (c) => {
        const venue = await repo.venueById(c.venueId);
        const p = points.get(c.id) ?? 0;
        return {
          id: c.id,
          tag: c.tag,
          name: c.name,
          motto: c.motto,
          venue: venue?.slug ?? '',
          members: (await repo.membersOf(c.id)).length,
          points: p,
          level: clanLevel(p),
          recruiting: c.recruiting,
          record: clanRecord(c.id, await repo.fightsOfClan(c.id)),
        };
      }),
    );
  }

  async function requestView(r: ClanRequestRow): Promise<ClanRequestView> {
    const clan = await repo.clanById(r.clanId);
    return {
      id: r.id,
      kind: r.kind,
      playerId: r.playerId,
      handle: await handleOf(r.playerId),
      clanId: r.clanId,
      tag: clan?.tag ?? '',
      clanName: clan?.name ?? '',
      at: r.createdAt,
    };
  }

  async function join(
    clan: ClanRow,
    playerId: string,
    via: ClanRequestRow,
  ): Promise<void> {
    await checkJoin(playerId, clan.id);
    if (!(await repo.decideClanRequest(via.id, 'accepted', iso()))) {
      fail('NOT_FOUND', 404, 'This was already answered');
    }
    const added = await repo.addMember({
      clanId: clan.id,
      playerId,
      role: 'recruit',
      joinedAt: iso(),
      leftAt: null,
    });
    if (added === 'conflict') {
      fail('JOIN_REFUSED', 409, 'Already in a clan', 'in-clan');
    }
    await repo.closeRequestsOf(playerId, iso());
    await notify([playerId], 'clan-joined', { tag: clan.tag });
  }

  async function meetingView(
    meeting: Awaited<ReturnType<typeof repo.meetingById>> & object,
    playerId: string,
  ): Promise<MeetingView> {
    const rsvps = await repo.rsvpsOf(meeting.id);
    const count = { yes: 0, maybe: 0, no: 0 };
    for (const r of rsvps) count[r.answer] += 1;
    return {
      id: meeting.id,
      clanId: meeting.clanId,
      title: meeting.title,
      agenda: meeting.agenda,
      startsAt: meeting.startsAt,
      durationMin: meeting.durationMin,
      by: await handleOf(meeting.createdBy),
      rsvp: count,
      mine: rsvps.find((r) => r.playerId === playerId)?.answer ?? null,
    };
  }

  async function meetingOf(player: PlayerRow, meetingId: string) {
    const meeting = isId(meetingId) ? await repo.meetingById(meetingId) : null;
    if (!meeting) fail('NOT_FOUND', 404, 'No such meeting');
    const membership = await memberOf(player, meeting.clanId);
    return { meeting, membership };
  }

  function noChatForMinors(player: PlayerRow): void {
    if (player.minor) {
      fail('CHAT_MINOR', 403, 'Clan chat is off for players under 18');
    }
  }

  const methods = {
    // Friends
    async friends(token: string | null): Promise<FriendsView> {
      const player = await caller(token);
      const rows = await repo.friendshipsOf(player.id);
      const lines = await Promise.all(
        rows.map(async (r) => {
          const other = r.low === player.id ? r.high : r.low;
          const line: FriendLine = {
            playerId: other,
            handle: await handleOf(other),
            since: r.acceptedAt ?? r.createdAt,
          };
          return { row: r, line };
        }),
      );
      const by = (a: FriendLine, b: FriendLine) =>
        a.handle.localeCompare(b.handle);
      return {
        friends: lines
          .filter((l) => l.row.acceptedAt)
          .map((l) => l.line)
          .sort(by),
        incoming: lines
          .filter((l) => !l.row.acceptedAt && l.row.requestedBy !== player.id)
          .map((l) => l.line),
        outgoing: lines
          .filter((l) => !l.row.acceptedAt && l.row.requestedBy === player.id)
          .map((l) => l.line),
      };
    },

    /** Asks by handle; if they already asked me, we're friends. */
    async addFriend(token: string | null, body: unknown): Promise<FriendsView> {
      const player = await caller(token);
      const { handle } = parse(HandleBodySchema, body);
      const other = await repo.playerByHandleKey(
        handleKey(handle.replace(/^@/, '')),
      );
      if (!other) fail('NOT_FOUND', 404, 'Nobody has this handle');
      if (other.id === player.id) {
        fail('FRIEND_REFUSED', 409, 'That’s you', 'self');
      }
      const [low, high] = friendPair(player.id, other.id);
      const existing = await repo.friendship(low, high);
      if (
        existing &&
        !existing.acceptedAt &&
        existing.requestedBy === other.id
      ) {
        await repo.putFriendship({ ...existing, acceptedAt: iso() });
        await notify([other.id], 'friend-accepted', { who: player.handle });
      } else if (!existing) {
        const mine = await repo.friendshipsOf(player.id);
        if (mine.length >= FRIENDS_MAX) {
          fail('FRIEND_REFUSED', 409, 'Too many friends and requests', 'limit');
        }
        await repo.putFriendship({
          low,
          high,
          requestedBy: player.id,
          createdAt: iso(),
          acceptedAt: null,
        });
        await notify([other.id], 'friend-request', { who: player.handle });
      }
      return methods.friends(token);
    },

    async acceptFriend(
      token: string | null,
      otherId: string,
    ): Promise<FriendsView> {
      const player = await caller(token);
      const [low, high] = friendPair(player.id, otherId);
      const existing = await repo.friendship(low, high);
      if (
        !existing ||
        existing.acceptedAt ||
        existing.requestedBy === player.id
      ) {
        fail('NOT_FOUND', 404, 'No request from this player');
      }
      await repo.putFriendship({ ...existing, acceptedAt: iso() });
      await notify([otherId], 'friend-accepted', { who: player.handle });
      return methods.friends(token);
    },

    /** Declines, cancels or unfriends: either side may, any time. */
    async removeFriend(
      token: string | null,
      otherId: string,
    ): Promise<FriendsView> {
      const player = await caller(token);
      const [low, high] = friendPair(player.id, otherId);
      if (!(await repo.deleteFriendship(low, high))) {
        fail('NOT_FOUND', 404, 'Not a friend or a request');
      }
      return methods.friends(token);
    },

    // Clans
    async myClan(token: string | null): Promise<MyClanView> {
      const player = await caller(token);
      const membership = await repo.membershipOf(player.id);
      const clan = membership ? await repo.clanById(membership.clanId) : null;
      const open = await repo.openRequestsOfPlayer(player.id);
      const left = await lastLeftAt(player.id);
      const cooldownEnds = left
        ? Date.parse(left) + JOIN_COOLDOWN_DAYS * DAY_MS
        : 0;
      const stints = await repo.stintsOf(player.id);
      return {
        clan: clan ? (await summaries([clan]))[0] : null,
        role: membership?.role ?? null,
        invites: await Promise.all(
          open.filter((r) => r.kind === 'invite').map(requestView),
        ),
        requests: await Promise.all(
          open.filter((r) => r.kind === 'request').map(requestView),
        ),
        window: transferWindow(now()),
        cooldownUntil:
          cooldownEnds > now().getTime()
            ? new Date(cooldownEnds).toISOString()
            : null,
        career: clanCareer(
          stints.map(({ stint, clan: c }) => ({
            clanId: c.id,
            tag: c.tag,
            name: c.name,
            joinedAt: stint.joinedAt,
            leftAt: stint.leftAt,
          })),
          now(),
        ),
        chat: !player.minor,
      };
    },

    /** The clans, best first; with `recruiting`, those looking for players. */
    async clans(
      token: string | null,
      recruiting: boolean,
    ): Promise<ClanSummary[]> {
      await caller(token);
      const list = await summaries(await repo.listClans(recruiting, 200));
      return list.sort(
        (a, b) => b.points - a.points || a.tag.localeCompare(b.tag),
      );
    },

    async clan(token: string | null, tag: string): Promise<ClanView> {
      const player = await caller(token);
      const clan = await repo.clanByTagKey(clanTagKey(tag));
      if (!clan) fail('NOT_FOUND', 404, 'No such clan');
      const members = await repo.membersOf(clan.id);
      const mine = members.find((m) => m.playerId === player.id) ?? null;
      const officer = mine !== null && can(mine.role, 'decide-requests');
      return {
        clan: (await summaries([clan]))[0],
        members: await Promise.all(
          members.map(async (m) => ({
            playerId: m.playerId,
            handle: await handleOf(m.playerId),
            role: m.role,
            joinedAt: m.joinedAt,
            you: m.playerId === player.id,
          })),
        ),
        role: mine?.role ?? null,
        pending: officer
          ? await Promise.all(
              (await repo.openRequestsOfClan(clan.id)).map(requestView),
            )
          : [],
        window: transferWindow(now()),
      };
    },

    async createClan(token: string | null, body: unknown): Promise<ClanView> {
      const player = await caller(token);
      const input = parse(ClanCreateSchema, body);
      const tag = clanTag(input.tag);
      const name = cleanName(input.name);
      const motto = cleanName(input.motto ?? '');
      const problem =
        (clanTagProblem(tag) && `tag:${clanTagProblem(tag)}`) ||
        (clanNameProblem(name) && `name:${clanNameProblem(name)}`) ||
        (mottoProblem(motto) && `motto:${mottoProblem(motto)}`);
      if (problem)
        fail('CLAN_INVALID', 422, 'Check the clan’s details', problem);
      const venue = await repo.venueBySlug(input.venue);
      if (!venue) fail('NOT_FOUND', 404, 'No such venue');
      const founding = joinProblem({
        now: now(),
        inClan: (await repo.membershipOf(player.id)) !== null,
        lastLeftAt: await lastLeftAt(player.id),
        clanSize: 0,
        founding: true,
      });
      if (founding)
        fail('JOIN_REFUSED', 409, 'This move isn’t allowed now', founding);
      const id = newId();
      const result = await repo.insertClan(
        {
          id,
          tag,
          tagKey: clanTagKey(tag),
          name,
          motto,
          venueId: venue.id,
          recruiting: true,
          createdBy: player.id,
          createdAt: iso(),
          disbandedAt: null,
        },
        {
          clanId: id,
          playerId: player.id,
          role: 'leader',
          joinedAt: iso(),
          leftAt: null,
        },
      );
      if (result === 'tag-taken') fail('CLAN_TAKEN', 409, 'This tag is taken');
      if (result === 'in-clan') {
        fail('JOIN_REFUSED', 409, 'Already in a clan', 'in-clan');
      }
      await repo.closeRequestsOf(player.id, iso());
      return methods.clan(token, tag);
    },

    async updateClan(
      token: string | null,
      clanId: string,
      body: unknown,
    ): Promise<ClanView> {
      const player = await caller(token);
      const clan = await clanOr404(clanId);
      const membership = await memberOf(player, clan.id);
      if (!can(membership.role, 'edit'))
        fail('FORBIDDEN', 403, 'Officers only');
      const input = parse(ClanUpdateSchema, body);
      const motto =
        input.motto === undefined ? undefined : cleanName(input.motto);
      if (motto !== undefined && mottoProblem(motto)) {
        fail(
          'CLAN_INVALID',
          422,
          'Check the motto',
          `motto:${mottoProblem(motto)}`,
        );
      }
      await repo.updateClan(clan.id, {
        ...(motto !== undefined ? { motto } : {}),
        ...(input.recruiting !== undefined
          ? { recruiting: input.recruiting }
          : {}),
      });
      return methods.clan(token, clan.tag);
    },

    /** A player asks to join; an officer decides. */
    async askToJoin(token: string | null, clanId: string): Promise<MyClanView> {
      const player = await caller(token);
      const clan = await clanOr404(clanId);
      if (!clan.recruiting) {
        fail(
          'JOIN_REFUSED',
          409,
          'This clan isn’t recruiting',
          'not-recruiting',
        );
      }
      await checkJoin(player.id, clan.id);
      if (!(await repo.openClanRequest(clan.id, player.id))) {
        await repo.insertClanRequest({
          id: newId(),
          clanId: clan.id,
          playerId: player.id,
          kind: 'request',
          createdBy: player.id,
          createdAt: iso(),
          decidedAt: null,
          decision: null,
        });
        await notify(await officersOf(clan.id), 'clan-request', {
          who: player.handle,
          tag: clan.tag,
        });
      }
      return methods.myClan(token);
    },

    /** An officer invites a player by handle; the player decides. */
    async invite(
      token: string | null,
      clanId: string,
      body: unknown,
    ): Promise<ClanView> {
      const player = await caller(token);
      const clan = await clanOr404(clanId);
      const membership = await memberOf(player, clan.id);
      if (!can(membership.role, 'invite'))
        fail('FORBIDDEN', 403, 'Officers only');
      const { handle } = parse(HandleBodySchema, body);
      const other = await repo.playerByHandleKey(
        handleKey(handle.replace(/^@/, '')),
      );
      if (!other) fail('NOT_FOUND', 404, 'Nobody has this handle');
      if (await repo.membershipOf(other.id)) {
        fail('JOIN_REFUSED', 409, 'Already in a clan', 'in-clan');
      }
      if (!(await repo.openClanRequest(clan.id, other.id))) {
        await repo.insertClanRequest({
          id: newId(),
          clanId: clan.id,
          playerId: other.id,
          kind: 'invite',
          createdBy: player.id,
          createdAt: iso(),
          decidedAt: null,
          decision: null,
        });
        await notify([other.id], 'clan-invite', { tag: clan.tag });
      }
      return methods.clan(token, clan.tag);
    },

    /**
     * Answers a request or invite. A request is the clan's to decide and
     * the asker's to cancel; an invite is the player's to decide and the
     * clan's to cancel.
     */
    async answerRequest(
      token: string | null,
      requestId: string,
      accept: boolean,
    ): Promise<MyClanView> {
      const player = await caller(token);
      const request = isId(requestId)
        ? await repo.clanRequestById(requestId)
        : null;
      if (!request || request.decision)
        fail('NOT_FOUND', 404, 'No such request');
      const clan = await clanOr404(request.clanId);
      const membership = await repo.membershipOf(player.id);
      const officer =
        membership?.clanId === clan.id &&
        can(membership.role, 'decide-requests');
      const theirs = request.playerId === player.id;
      const decides = request.kind === 'request' ? officer : theirs;
      const cancels = request.kind === 'request' ? theirs : officer;
      if (accept && decides) {
        await join(clan, request.playerId, request);
      } else if (!accept && (decides || cancels)) {
        await repo.decideClanRequest(
          request.id,
          decides ? 'declined' : 'cancelled',
          iso(),
        );
      } else {
        fail('FORBIDDEN', 403, 'This isn’t yours to answer');
      }
      return methods.myClan(token);
    },

    /** Anyone may leave, any time; a leader hands over first. */
    async leaveClan(token: string | null, clanId: string): Promise<MyClanView> {
      const player = await caller(token);
      const clan = await clanOr404(clanId);
      const membership = await memberOf(player, clan.id);
      const members = await repo.membersOf(clan.id);
      if (membership.role === 'leader' && members.length > 1) {
        fail(
          'ROLE_REFUSED',
          409,
          'Make someone else leader first',
          'leader-hand-over',
        );
      }
      await repo.endMembership(clan.id, player.id, iso());
      if (members.length === 1) await repo.disbandClan(clan.id, iso());
      return methods.myClan(token);
    },

    async setRole(
      token: string | null,
      clanId: string,
      playerId: string,
      body: unknown,
    ): Promise<ClanView> {
      const player = await caller(token);
      const clan = await clanOr404(clanId);
      const actor = await memberOf(player, clan.id);
      const { role } = parse(RoleBodySchema, body);
      const target = (await repo.membersOf(clan.id)).find(
        (m) => m.playerId === playerId,
      );
      if (!target) fail('NOT_FOUND', 404, 'Not a member');
      if (!canSetRole(actor.role, target.role, role as ClanRole)) {
        fail('ROLE_REFUSED', 403, 'Your role can’t do this', 'rank');
      }
      if (role === 'leader') await repo.setRole(clan.id, player.id, 'officer');
      await repo.setRole(clan.id, target.playerId, role as ClanRole);
      return methods.clan(token, clan.tag);
    },

    async removeMember(
      token: string | null,
      clanId: string,
      playerId: string,
    ): Promise<ClanView> {
      const player = await caller(token);
      const clan = await clanOr404(clanId);
      const actor = await memberOf(player, clan.id);
      const target = (await repo.membersOf(clan.id)).find(
        (m) => m.playerId === playerId,
      );
      if (!target) fail('NOT_FOUND', 404, 'Not a member');
      if (!canSetRole(actor.role, target.role, null)) {
        fail('ROLE_REFUSED', 403, 'Your role can’t do this', 'rank');
      }
      await repo.endMembership(clan.id, target.playerId, iso());
      return methods.clan(token, clan.tag);
    },

    // Chat
    async messages(
      token: string | null,
      clanId: string,
      after: string | null,
    ): Promise<MessageView[]> {
      const player = await caller(token);
      noChatForMinors(player);
      await memberOf(player, (await clanOr404(clanId)).id);
      const since = after && !Number.isNaN(Date.parse(after)) ? after : null;
      const rows = await repo.messagesOf(clanId, since, 100);
      return Promise.all(
        rows.map(async (m) => ({
          id: m.id,
          playerId: m.playerId,
          handle: await handleOf(m.playerId),
          text: m.text,
          at: m.createdAt,
          you: m.playerId === player.id,
        })),
      );
    },

    async postMessage(
      token: string | null,
      clanId: string,
      body: unknown,
    ): Promise<MessageView> {
      const player = await caller(token);
      noChatForMinors(player);
      const clan = await clanOr404(clanId);
      await memberOf(player, clan.id);
      const text = cleanName(parse(MessageBodySchema, body).text);
      if (text.length === 0 || text.length > MESSAGE_MAX) {
        fail('MESSAGE_BLOCKED', 422, 'Check the message', 'length');
      }
      const problem = moderateMessage(text);
      if (problem)
        fail('MESSAGE_BLOCKED', 422, 'This message can’t be sent', problem);
      const since = new Date(now().getTime() - BURST.ms).toISOString();
      if ((await repo.countMessagesSince(player.id, since)) >= BURST.count) {
        fail('RATE_LIMITED', 429, 'Slow down a little');
      }
      const row = {
        id: newId(),
        clanId: clan.id,
        playerId: player.id,
        text,
        createdAt: iso(),
        hiddenAt: null,
      };
      await repo.insertMessage(row);
      return {
        id: row.id,
        playerId: player.id,
        handle: player.handle,
        text,
        at: row.createdAt,
        you: true,
      };
    },

    /** Anyone in the clan may report; three reports hide the message. */
    async reportMessage(
      token: string | null,
      messageId: string,
      body: unknown,
    ): Promise<{ hidden: boolean }> {
      const player = await caller(token);
      const message = isId(messageId)
        ? await repo.messageById(messageId)
        : null;
      if (!message) fail('NOT_FOUND', 404, 'No such message');
      await memberOf(player, message.clanId);
      const { reason } = parse(ReportBodySchema, body);
      const reports = await repo.reportMessage({
        messageId: message.id,
        playerId: player.id,
        reason,
        createdAt: iso(),
      });
      const hidden = reports >= REPORTS_TO_HIDE;
      if (hidden) await repo.hideMessage(message.id, iso());
      return { hidden };
    },

    /** Officers hide a message; its author may take back their own. */
    async hideMessage(
      token: string | null,
      messageId: string,
    ): Promise<{ hidden: boolean }> {
      const player = await caller(token);
      const message = isId(messageId)
        ? await repo.messageById(messageId)
        : null;
      if (!message) fail('NOT_FOUND', 404, 'No such message');
      const membership = await memberOf(player, message.clanId);
      if (
        message.playerId !== player.id &&
        !can(membership.role, 'hide-message')
      ) {
        fail('FORBIDDEN', 403, 'Officers only');
      }
      await repo.hideMessage(message.id, iso());
      return { hidden: true };
    },

    // Meetings
    async meetings(
      token: string | null,
      clanId: string,
    ): Promise<MeetingView[]> {
      const player = await caller(token);
      await memberOf(player, (await clanOr404(clanId)).id);
      // Meetings last at most three hours: one that started earlier is over.
      const from = new Date(now().getTime() - 3 * 3_600_000).toISOString();
      const rows = await repo.meetingsOf(clanId, from);
      const live = rows.filter(
        (m) =>
          Date.parse(m.startsAt) + m.durationMin * 60_000 > now().getTime(),
      );
      return Promise.all(live.map((m) => meetingView(m, player.id)));
    },

    async createMeeting(
      token: string | null,
      clanId: string,
      body: unknown,
    ): Promise<MeetingView> {
      const player = await caller(token);
      const clan = await clanOr404(clanId);
      const membership = await memberOf(player, clan.id);
      if (!can(membership.role, 'schedule-meeting'))
        fail('FORBIDDEN', 403, 'Officers only');
      const input = parse(MeetingCreateSchema, body);
      const title = cleanName(input.title);
      const agenda = (input.agenda ?? '').normalize('NFKC').trim();
      const startsAt = Date.parse(input.startsAt);
      const problem =
        title.length < 2 || title.length > 60
          ? 'title'
          : agenda.length > 1000
            ? 'agenda'
            : Number.isNaN(startsAt) ||
                startsAt < now().getTime() - 5 * 60_000 ||
                startsAt > now().getTime() + 60 * DAY_MS
              ? 'time'
              : moderateMessage(title) || moderateMessage(agenda)
                ? 'blocked'
                : null;
      if (problem) fail('MEETING_INVALID', 422, 'Check the meeting', problem);
      const row = {
        id: newId(),
        clanId: clan.id,
        title,
        agenda,
        startsAt: new Date(startsAt).toISOString(),
        durationMin: input.durationMin,
        createdBy: player.id,
        createdAt: iso(),
      };
      await repo.insertMeeting(row);
      await notify(
        (await repo.membersOf(clan.id))
          .map((m) => m.playerId)
          .filter((id) => id !== player.id),
        'meeting-planned',
        { meetingId: row.id, tag: clan.tag, start: row.startsAt },
      );
      await repo.setRsvp({
        meetingId: row.id,
        playerId: player.id,
        answer: 'yes',
        at: iso(),
      });
      return meetingView(row, player.id);
    },

    async meeting(
      token: string | null,
      meetingId: string,
    ): Promise<MeetingView> {
      const player = await caller(token);
      const { meeting } = await meetingOf(player, meetingId);
      return meetingView(meeting, player.id);
    },

    async rsvp(
      token: string | null,
      meetingId: string,
      body: unknown,
    ): Promise<MeetingView> {
      const player = await caller(token);
      const { meeting } = await meetingOf(player, meetingId);
      const { answer } = parse(RsvpBodySchema, body);
      await repo.setRsvp({
        meetingId: meeting.id,
        playerId: player.id,
        answer,
        at: iso(),
      });
      return meetingView(meeting, player.id);
    },

    /** A two-minute pass into the meeting's live tactic board. */
    async boardTicket(
      token: string | null,
      meetingId: string,
    ): Promise<BoardTicket> {
      const player = await caller(token);
      const { meeting } = await meetingOf(player, meetingId);
      const expiresAt = new Date(now().getTime() + TICKET_SECONDS * 1000);
      return {
        ticket: await signTicket(ctx.secret, {
          meetingId: meeting.id,
          playerId: player.id,
          expiresAt,
        }),
        path: `/v1/meetings/${meeting.id}/live`,
        expiresAt: expiresAt.toISOString(),
      };
    },
  };

  /** The players a friends or clan board ranks: them and the caller. */
  async function circleOf(
    playerId: string,
    scope: 'friends' | 'clan',
  ): Promise<string[]> {
    if (scope === 'friends') {
      const rows = await repo.friendshipsOf(playerId);
      return [
        playerId,
        ...rows
          .filter((r) => r.acceptedAt)
          .map((r) => (r.low === playerId ? r.high : r.low)),
      ];
    }
    const membership = await repo.membershipOf(playerId);
    if (!membership) return [playerId];
    return (await repo.membersOf(membership.clanId)).map((m) => m.playerId);
  }

  return { methods, circleOf };
}
