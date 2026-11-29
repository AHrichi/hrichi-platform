import { FIRST_VENUE_SLUG, verifyTicket } from '@ah/products/lasertag/domain';
import { fakeCredential, fakePasskeys } from '../testing';
import { MemoryRepository } from './memory-repository';
import { createService, ServiceError } from './service';

const SECRET = 'a-test-secret-that-is-long-enough-for-hmac';

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    if (error instanceof ServiceError) {
      return error.detail ? `${error.code}:${error.detail}` : error.code;
    }
    throw error;
  }
}

/** Tuesday 1 December 2026: the mid-season transfer window is open. */
function world() {
  let clock = new Date('2026-12-01T10:00:00Z');
  const repo = new MemoryRepository();
  const passkeys = fakePasskeys();
  const service = createService({
    repo,
    passkeys,
    secret: SECRET,
    bootstrapCode: null,
    now: () => clock,
  });
  const signUp = async (handle: string, birthYear = 2000) => {
    const started = await service.signupStart({
      handle,
      displayName: handle,
      birthYear,
      language: 'en',
      country: 'TN',
    });
    const done = await service.signupFinish({
      challengeId: started.challengeId,
      credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
    });
    return { token: done.token, id: done.player.id, handle };
  };
  const at = (iso: string) => {
    clock = new Date(iso);
  };
  return { service, repo, signUp, at };
}

async function clanOf(w: ReturnType<typeof world>, leaderHandle = 'lead_1') {
  const leader = await w.signUp(leaderHandle);
  const view = await w.service.createClan(leader.token, {
    name: 'Lightning Wolves',
    tag: 'wlf',
    motto: 'Strike first',
    venue: FIRST_VENUE_SLUG,
  });
  return { leader, clan: view.clan };
}

describe('friends', () => {
  it('asks by handle, accepts when the other asks back, and unfriends', async () => {
    const w = world();
    const nour = await w.signUp('nour_7');
    const sami = await w.signUp('sami_3');
    const asked = await w.service.addFriend(nour.token, { handle: '@SAMI_3' });
    expect(asked.outgoing.map((f) => f.handle)).toEqual(['sami_3']);
    expect(
      (await w.service.friends(sami.token)).incoming.map((f) => f.handle),
    ).toEqual(['nour_7']);
    const both = await w.service.addFriend(sami.token, { handle: 'nour_7' });
    expect(both.friends.map((f) => f.handle)).toEqual(['nour_7']);
    expect((await w.service.removeFriend(nour.token, sami.id)).friends).toEqual(
      [],
    );
    expect(
      await refusal(w.service.addFriend(nour.token, { handle: 'nour_7' })),
    ).toBe('FRIEND_REFUSED:self');
    expect(
      await refusal(w.service.addFriend(nour.token, { handle: 'ghost' })),
    ).toBe('NOT_FOUND');
  });
});

