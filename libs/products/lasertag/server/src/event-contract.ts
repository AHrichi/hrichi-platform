import { type ArenaPlan, newId } from '@ah/products/lasertag/domain';
import type { Audience, EventChange, EventRow } from './lib/event-repository';
import { FIRST_MAP, FIRST_VENUE } from './lib/first-venue';
import type { LasertagRepository } from './lib/repository';

type Suite = (name: string, body: () => void) => void;
type Test = (name: string, body: () => Promise<void>) => void;
interface Expect {
  (value: unknown): {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toHaveLength(length: number): void;
  };
}

const T0 = '2026-12-27T10:00:00.000Z';
const T1 = '2026-12-27T11:00:00.000Z';

const plan = (name: string): ArenaPlan => ({
  v: 1,
  name,
  widthM: 20,
  lengthM: 10,
  wallM: 2,
  roof: 'open',
  doors: [{ side: 's', at: 9 }],
  pieces: [{ kind: 'wall', x: 6, y: 3, turn: 'v' }],
  red: { x: 0, y: 4 },
  blue: { x: 18, y: 4 },
});

/** What every store must do with arenas, evenings, their news and phones. */
export function runEventContract(
  name: string,
  make: () => Promise<LasertagRepository> | LasertagRepository,
  { describe, it, expect }: { describe: Suite; it: Test; expect: Expect },
): void {
  const venueId = FIRST_VENUE.id;
  const person = async (repo: LasertagRepository, handle: string) => {
    const id = newId();
    await repo.insertPlayer({
      id,
      handle,
      handleKey: handle,
      displayName: handle,
      language: 'ar',
      country: 'TN',
      birthYear: 1990,
      minor: false,
      badgeKey: 'k'.repeat(43),
      createdAt: T0,
    });
    return id;
  };
  const evening = async (
    repo: LasertagRepository,
    change: Partial<EventRow> = {},
  ) => {
    const row: EventRow = {
      id: newId(),
      venueId,
      kind: 'demo',
      title: 'First evening',
      place: 'The football field',
      mapUrl: null,
      start: '2027-01-08T18:00:00.000Z',
      end: '2027-01-08T21:00:00.000Z',
      places: 2,
      price: null,
      theme: 'circus',
      note: '',
      status: 'draft',
      createdBy: 'boss',
      createdAt: T0,
      ...change,
    };
    await repo.insertEvent(row);
    return row;
  };
  const news = (eventId: string, kind: 'announced' | 'message' = 'message') =>
    ({ id: newId(), eventId, kind, text: 'Hi', at: T1, by: 'boss' }) as const;
  const phone = (n: number, playerId: string, at = T0) => ({
    endpoint: `https://web.push.apple.com/${n}`,
    playerId,
    p256dh: 'B'.repeat(87),
    auth: 'a'.repeat(22),
    at,
  });

  describe(`${name} event contract`, () => {
    it('keeps drawings, the latest change first', async () => {
      const repo = await make();
      const row = (id: string, title: string, updatedAt: string) => ({
        id,
        venueId,
        plan: plan(title),
        updatedAt,
        updatedBy: 'boss',
      });
      const [a, b] = [newId(), newId()];
      await repo.saveArena(row(a, 'Zigzag', T0));
      await repo.saveArena(row(b, 'Ring', T1));
      expect((await repo.arenasOf(venueId)).map((x) => x.plan.name)).toEqual([
        'Ring',
        'Zigzag',
      ]);
      await repo.saveArena(row(a, 'Zigzag 2', '2026-12-27T12:00:00.000Z'));
      expect((await repo.arenasOf(venueId))[0]).toEqual(
        row(a, 'Zigzag 2', '2026-12-27T12:00:00.000Z'),
      );
      expect(await repo.deleteArena('elsewhere', a)).toBe(false);
      expect(await repo.deleteArena(venueId, a)).toBe(true);
      expect(await repo.arenasOf(venueId)).toHaveLength(1);
    });

    it('sets a map up to a drawing, until it is measured again', async () => {
      const repo = await make();
      await repo.setMapPlan(FIRST_MAP.id, plan('Zigzag'));
      expect((await repo.mapsOf(venueId))[0]).toEqual({
        ...FIRST_MAP,
        plan: plan('Zigzag'),
        size: { widthM: 20, lengthM: 10 },
      });
      await repo.setMapPlan(FIRST_MAP.id, null);
      expect((await repo.mapsOf(venueId))[0].plan).toBeNull();
      expect((await repo.mapsOf(venueId))[0].size).toEqual({
        widthM: 20,
        lengthM: 10,
      });
      await repo.setMapPlan(FIRST_MAP.id, plan('Zigzag'));
      await repo.setMapSize(FIRST_MAP.id, { widthM: 24.5, lengthM: 18 });
      expect((await repo.mapsOf(venueId))[0]).toEqual({
        ...FIRST_MAP,
        size: { widthM: 24.5, lengthM: 18 },
      });
    });

    it('keeps what is open and what is worn apart', async () => {
      const repo = await make();
      expect(await repo.launchOf(venueId)).toEqual({
        features: null,
        theme: null,
      });
      await repo.saveTheme(venueId, 'neon');
      await repo.saveLaunch(venueId, '["heatmap"]');
      expect(await repo.launchOf(venueId)).toEqual({
        features: '["heatmap"]',
        theme: 'neon',
      });
      await repo.saveLaunch(venueId, null);
      await repo.saveTheme(venueId, null);
      expect(await repo.launchOf(venueId)).toEqual({
        features: null,
        theme: null,
      });
    });

    it('keeps events and lists those still to end', async () => {
      const repo = await make();
      const late = await evening(repo);
      const early = await evening(repo, {
        start: '2027-01-02T18:00:00.000Z',
        end: '2027-01-02T19:00:00.000Z',
        price: 5000,
        mapUrl: 'https://maps.example/x',
        theme: null,
      });
      const counts = { going: 0, drawn: false };
      expect(await repo.eventById(early.id)).toEqual({ ...early, ...counts });
      expect((await repo.eventsOf(venueId, T0)).map((e) => e.id)).toEqual([
        early.id,
        late.id,
      ]);
      expect(
        (await repo.eventsOf(venueId, early.end)).map((e) => e.id),
      ).toEqual([late.id]);
      const change: EventChange = {
        kind: 'tournament',
        title: 'Moved',
        place: 'The school hall',
        mapUrl: 'https://maps.example/y',
        start: '2027-01-09T18:00:00.000Z',
        end: '2027-01-09T22:00:00.000Z',
        places: 30,
        price: 8000,
        theme: 'neon',
        note: 'Bring water',
      };
      await repo.changeEvent(late.id, change);
      expect(await repo.eventById(late.id)).toEqual({
        ...late,
        ...change,
        ...counts,
      });
      expect(await repo.setEventStatus(late.id, 'announced', 'cancelled')).toBe(
        false,
      );
      expect(await repo.setEventStatus(late.id, 'draft', 'announced')).toBe(
        true,
      );
      expect(await repo.deleteDraft(late.id)).toBe(false);
      expect(await repo.deleteDraft(early.id)).toBe(true);
      expect(await repo.eventById(early.id)).toBeNull();
    });

    it('gives places out until none is left', async () => {
      const repo = await make();
      const { id } = await evening(repo, { status: 'announced' });
      const [a, b, c] = [
        await person(repo, 'aa'),
        await person(repo, 'bb'),
        await person(repo, 'cc'),
      ];
      expect(await repo.addGoing(id, a, T0, 2)).toBe(true);
      expect(await repo.addGoing(id, b, T0, 2)).toBe(true);
      expect(await repo.addGoing(id, c, T0, 2)).toBe(false);
      // Once in, asking again is fine even when it is full.
      expect(await repo.addGoing(id, a, T1, 2)).toBe(true);
      expect((await repo.eventById(id))?.going).toBe(2);
      expect(await repo.goingOf(a, venueId)).toEqual([id]);
      expect(await repo.goingOf(c, venueId)).toEqual([]);
      await repo.removeGoing(id, a);
      expect(await repo.addGoing(id, c, T1, 2)).toBe(true);
    });

    it('saves a tournament only over the one that was read', async () => {
      const repo = await make();
      const { id } = await evening(repo);
      expect(await repo.tournamentOf(id)).toEqual({ json: null, rev: 0 });
      expect(await repo.saveTournament(id, '{"a":1}', 0)).toBe(true);
      expect(await repo.saveTournament(id, '{"a":2}', 0)).toBe(false);
      expect(await repo.tournamentOf(id)).toEqual({ json: '{"a":1}', rev: 1 });
      expect((await repo.eventById(id))?.drawn).toBe(true);
      expect(await repo.saveTournament(id, null, 1)).toBe(true);
      expect((await repo.eventById(id))?.drawn).toBe(false);
    });

    it('tells followers once, in their inbox', async () => {
      const repo = await make();
      const { id } = await evening(repo);
      const [a, b] = [await person(repo, 'aa'), await person(repo, 'bb')];
      expect(await repo.isFollowing(venueId, a)).toBe(false);
      await repo.setFollowing(venueId, a, T0);
      await repo.setFollowing(venueId, a, T1);
      await repo.setFollowing(venueId, b, T0);
      await repo.setFollowing(venueId, b, null);
      expect(await repo.isFollowing(venueId, a)).toBe(true);
      expect(await repo.reach(venueId)).toEqual({ followers: 1, phones: 0 });

      const notice = {
        kind: 'event-announced' as const,
        data: { eventId: id, title: 'First evening' },
      };
      const followers: Audience = { kind: 'followers', venueId };
      const first = news(id, 'announced');
      expect(await repo.insertNews(first, followers, notice)).toBe(true);
      expect(
        await repo.insertNews(news(id, 'announced'), followers, notice),
      ).toBe(false);
      const [line, ...more] = await repo.noticesOf(a, 10);
      expect(more).toHaveLength(0);
      expect(line).toEqual({
        ...notice,
        id: line.id,
        playerId: a,
        createdAt: T1,
        readAt: null,
      });
      expect(/^[0-9a-f-]{36}$/.test(line.id)).toBe(true);
      expect(await repo.noticesOf(b, 10)).toHaveLength(0);
      expect(await repo.newsOf(venueId, T0)).toEqual([
        { ...first, people: 1, after: '', phones: 0, missed: 0, done: false },
      ]);
      // A message goes to those coming: nobody here.
      await repo.insertNews(
        { ...news(id), at: '2026-12-27T12:00:00.000Z' },
        { kind: 'going', eventId: id },
        { ...notice, kind: 'event-message' },
      );
      expect((await repo.newsOf(venueId, T0)).map((n) => n.people)).toEqual([
        1, 0,
      ]);
    });

    it('walks through the phones, a few at a time, once', async () => {
      const repo = await make();
      const { id } = await evening(repo);
      const [a, b, c] = [
        await person(repo, 'aa'),
        await person(repo, 'bb'),
        await person(repo, 'cc'),
      ];
      for (const who of [a, b]) await repo.setFollowing(venueId, who, T0);
      await repo.savePhone(phone(1, a), 5);
      await repo.savePhone(phone(2, b), 5);
      await repo.savePhone(phone(3, a), 5);
      await repo.savePhone(phone(4, c), 5);
      expect(await repo.reach(venueId)).toEqual({ followers: 2, phones: 3 });
      const to: Audience = { kind: 'followers', venueId };
      const some = await repo.phonesFor(to, '', 2);
      expect(some).toEqual([
        { ...phone(1, a), language: 'ar' },
        { ...phone(2, b), language: 'ar' },
      ]);
      const rest = await repo.phonesFor(to, some[1].endpoint, 2);
      expect(rest.map((p) => p.endpoint)).toEqual([phone(3, a).endpoint]);

      const item = news(id, 'announced');
      await repo.insertNews(item, to, { kind: 'event-announced', data: {} });
      expect(await repo.claimNews(item.id, '', 'x', false)).toBe(true);
      expect(await repo.claimNews(item.id, '', 'x', false)).toBe(false);
      await repo.countNews(item.id, 2, 1);
      expect(await repo.claimNews(item.id, 'x', 'y', true)).toBe(true);
      expect(await repo.claimNews(item.id, 'y', 'z', true)).toBe(false);
      expect(await repo.newsById(item.id)).toEqual({
        ...item,
        people: 2,
        after: 'y',
        phones: 2,
        missed: 1,
        done: true,
      });
    });

    it('keeps a player’s last phones, and moves one to its new owner', async () => {
      const repo = await make();
      const [a, b] = [await person(repo, 'aa'), await person(repo, 'bb')];
      for (const who of [a, b]) await repo.setFollowing(venueId, who, T0);
      const to: Audience = { kind: 'followers', venueId };
      const all = async () =>
        (await repo.phonesFor(to, '', 50)).map((p) => [
          p.endpoint.slice(-1),
          p.playerId === a ? 'a' : 'b',
        ]);
      for (let n = 1; n <= 4; n++) {
        await repo.savePhone(phone(n, a, `2026-12-27T1${n}:00:00.000Z`), 3);
      }
      expect(await all()).toEqual([
        ['2', 'a'],
        ['3', 'a'],
        ['4', 'a'],
      ]);
      await repo.savePhone(phone(3, b), 3);
      await repo.deletePhones([phone(2, a).endpoint, phone(3, b).endpoint], a);
      expect(await all()).toEqual([
        ['3', 'b'],
        ['4', 'a'],
      ]);
      await repo.deletePhones([phone(3, b).endpoint]);
      expect(await all()).toEqual([['4', 'a']]);
    });

    it('forgets an erased player', async () => {
      const repo = await make();
      const { id } = await evening(repo, { status: 'announced' });
      const a = await person(repo, 'aa');
      await repo.setFollowing(venueId, a, T0);
      await repo.addGoing(id, a, T0, 5);
      await repo.savePhone(phone(1, a), 5);
      await repo.erasePlayer(a);
      expect(await repo.reach(venueId)).toEqual({ followers: 0, phones: 0 });
      expect((await repo.eventById(id))?.going).toBe(0);
      expect(await repo.isFollowing(venueId, a)).toBe(false);
    });
  });
}
