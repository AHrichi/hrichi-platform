import type { SupabaseClient } from '@supabase/supabase-js';
import { DemoTeammates } from './demo-teammates';
import { SupabaseTeammates } from './teammate-remote';

/** A client that answers each call to the database, and keeps what was asked. */
function client(answers: Record<string, unknown>) {
  const asked: [string, unknown][] = [];
  const rpc = async (name: string, args?: unknown) => {
    asked.push([name, args]);
    const answer = answers[name];
    return answer instanceof Error
      ? { data: null, error: { message: answer.message, code: 'P0001' } }
      : { data: answer ?? null, error: null };
  };
  return {
    asked,
    remote: new SupabaseTeammates(
      async () => ({ rpc }) as unknown as SupabaseClient,
    ),
  };
}

const ROW = {
  id: 'a',
  full_name: 'Ines K.',
  role_id: 'operator',
  role_name: { ar: '', fr: '', en: 'Operator' },
  opens: true,
  hears: true,
  sees: false,
  seen_at: '2027-01-02T10:00:00+01:00',
  lat: 33.88,
  lon: 10.1,
  accuracy_m: 7,
  placed_at: '2027-01-02T10:01:00+01:00',
  since: '2027-01-02T09:00:00+01:00',
  until: '2027-01-02T17:00:00+01:00',
};

describe('the team on the server', () => {
  it('reads each person, with a place only when there is one', async () => {
    const { remote } = client({
      teammates: [
        ROW,
        { ...ROW, id: 'b', lat: null, lon: null, placed_at: null, until: null },
      ],
    });
    const [a, b] = await remote.team();
    expect(a).toMatchObject({
      fullName: 'Ines K.',
      seenAt: '2027-01-02T09:00:00.000Z',
      until: '2027-01-02T16:00:00.000Z',
      place: {
        lat: 33.88,
        lon: 10.1,
        accuracyM: 7,
        at: '2027-01-02T09:01:00.000Z',
      },
    });
    expect(b).toMatchObject({ place: null, until: null });
  });

  it('sends a place under the names the database asks for', async () => {
    const { remote, asked } = client({
      share_my_place: '2027-01-02T17:00:00+01:00',
      here_is_my_place: null,
    });
    expect(await remote.share(480)).toBe('2027-01-02T16:00:00.000Z');
    // Null: no longer shared, so this phone stops.
    expect(
      await remote.here({ lat: 33.88, lon: 10.1, accuracyM: 7.123 }),
    ).toBeNull();
    await remote.stopSharing();
    expect(asked).toEqual([
      ['share_my_place', { minutes: 480 }],
      ['here_is_my_place', { lat: 33.88, lon: 10.1, accuracy_m: 7.1 }],
      ['stop_sharing_my_place', undefined],
    ]);
  });

  it('says why a nudge was refused', async () => {
    const { remote, asked } = client({ nudge_teammate: new Error('too-soon') });
    await expect(remote.nudge('b', 'come')).rejects.toThrow('too-soon');
    expect(asked).toEqual([['nudge_teammate', { target: 'b', kind: 'come' }]]);
  });
});

describe('nudges in one’s own words, on the server', () => {
  it('uses the names the database asks for', async () => {
    const kept = {
      id: 'w',
      words: 'Come to the park',
      everyone: false,
      removable: true,
    };
    const { remote, asked } = client({
      my_nudge_words: [kept],
      add_nudge_words: 'w',
      remove_nudge_words: true,
      nudge_with_words: { hears: false },
    });
    expect(await remote.words()).toEqual([kept]);
    expect(await remote.addWords('Come to the park', false)).toBe('w');
    expect(await remote.nudgeWith('b', 'w')).toEqual({ hears: false });
    expect(await remote.removeWords('w')).toBe(true);
    expect(asked).toEqual([
      ['my_nudge_words', undefined],
      ['add_nudge_words', { words: 'Come to the park', everyone: false }],
      ['nudge_with_words', { target: 'b', words: 'w' }],
      ['remove_nudge_words', { id: 'w' }],
    ]);
  });

  it('says one thing to the whole team: a kind, or words', async () => {
    const { remote, asked } = client({ nudge_team: { told: 5 } });
    await remote.nudgeTeam('come');
    await remote.nudgeTeam({ id: 'w' });
    expect(asked).toEqual([
      ['nudge_team', { kind: 'come', words: null }],
      ['nudge_team', { kind: null, words: 'w' }],
    ]);
    const { remote: refused } = client({ nudge_team: new Error('too-soon') });
    await expect(refused.nudgeTeam('come')).rejects.toThrow('too-soon');
  });

  it('reads a nudge from before there were any', async () => {
    const row = {
      id: 'n',
      kind: 'come',
      sender: 'a',
      sender_name: 'A',
      target: 'b',
      target_name: 'B',
      at: '2027-01-02T10:00:00+01:00',
      answer: null,
      answered_at: null,
    };
    const { remote } = client({
      my_nudges: [row, { ...row, kind: 'own', words: 'Lunch', round: 'r' }],
    });
    expect((await remote.nudges()).map((n) => [n.words, n.round])).toEqual([
      [null, null],
      ['Lunch', 'r'],
    ]);
  });
});

