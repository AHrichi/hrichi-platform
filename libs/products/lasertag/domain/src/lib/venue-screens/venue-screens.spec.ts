import * as v from 'valibot';
import { compileProfile } from '@ah/shared/assistant';
import { AGE_POLICIES } from '../age';
import type { MatchLog } from '../match/log';
import { guardianProblem } from './guardian';
import { lobbyCall } from './lobby';
import { BARQ_RECAP, type RecapFacts, recapLines } from './recap';

const NOW = new Date('2026-11-29T12:00:00Z');
const TN = AGE_POLICIES.TN;

const facts = (over: Partial<RecapFacts> = {}): RecapFacts => ({
  mode: 'team-deathmatch',
  won: true,
  draw: false,
  placement: 2,
  players: 8,
  mvp: false,
  tags: 4,
  deaths: 3,
  assists: 1,
  accuracy: 30,
  shots: 20,
  headshots: 0,
  longestStreak: 2,
  infections: 0,
  infectedAtS: null,
  durationS: 300,
  zone: 'n',
  zoneShare: 40,
  hasNemesis: true,
  hasVictim: true,
  ...over,
});

describe('the recap', () => {
  it('says the result, the best of the game, where, and invites back', () => {
    expect(recapLines(facts()).map((l) => l.key)).toEqual([
      'won',
      'tags',
      'zone',
      'next',
    ]);
    const big = recapLines(
      facts({
        mvp: true,
        longestStreak: 5,
        accuracy: 60,
        headshots: 4,
        assists: 4,
      }),
    );
    expect(big.map((l) => l.key)).toEqual([
      'won',
      'mvp',
      'streak',
      'sharp',
      'next',
    ]);
    expect(big[2]).toEqual({ key: 'streak', streak: 5 });
  });

  it('tells infection games by who survived', () => {
    const survived = recapLines(facts({ mode: 'infection', zone: null }));
    expect(survived.map((l) => l.key)).toContain('survived');
    const caught = recapLines(
      facts({
        mode: 'infection',
        infectedAtS: 74,
        infections: 3,
        won: false,
        zone: null,
      }),
    );
    expect(caught.map((l) => l.key)).toEqual([
      'lost',
      'infections',
      'infected',
      'next',
    ]);
  });

  it('gives the AI the facts only, and no tools', () => {
    const compiled = compileProfile(BARQ_RECAP);
    expect(compiled.specs).toEqual([]);
    expect(v.safeParse(BARQ_RECAP.context, facts()).success).toBe(true);
    expect(
      v.safeParse(BARQ_RECAP.context, { ...facts(), name: '@nour' }).success,
    ).toBe(true);
    // Unknown keys are dropped by the object schema, so names can't ride along.
    expect(
      v.parse(BARQ_RECAP.context, { ...facts(), name: '@nour' }),
    ).not.toHaveProperty('name');
    expect(BARQ_RECAP.system('ar')).toContain('Modern Standard Arabic');
    expect(BARQ_RECAP.system('en').length).toBeLessThan(1200);
  });
});

describe('the guardian flow', () => {
  const ask = (over: Partial<Parameters<typeof guardianProblem>[0]> = {}) =>
    guardianProblem(
      {
        guardianBirthYear: 1985,
        childBirthYear: 2016,
        children: 0,
        consent: true,
        ...over,
      },
      TN,
      NOW,
    );

  it('lets an adult add a child with consent', () => {
    expect(ask()).toBeNull();
    expect(ask({ childBirthYear: 2010 })).toBeNull();
  });

  it('refuses young guardians, adults as children, babies, too many, and no consent', () => {
    expect(ask({ guardianBirthYear: 2009 })).toBe('not-adult');
    expect(ask({ childBirthYear: 2000 })).toBe('not-a-minor');
    expect(ask({ childBirthYear: 2021 })).toBe('too-young');
    expect(ask({ childBirthYear: 2030 })).toBe('invalid-year');
    expect(ask({ children: 6 })).toBe('too-many');
    expect(ask({ consent: false })).toBe('no-consent');
  });
});

describe('lobby calls', () => {
  const log = (events: MatchLog['events']): MatchLog =>
    ({
      v: 1,
      mode: 'free-for-all',
      durationS: 60,
      seed: 1,
      simulated: true,
      events,
    }) as unknown as MatchLog;
  const names = ['Nour', 'Sami', 'Bot 3'];

  it('shouts the first tag, then streaks of three, for four seconds', () => {
    const l = log([
      ['k', 1000, 0, 1, []],
      ['k', 3000, 0, 2, []],
      ['k', 9000, 0, 1, []],
      ['k', 10000, 1, 0, []],
      ['k', 11000, 0, 2, []],
    ]);
    expect(lobbyCall(l, names, 1500)).toEqual({
      kind: 'first-tag',
      name: 'Nour',
    });
    expect(lobbyCall(l, names, 6000)).toBeNull();
    expect(lobbyCall(l, names, 9500)).toEqual({
      kind: 'streak',
      name: 'Nour',
      count: 3,
    });
    // Sami tagged Nour, so her next tag is no streak; the old call fades.
    expect(lobbyCall(l, names, 13500)).toBeNull();
  });

  it('shouts infections', () => {
    const l = log([['i', 2000, 2, 0]]);
    expect(lobbyCall(l, names, 2500)).toEqual({
      kind: 'infected',
      name: 'Bot 3',
    });
  });
});
