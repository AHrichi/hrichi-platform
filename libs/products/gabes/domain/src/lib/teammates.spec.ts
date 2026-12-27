import {
  atThePark,
  byAnswer,
  initials,
  type Landmark,
  minutesSince,
  nearestLandmark,
  type Nudge,
  nudgeRounds,
  pictured,
  placeAge,
  spreadOut,
  teamOrder,
  type Teammate,
  tidyWords,
  waitingFor,
  worthSending,
} from './teammates';

const NOW = new Date('2027-01-02T10:00:00Z');
const ago = (minutes: number) =>
  new Date(NOW.getTime() - minutes * 60_000).toISOString();

const nudge = (id: string, over: Partial<Nudge> = {}): Nudge => ({
  id,
  kind: 'call',
  words: null,
  fromId: 'a',
  fromName: 'A',
  toId: 'me',
  toName: 'Me',
  at: ago(1),
  answer: null,
  answeredAt: null,
  round: null,
  ...over,
});

const mate = (id: string, over: Partial<Teammate> = {}): Teammate => ({
  id,
  fullName: id,
  role: { ar: '', fr: '', en: '' },
  opens: true,
  hears: true,
  sees: false,
  seenAt: null,
  until: null,
  place: null,
  ...over,
});

describe('own words (ADR-0067)', () => {
  it('are kept on one line, with no spare spaces', () => {
    expect(tidyWords('  Come to\n the   park ')).toBe('Come to the park');
    expect(tidyWords(' \n ')).toBe('');
  });

  it.each([
    ['🌴 Come to the park', '🌴', 'Come to the park'],
    ['☕️Break', '☕️', 'Break'],
    ['👷🏽‍♀️ On site', '👷🏽‍♀️', 'On site'],
    ['Come to the park 🌴', null, 'Come to the park 🌴'],
    ['🚨 اجتماع طارئ', '🚨', 'اجتماع طارئ'],
    // Nothing else to read: the emoji is the words.
    ['🎉', null, '🎉'],
    ['10 minutes', null, '10 minutes'],
  ])('%s: its picture is %s', (words, picture, text) => {
    expect(pictured(words)).toEqual({ picture, text });
  });
});

describe('nudges', () => {
  it('asks for an answer to the ones to me, not answered, of the last two hours', () => {
    const all = [
      nudge('old', { at: ago(121) }),
      nudge('first', { at: ago(30) }),
      nudge('mine', { fromId: 'me', toId: 'a' }),
      nudge('answered', { answer: 'ok', answeredAt: ago(0) }),
      nudge('last', { at: ago(2) }),
    ];
    expect(waitingFor(all, 'me', NOW).map((n) => n.id)).toEqual([
      'last',
      'first',
    ]);
  });
});

describe('a nudge to the whole team (ADR-0068)', () => {
  const team = [
    nudge('call', { fromId: 'me', toId: 'a' }),
    nudge('m1', { round: 'm', toId: 'a' }),
    nudge('m2', { round: 'm', toId: 'b', answer: 'later' }),
    nudge('hello', { toId: 'me' }),
    nudge('m3', { round: 'm', toId: 'c', answer: 'coming' }),
    nudge('m4', { round: 'm', toId: 'd', answer: 'coming' }),
  ];
  const ids = (nudges: readonly Nudge[]) => nudges.map((n) => n.id);

  it('is one thing said, where its first one is', () => {
    expect(nudgeRounds(team).map(ids)).toEqual([
      ['call'],
      ['m1', 'm2', 'm3', 'm4'],
      ['hello'],
    ]);
    expect(nudgeRounds([])).toEqual([]);
  });

  it('says who is coming first, and who is silent last', () => {
    const [, round] = nudgeRounds(team);
    expect(byAnswer(round).map((g) => [g.answer, ids(g.nudges)])).toEqual([
      ['coming', ['m3', 'm4']],
      ['later', ['m2']],
      [null, ['m1']],
    ]);
  });
});