describe('the demo’s team', () => {
  let now = Date.parse('2027-01-02T10:00:00Z');
  const demo = () => new DemoTeammates(() => now);

  it('answers a nudge after a moment, and not twice in a row', async () => {
    const team = demo();
    await team.nudge('demo-staff-3', 'come');
    expect((await team.nudges())[0]).toMatchObject({ answer: null });
    await expect(team.nudge('demo-staff-3', 'call')).rejects.toThrow(
      'too-soon',
    );
    now += 5_000;
    expect((await team.nudges())[0]).toMatchObject({ answer: 'coming' });
  });

  it('says hello back once: a nudge to answer', async () => {
    const team = demo();
    await team.nudge('demo-staff-2', 'hello');
    now += 5_000;
    await team.nudges();
    const mine = (await team.nudges()).filter((n) => n.toId === 'demo-staff-1');
    expect(mine).toMatchObject([{ kind: 'hello', answer: null }]);
    expect(await team.answer(mine[0].id, 'ok')).toBe(true);
    expect(await team.answer(mine[0].id, 'later')).toBe(false);
  });

  it('hears from the whole team, but for who is away', async () => {
    const team = demo();
    await team.nudge('demo-staff-3', 'call');
    await team.nudgeTeam('hello');
    await expect(team.nudgeTeam('come')).rejects.toThrow('too-soon');
    now += 5_000;
    const sent = (await team.nudges()).filter((n) => n.round);
    expect(sent.map((n) => [n.toId, n.answer])).toEqual([
      ['demo-staff-2', 'ok'],
      ['demo-staff-3', 'coming'],
      ['demo-staff-4', 'coming'],
      ['demo-staff-5', null],
      ['demo-staff-6', null],
    ]);
    // Nobody says hello back to a nudge that wasn't only for them.
    expect((await team.nudges()).every((n) => n.toId !== 'demo-staff-1')).toBe(
      true,
    );
    now += 60_000;
    await team.nudgeTeam({ id: 'demo-words-0' });
    expect((await team.nudges())[0].words).toBe('🌴 Rendez-vous au parc');
    await expect(team.nudgeTeam({ id: 'gone' })).rejects.toThrow(
      'no-such-words',
    );
  });

  it('keeps a list of words, and says them', async () => {
    const team = demo();
    const id = await team.addWords('Lunch', false);
    expect(await team.addWords('LUNCH', true)).toBe(id);
    expect((await team.words()).map((w) => w.words)).toContain('LUNCH');
    await team.nudgeWith('demo-staff-3', id);
    expect((await team.nudges())[0]).toMatchObject({
      kind: 'own',
      words: 'LUNCH',
    });
    expect(await team.removeWords(id)).toBe(true);
    expect(await team.removeWords(id)).toBe(false);
    await expect(team.nudgeWith('demo-staff-2', id)).rejects.toThrow(
      'no-such-words',
    );
  });

  it('shares my place until the time is up', async () => {
    const team = demo();
    const at = { lat: 33.88, lon: 10.1, accuracyM: 5 };
    expect(await team.here(at)).toBeNull();
    await team.share(60);
    expect(await team.here(at)).not.toBeNull();
    const me = async () => (await team.team())[0];
    expect((await me()).place).toMatchObject(at);
    now += 61 * 60_000;
    expect(await team.here(at)).toBeNull();
    expect((await me()).until).toBeNull();
  });
});