describe('clans', () => {
  it('founds a clan with a unique tag and its founder as leader', async () => {
    const w = world();
    const { clan } = await clanOf(w);
    expect(clan).toMatchObject({
      tag: 'WLF',
      members: 1,
      level: 1,
      recruiting: true,
    });
    const other = await w.signUp('other_2');
    expect(
      await refusal(
        w.service.createClan(other.token, {
          name: 'Wolves Two',
          tag: 'Wlf',
          venue: FIRST_VENUE_SLUG,
        }),
      ),
    ).toBe('CLAN_TAKEN');
    expect(
      await refusal(
        w.service.createClan(other.token, {
          name: 'Shitstorm',
          tag: 'sst',
          venue: FIRST_VENUE_SLUG,
        }),
      ),
    ).toBe('CLAN_INVALID:name:blocked');
  });

  it('takes a player who asks, once an officer accepts, as a recruit', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    const nour = await w.signUp('nour_7');
    const asked = await w.service.askToJoin(nour.token, clan.id);
    expect(asked.requests.map((r) => r.tag)).toEqual(['WLF']);
    const view = await w.service.clan(leader.token, 'wlf');
    expect(view.pending.map((p) => p.handle)).toEqual(['nour_7']);
    expect(
      await refusal(
        w.service.answerRequest(nour.token, view.pending[0].id, true),
      ),
    ).toBe('FORBIDDEN');
    await w.service.answerRequest(leader.token, view.pending[0].id, true);
    const mine = await w.service.myClan(nour.token);
    expect(mine.clan?.tag).toBe('WLF');
    expect(mine.role).toBe('recruit');
    expect(mine.requests).toEqual([]);
  });

  it('joins by invite, and closes the player’s other requests', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    const boss = await w.signUp('boss_2');
    const other = await w.service.createClan(boss.token, {
      name: 'Night Owls',
      tag: 'owl',
      venue: FIRST_VENUE_SLUG,
    });
    const nour = await w.signUp('nour_7');
    await w.service.askToJoin(nour.token, other.clan.id);
    expect((await w.service.myClan(nour.token)).requests).toHaveLength(1);
    await w.service.invite(leader.token, clan.id, { handle: 'nour_7' });
    const invited = await w.service.myClan(nour.token);
    expect(invited.invites).toHaveLength(1);
    await w.service.answerRequest(nour.token, invited.invites[0].id, true);
    const after = await w.service.myClan(nour.token);
    expect(after.clan?.tag).toBe('WLF');
    expect(after.invites).toEqual([]);
    expect(after.requests).toEqual([]);
  });

  it('keeps transfers to their windows, with a week’s cooldown', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    const nour = await w.signUp('nour_7');
    await w.service.invite(leader.token, clan.id, { handle: 'nour_7' });
    const { invites } = await w.service.myClan(nour.token);
    await w.service.answerRequest(nour.token, invites[0].id, true);

    w.at('2026-12-03T10:00:00Z');
    const left = await w.service.leaveClan(nour.token, clan.id);
    expect(left.clan).toBeNull();
    expect(left.cooldownUntil).toBe('2026-12-10T10:00:00.000Z');
    expect(left.career).toMatchObject([
      { tag: 'WLF', fromSeason: 1, toSeason: 1, current: false },
    ]);
    expect(await refusal(w.service.askToJoin(nour.token, clan.id))).toBe(
      'JOIN_REFUSED:cooldown',
    );
    w.at('2026-12-15T10:00:00Z');
    expect(await refusal(w.service.askToJoin(nour.token, clan.id))).toBe(
      'JOIN_REFUSED:window-closed',
    );
    // Founding a clan doesn't wait for a window.
    const founded = await w.service.createClan(nour.token, {
      name: 'Nour Squad',
      tag: 'nsq',
      venue: FIRST_VENUE_SLUG,
    });
    expect(founded.role).toBe('leader');
  });

  it('ranks roles: officers manage recruits, a leader hands over before leaving', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    const join = async (handle: string) => {
      const p = await w.signUp(handle);
      await w.service.invite(leader.token, clan.id, { handle });
      const { invites } = await w.service.myClan(p.token);
      await w.service.answerRequest(p.token, invites[0].id, true);
      return p;
    };
    const ali = await join('ali_1');
    const sami = await join('sami_3');
    await w.service.setRole(leader.token, clan.id, ali.id, { role: 'officer' });
    expect(
      await refusal(w.service.removeMember(sami.token, clan.id, ali.id)),
    ).toBe('ROLE_REFUSED:rank');
    await w.service.setRole(ali.token, clan.id, sami.id, { role: 'member' });
    expect(
      await refusal(
        w.service.setRole(ali.token, clan.id, sami.id, { role: 'officer' }),
      ),
    ).toBe('ROLE_REFUSED:rank');
    expect(await refusal(w.service.leaveClan(leader.token, clan.id))).toBe(
      'ROLE_REFUSED:leader-hand-over',
    );
    const handed = await w.service.setRole(leader.token, clan.id, ali.id, {
      role: 'leader',
    });
    const roles = Object.fromEntries(
      handed.members.map((m) => [m.handle, m.role]),
    );
    expect(roles).toEqual({
      lead_1: 'officer',
      ali_1: 'leader',
      sami_3: 'member',
    });
    await w.service.removeMember(ali.token, clan.id, sami.id);
    expect((await w.service.clan(ali.token, 'wlf')).members).toHaveLength(2);
  });

  it('disbands when the last member leaves, freeing the tag', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    await w.service.leaveClan(leader.token, clan.id);
    expect(await refusal(w.service.clan(leader.token, 'wlf'))).toBe(
      'NOT_FOUND',
    );
    w.at('2026-12-20T10:00:00Z');
    const again = await clanOf(w, 'new_1');
    expect(again.clan.tag).toBe('WLF');
  });
});