describe('places', () => {
  it('says how old a place is', () => {
    expect([0, 2, 3, 15, 16].map((m) => placeAge(ago(m), NOW))).toEqual([
      'live',
      'live',
      'recent',
      'recent',
      'old',
    ]);
    expect(minutesSince(ago(7.9), NOW)).toBe(7);
    // The phone's clock is a little ahead of the server's.
    expect(minutesSince(ago(-1), NOW)).toBe(0);
  });

  it('tells the server a move or a minute, not every reading', () => {
    const at = { lat: 33.88, lon: 10.1, accuracyM: 8 };
    const last = { ...at, at: 0 };
    const moved = { ...at, lat: 33.8802 }; // 22 m
    expect(worthSending(null, at, 0)).toBe(true);
    expect(worthSending(last, moved, 5_000)).toBe(false);
    expect(worthSending(last, moved, 12_000)).toBe(true);
    expect(worthSending(last, at, 30_000)).toBe(false);
    expect(worthSending(last, at, 60_000)).toBe(true);
    // The same 22 m, on a phone sure to 50 m: that isn't a move.
    expect(worthSending(last, { ...moved, accuracyM: 50 }, 30_000)).toBe(false);
    // The GPS has warmed up.
    expect(
      worthSending({ ...last, accuracyM: 60 }, { ...at, accuracyM: 6 }, 12_000),
    ).toBe(true);
  });

  it('says what someone is near', () => {
    const marks: Landmark[] = [
      { id: 't1', name: 'T1', lat: 33.88, lon: 10.1 },
      { id: 't2', name: 'T2', lat: 33.8803, lon: 10.1 },
    ];
    const near = (lat: number) =>
      nearestLandmark({ lat, lon: 10.1 }, marks)?.landmark.id ?? null;
    expect(near(33.88005)).toBe('t1');
    expect(near(33.8802)).toBe('t2');
    expect(near(33.881)).toBeNull();
    expect(nearestLandmark({ lat: 33.88, lon: 10.1 }, [])).toBeNull();
  });

  it('opens on the people at the park, not on who is in town', () => {
    const park = { lat: 33.88, lon: 10.1 };
    const here = { lat: 33.885, lon: 10.1 };
    const town = { lat: 33.93, lon: 10.1 };
    expect(atThePark([here, town], park)).toEqual([here]);
  });
});

describe('the markers', () => {
  it('move apart when they would cover each other, and only then', () => {
    const far = { x: 100, y: 0 };
    const apart = spreadOut([{ x: 0, y: 0 }, far, { x: 2, y: 0 }], 30);
    expect(apart[1]).toBe(far);
    const [a, , b] = apart;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(30);
    // Five on the same spot: each has its room.
    const five = spreadOut(
      Array.from({ length: 5 }, () => ({ x: 7, y: 7 })),
      30,
    );
    five.forEach((p, i) =>
      five.slice(0, i).forEach((q) => {
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(29.9);
      }),
    );
  });
});

describe('the list', () => {
  it('puts me first, then who is on the map, then the rest by name', () => {
    const place = (minutes: number) => ({
      place: { lat: 0, lon: 0, accuracyM: 5, at: ago(minutes) },
    });
    const team = [
      mate('Rim'),
      mate('Zied', place(9)),
      mate('Ali'),
      mate('Me'),
      mate('Sami', place(1)),
    ];
    expect(teamOrder(team, 'Me').map((t) => t.id)).toEqual([
      'Me',
      'Sami',
      'Zied',
      'Ali',
      'Rim',
    ]);
  });

  it('makes initials of a name in either alphabet', () => {
    expect(initials('Yassine B.')).toBe('YB');
    expect(initials('  ines ')).toBe('I');
    expect(initials('Mohamed Ali Ben Salah')).toBe('MS');
    expect(initials('أحمد حريشي')).toBe('أ\u200cح');
    expect(initials('—')).toBe('');
  });
});