describe('clan chat', () => {
  it('posts, refuses insults and contact details, and slows floods', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    await w.service.postMessage(leader.token, clan.id, {
      text: '  Saturday 5 pm?  ',
    });
    const list = await w.service.messages(leader.token, clan.id, null);
    expect(list.map((m) => [m.handle, m.text, m.you])).toEqual([
      ['lead_1', 'Saturday 5 pm?', true],
    ]);
    expect(
      await refusal(
        w.service.postMessage(leader.token, clan.id, { text: 'ya 9a7ba' }),
      ),
    ).toBe('MESSAGE_BLOCKED:blocked');
    expect(
      await refusal(
        w.service.postMessage(leader.token, clan.id, {
          text: 'call 22 345 678',
        }),
      ),
    ).toBe('MESSAGE_BLOCKED:contact');
    for (let i = 0; i < 4; i++) {
      await w.service.postMessage(leader.token, clan.id, { text: `go ${i}` });
    }
    expect(
      await refusal(
        w.service.postMessage(leader.token, clan.id, { text: 'one more' }),
      ),
    ).toBe('RATE_LIMITED');
  });

  it('keeps chat away from minors and outsiders, and hides reported messages', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    const teen = await w.signUp('teen_1', 2011);
    const outsider = await w.signUp('out_1');
    expect((await w.service.myClan(teen.token)).chat).toBe(false);
    expect(await refusal(w.service.messages(teen.token, clan.id, null))).toBe(
      'CHAT_MINOR',
    );
    expect(
      await refusal(w.service.messages(outsider.token, clan.id, null)),
    ).toBe('FORBIDDEN');

    // One at a time: the fake passkey device answers the latest challenge.
    const members = [];
    for (const handle of ['m_one', 'm_two', 'm_three']) {
      const p = await w.signUp(handle);
      await w.service.invite(leader.token, clan.id, { handle });
      const { invites } = await w.service.myClan(p.token);
      await w.service.answerRequest(p.token, invites[0].id, true);
      members.push(p);
    }
    const message = await w.service.postMessage(members[0].token, clan.id, {
      text: 'hello',
    });
    expect(
      await w.service.reportMessage(members[1].token, message.id, {
        reason: 'abuse',
      }),
    ).toEqual({
      hidden: false,
    });
    await w.service.reportMessage(members[1].token, message.id, {
      reason: 'abuse',
    });
    await w.service.reportMessage(members[2].token, message.id, {
      reason: 'spam',
    });
    expect(
      await w.service.reportMessage(leader.token, message.id, {
        reason: 'other',
      }),
    ).toEqual({
      hidden: true,
    });
    expect(await w.service.messages(leader.token, clan.id, null)).toEqual([]);
  });
});

describe('meetings', () => {
  it('lets officers schedule, everyone answer, and members open the board', async () => {
    const w = world();
    const { leader, clan } = await clanOf(w);
    const nour = await w.signUp('nour_7');
    await w.service.invite(leader.token, clan.id, { handle: 'nour_7' });
    const { invites } = await w.service.myClan(nour.token);
    await w.service.answerRequest(nour.token, invites[0].id, true);

    const meeting = await w.service.createMeeting(leader.token, clan.id, {
      title: 'Saturday plan',
      agenda: 'Who takes the left corridor',
      startsAt: '2026-12-05T17:00:00Z',
      durationMin: 45,
    });
    expect(meeting.rsvp).toEqual({ yes: 1, maybe: 0, no: 0 });
    expect(
      await refusal(
        w.service.createMeeting(nour.token, clan.id, {
          title: 'Mine',
          startsAt: '2026-12-05T17:00:00Z',
          durationMin: 30,
        }),
      ),
    ).toBe('FORBIDDEN');
    expect(
      await refusal(
        w.service.createMeeting(leader.token, clan.id, {
          title: 'Past',
          startsAt: '2026-11-01T17:00:00Z',
          durationMin: 30,
        }),
      ),
    ).toBe('MEETING_INVALID:time');
    const answered = await w.service.rsvp(nour.token, meeting.id, {
      answer: 'maybe',
    });
    expect(answered).toMatchObject({
      rsvp: { yes: 1, maybe: 1, no: 0 },
      mine: 'maybe',
    });
    expect(
      (await w.service.meetings(nour.token, clan.id)).map((m) => m.title),
    ).toEqual(['Saturday plan']);

    const pass = await w.service.boardTicket(nour.token, meeting.id);
    expect(pass.path).toBe(`/v1/meetings/${meeting.id}/live`);
    const claims = await verifyTicket(
      SECRET,
      pass.ticket,
      meeting.id,
      new Date('2026-12-01T10:01:00Z'),
    );
    expect(claims?.playerId).toBe(nour.id);
    const outsider = await w.signUp('out_1');
    expect(
      await refusal(w.service.boardTicket(outsider.token, meeting.id)),
    ).toBe('FORBIDDEN');

    w.at('2026-12-05T18:00:00Z');
    expect(await w.service.meetings(nour.token, clan.id)).toEqual([]);
  });
});

describe('friends and clan boards', () => {
  it('rank the caller among friends or clan mates', async () => {
    const w = world();
    const { leader } = await clanOf(w);
    const board = await w.service.leaderboard(
      leader.token,
      FIRST_VENUE_SLUG,
      'clan',
      'all',
    );
    expect(board.scope).toBe('clan');
    expect(board.rows).toEqual([]);
    const friends = await w.service.leaderboard(
      leader.token,
      FIRST_VENUE_SLUG,
      'friends',
      'week',
    );
    expect(friends.scope).toBe('friends');
  });

  it('refuses insulting handles at sign-up', async () => {
    const w = world();
    expect(await refusal(w.signUp('zebra_99'))).toBe('resolved');
    expect(await refusal(w.signUp('zebi_99'))).toBe('HANDLE_INVALID:reserved');
  });
});
