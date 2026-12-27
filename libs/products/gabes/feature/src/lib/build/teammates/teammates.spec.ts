import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoParkRemote,
  ParkDatabase,
  type Reading,
  RemoteError,
  type TeammateRemote,
} from '@ah/products/gabes/data-access';
import {
  ALL_PERMISSIONS,
  type AppPermission,
  GABES_AT,
  type Nudge,
  type NudgeAnswer,
  type NudgeKind,
  type NudgeWords,
  type Teammate,
} from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { PlaceSharing } from './place-sharing';
import { TEAMMATES_COPY } from './teammates-i18n';
import { TEAMMATE_REMOTE } from './teammates-store';

const ME = 'demo-staff-1';
const KEPT = 'gabes-sharing';
const HOUR = 3_600_000;

const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const mate = (id: string, over: Partial<Teammate> = {}): Teammate => ({
  id,
  fullName: `${id} X.`,
  role: { ar: 'عامل', fr: 'Équipe', en: 'Crew' },
  opens: true,
  hears: true,
  sees: false,
  seenAt: null,
  until: null,
  place: null,
  ...over,
});

const nudge = (over: Partial<Nudge> = {}): Nudge => ({
  id: 'n1',
  kind: 'come',
  words: null,
  fromId: 'ines',
  fromName: 'ines X.',
  toId: ME,
  toName: 'Me',
  at: ago(1),
  answer: null,
  answeredAt: null,
  round: null,
  ...over,
});

class FakeTeam implements TeammateRemote {
  readonly demo = false;
  mates: Teammate[] = [];
  list: Nudge[] = [];
  sent: [string, NudgeKind][] = [];
  sentWords: [string, string][] = [];
  toAll: (NudgeKind | string)[] = [];
  mine: NudgeWords[] = [];
  places: Reading[] = [];
  until: string | null = null;
  failing: RemoteError | null = null;
  private check() {
    if (this.failing) throw this.failing;
  }
  async team() {
    this.check();
    return this.mates;
  }
  async nudges() {
    this.check();
    return this.list;
  }
  async nudge(to: string, kind: NudgeKind) {
    this.check();
    this.sent.push([to, kind]);
    return { hears: this.mates.find((m) => m.id === to)?.hears ?? false };
  }
  async nudgeWith(to: string, wordsId: string) {
    this.check();
    this.sentWords.push([to, wordsId]);
    return { hears: true };
  }
  async nudgeTeam(say: NudgeKind | Pick<NudgeWords, 'id'>) {
    this.check();
    this.toAll.push(typeof say === 'string' ? say : say.id);
  }
  async words() {
    this.check();
    return this.mine;
  }
  async addWords(words: string, everyone: boolean) {
    this.check();
    const id = `w${this.mine.length + 1}`;
    this.mine = [...this.mine, { id, words, everyone, removable: true }];
    return id;
  }
  async removeWords(id: string) {
    this.check();
    this.mine = this.mine.filter((w) => w.id !== id);
    return true;
  }
  async answer(id: string, answer: NudgeAnswer) {
    this.check();
    this.list = this.list.map((n) => (n.id === id ? { ...n, answer } : n));
    return true;
  }
  async share(minutes: number) {
    this.check();
    this.until = new Date(Date.now() + minutes * 60_000).toISOString();
    return this.until;
  }
  async here(at: Reading) {
    this.check();
    if (this.until) this.places.push(at);
    return this.until;
  }
  async stopSharing() {
    this.check();
    this.until = null;
  }
}

/** A phone's GPS: says where it is when told to. */
class FakeGps {
  refuses = false;
  watchers = new Map<number, PositionCallback>();
  private n = 0;
  at = GABES_AT;
  private position(): GeolocationPosition {
    const { lat, lon } = this.at;
    return {
      coords: { latitude: lat, longitude: lon, accuracy: 6 },
      timestamp: Date.now(),
    } as GeolocationPosition;
  }
  getCurrentPosition(yes: PositionCallback, no?: PositionErrorCallback) {
    if (this.refuses) no?.({ code: 1 } as GeolocationPositionError);
    else yes(this.position());
  }
  watchPosition(yes: PositionCallback) {
    this.watchers.set(++this.n, yes);
    return this.n;
  }
  clearWatch(id: number) {
    this.watchers.delete(id);
  }
}

let team: FakeTeam;
let gps: FakeGps;
let harness: RouterTestingHarness;
let n = 0;

async function settle(rounds = 30) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

async function open(
  path = '/today/teammates',
  permissions: readonly AppPermission[] = ALL_PERMISSIONS,
): Promise<HTMLElement> {
  const park = new DemoParkRemote();
  const me = await park.me();
  park.me = async () => (me ? { ...me, permissions: [...permissions] } : null);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: park },
      {
        provide: PARK_DATABASE,
        useValue: new ParkDatabase(`teammates-test-${++n}`),
      },
      { provide: TEAMMATE_REMOTE, useValue: team },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  harness = await RouterTestingHarness.create(path);
  await settle();
  return harness.fixture.nativeElement as HTMLElement;
}

const button = (root: ParentNode, text: string) =>
  [...root.querySelectorAll<HTMLElement>('button')].find(
    (b) =>
      b.textContent?.trim() === text || b.getAttribute('aria-label') === text,
  );
const said = (e: Element | null | undefined) =>
  (e?.textContent ?? '').replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ');
const row = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll('.people li')].find((li) =>
    said(li).includes(name),
  );

beforeEach(() => {
  localStorage.clear();
  team = new FakeTeam();
  gps = new FakeGps();
  Object.defineProperty(navigator, 'geolocation', {
    value: gps,
    configurable: true,
  });
  team.mates = [
    mate(ME, { fullName: 'Yassine B.', sees: true }),
    mate('ines', {
      sees: true,
      until: ago(-60),
      place: { ...GABES_AT, accuracyM: 6, at: ago(0) },
    }),
    mate('rim', { hears: false, seenAt: ago(50) }),
  ];
});
afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation');
  TestBed.resetTestingModule();
});

describe('the Teammates page', () => {
  it('says who is where, who isn’t sharing, and who sees me', async () => {
    const root = await open();
    expect(said(row(root, 'ines X.'))).toContain('Now');
    expect(said(row(root, 'rim X.'))).toContain('Not sharing their place');
    expect(said(row(root, 'rim X.'))).toContain('50 min ago');
    expect(said(row(root, 'Yassine B.'))).toContain('Yassine B. (you)');
    expect(button(root, 'Nudge Yassine B.')).toBeUndefined();
    expect(said(root.querySelector('.share'))).toContain('Seen by ines X.');
    expect(root.querySelector('ga-team-map')).not.toBeNull();
  });

  it('nudges in two taps, and says when no phone will ring', async () => {
    const root = await open();
    button(root, 'Nudge ines X.')?.click();
    await settle();
    button(root, '🏃 Come to me')?.click();
    await settle();
    expect(team.sent).toEqual([['ines', 'come']]);
    expect(said(root.querySelector('.sent'))).toBe('Sent to ines X.');
    expect(root.querySelector('dialog .kinds')).toBeNull();
    button(root, 'Nudge rim X.')?.click();
    await settle();
    expect(said(root.querySelector('dialog'))).toContain(
      'Their notifications are off',
    );
  });

  it('says why a nudge didn’t go, and keeps the choice open', async () => {
    const root = await open();
    button(root, 'Nudge ines X.')?.click();
    await settle();
    team.failing = new RemoteError('rejected', 'too-soon');
    button(root, '👋 Hello!')?.click();
    await settle();
    expect(said(root.querySelector('dialog [role="alert"]'))).toContain(
      'half a minute',
    );
    team.failing = new RemoteError('offline', '');
    button(root, '👋 Hello!')?.click();
    await settle();
    expect(said(root.querySelector('dialog [role="alert"]'))).toContain(
      'No connection',
    );
  });

  it('without the right: the team and nudges, no map of them', async () => {
    team.mates = team.mates.map((m) => ({ ...m, place: null, until: null }));
    const root = await open('/today/teammates', ['build.record']);
    expect(root.querySelector('ga-team-map')).toBeNull();
    expect(said(root.querySelector('.people'))).toContain('The owner can give');
    expect(said(row(root, 'rim X.'))).not.toContain('Not sharing');
    expect(button(root, 'Nudge rim X.')).toBeDefined();
  });

  it('offers no nudge to someone who can’t open the app', async () => {
    team.mates = [...team.mates, mate('ali', { opens: false })];
    const root = await open();
    expect(said(row(root, 'ali X.'))).toContain('Can’t open the app');
    expect(button(root, 'Nudge ali X.')).toBeUndefined();
  });

  it('opens on the person a notification named', async () => {
    const root = await open('/today/teammates?who=ines');
    expect(said(root.querySelector('.people li.picked'))).toContain('ines X.');
  });

  it('says when the team can’t be read, and tries again', async () => {
    team.failing = new RemoteError('offline', '');
    const root = await open();
    expect(said(root.querySelector('.people'))).toContain('No connection');
    team.failing = null;
    button(root, 'Try again')?.click();
    await settle();
    expect(row(root, 'ines X.')).toBeDefined();
  });
});

describe('a nudge to the whole team (ADR-0068)', () => {
  const ALL = '📣 Nudge the whole team';

  it('says who it goes to, and goes with one tap', async () => {
    team.mates = [
      ...team.mates,
      mate('sami'),
      // Their role has no pages in the app: they wouldn't see it.
      mate('ali', { opens: false }),
    ];
    team.mine = [
      { id: 'meet', words: '🚨 Meeting', everyone: true, removable: false },
    ];
    const root = await open();
    button(root, ALL)?.click();
    await settle();
    const dialog = root.querySelector('dialog');
    expect(said(dialog)).toContain('To ines X., rim X. and sami X.');
    expect(said(dialog)).toContain('notifications off: rim X.');
    button(root, '🚨 Meeting')?.click();
    await settle();
    expect(team.toAll).toEqual(['meet']);
    expect(team.sent).toEqual([]);
    expect(root.querySelector('dialog .kinds')).toBeNull();
    expect(said(root.querySelector('.sent'))).toContain(
      'Sent to the whole team.',
    );
    expect(said(root.querySelector('.sent'))).toContain('rim X.');
    button(root, ALL)?.click();
    await settle();
    button(root, '🏃 Come to me')?.click();
    await settle();
    expect(team.toAll).toEqual(['meet', 'come']);
  });

  it('says to wait a minute, not half of one', async () => {
    const root = await open();
    button(root, ALL)?.click();
    await settle();
    team.failing = new RemoteError('rejected', 'too-soon');
    button(root, '👋 Hello!')?.click();
    await settle();
    const alert = () => said(root.querySelector('dialog [role="alert"]'));
    expect(alert()).toContain('the whole team. Give them a minute.');
    team.failing = new RemoteError('offline', '');
    button(root, '👋 Hello!')?.click();
    await settle();
    expect(alert()).toContain('No connection');
  });

  it('isn’t offered when there is nobody else to reach', async () => {
    team.mates = [team.mates[0], mate('ali', { opens: false })];
    expect(button(await open(), ALL)).toBeUndefined();
  });

  it('shows once in the day’s list, with who answered what', async () => {
    const to = (id: string, answer: NudgeAnswer | null) =>
      nudge({
        id,
        fromId: ME,
        toId: id,
        toName: `${id} X.`,
        round: 'r',
        answer,
      });
    team.list = [
      to('ines', 'coming'),
      to('rim', null),
      to('sami', 'coming'),
      to('ali', 'later'),
      nudge({ id: 'mine', fromId: ME, toId: 'rim', toName: 'rim X.' }),
    ];
    const root = await open();
    const items = [...root.querySelectorAll('.history li')];
    expect(items).toHaveLength(2);
    expect(said(items[0])).toContain('You to the whole team: Come to me');
    const lines = [...items[0].querySelectorAll('.muted')].map((p) => said(p));
    expect(lines[0]).toContain('3 of 4 answered');
    expect(lines.slice(1)).toEqual([
      'On my way: ines X. and sami X.',
      'Not now: ali X.',
      'No answer yet: rim X.',
    ]);
    expect(said(items[1])).toContain('You to rim X.: Come to me');
    expect(said(items[1])).toContain('No answer yet');
  });

  it('says to who gets it that everyone did', async () => {
    team.list = [nudge({ round: 'r' })];
    const root = await open();
    expect(said(root.querySelector('section.nudge'))).toContain(
      'ines X. to the whole team: Come to me',
    );
    const items = [...root.querySelectorAll('.history li')];
    expect(items.map((li) => said(li))).toEqual([
      expect.stringContaining('ines X. to the whole team: Come to me'),
    ]);
    expect(said(items[0])).toContain('No answer yet');
  });
});

describe('nudges in one’s own words (ADR-0067)', () => {
  const mine: NudgeWords[] = [
    { id: 'all', words: '🚨 Meeting', everyone: true, removable: false },
    { id: 'own', words: 'Come to the park', everyone: false, removable: true },
  ];
  const write = (root: HTMLElement, words: string) => {
    const box = root.querySelector<HTMLInputElement>('form input');
    if (!box) throw new Error('No box to write in');
    box.value = words;
    box.dispatchEvent(new Event('input'));
  };
  const submit = async (form: Element | null) => {
    form?.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  };
  const list = (root: HTMLElement) =>
    root.querySelector('ga-nudge-words-list') as HTMLElement;

  it('sends one with a tap, under the five', async () => {
    team.mine = mine;
    const root = await open();
    button(root, 'Nudge ines X.')?.click();
    await settle();
    const choices = [...root.querySelectorAll('dialog .kinds button')];
    expect(choices).toHaveLength(7);
    expect(choices.slice(5).map((c) => said(c).trim())).toEqual([
      '🚨 Meeting',
      '💬 Come to the park',
    ]);
    button(root, '💬 Come to the park')?.click();
    await settle();
    expect(team.sentWords).toEqual([['ines', 'own']]);
    expect(said(root.querySelector('.sent'))).toBe('Sent to ines X.');
  });

  it('writes one while nudging, ready to send', async () => {
    const root = await open();
    button(root, 'Nudge ines X.')?.click();
    await settle();
    button(root, 'Write your own')?.click();
    await settle();
    const dialog = root.querySelector('dialog') as HTMLElement;
    write(dialog, '  Lunch   is ready ');
    await submit(dialog.querySelector('form'));
    expect(team.mine).toMatchObject([
      { words: 'Lunch is ready', everyone: false },
    ]);
    expect(dialog.querySelector('form')).toBeNull();
    expect(button(dialog, '💬 Lunch is ready')).toBeDefined();
    expect(team.sentWords).toEqual([]);
  });

  it('adds one for the whole team, and deletes it', async () => {
    const root = await open();
    const page = list(root);
    // Something to start from, until there is a first.
    button(page, '🚨 Emergency meeting')?.click();
    await settle();
    page.querySelector<HTMLElement>('[role="switch"]')?.click();
    await settle();
    await submit(page.querySelector('form'));
    expect(team.mine).toMatchObject([
      { words: '🚨 Emergency meeting', everyone: true },
    ]);
    expect(said(page.querySelector('li'))).toContain('Whole team');
    expect(said(page.querySelector('[role="status"]'))).toContain('Added');
    expect(page.querySelector('.ideas')).toBeNull();
    [...page.querySelectorAll<HTMLElement>('li button')][0].click();
    await settle();
    expect(team.mine).toEqual([]);
    expect(said(page.querySelector('[role="status"]'))).toContain('Deleted');
  });

  it('is for oneself without the right to manage the staff', async () => {
    team.mine = mine;
    const root = await open('/today/teammates', ['build.record']);
    const page = list(root);
    expect(page.querySelector('[role="switch"]')).toBeNull();
    // The team's isn't theirs to delete.
    expect(
      [...page.querySelectorAll('li')].map(
        (li) => !!li.querySelector('button'),
      ),
    ).toEqual([false, true]);
  });

  it('says why one wasn’t kept, and keeps what was typed', async () => {
    const page = list(await open());
    await submit(page.querySelector('form'));
    expect(said(page.querySelector('[role="alert"]'))).toContain(
      'Write what it says first',
    );
    write(page, 'Come');
    for (const [kind, why, says] of [
      ['rejected', 'too-many', 'twenty already'],
      ['offline', '', 'No connection'],
    ] as const) {
      team.failing = new RemoteError(kind, why);
      await submit(page.querySelector('form'));
      expect(said(page.querySelector('[role="alert"]'))).toContain(says);
    }
    expect(page.querySelector<HTMLInputElement>('form input')?.value).toBe(
      'Come',
    );
  });

  it('is read as it was written, over any page and in the day’s list', async () => {
    team.list = [nudge({ kind: 'own', words: '🌴 Venez au parc' })];
    const root = await open();
    expect(said(root.querySelector('ga-teammates-bar .nudge'))).toContain(
      'Venez au parc',
    );
    expect(said(root.querySelector('.history'))).toContain('Venez au parc');
  });
});

describe('sharing my place', () => {
  it('asks the phone first: refused, nobody hears of it', async () => {
    gps.refuses = true;
    const root = await open();
    expect(gps.watchers.size).toBe(0);
    button(root, 'Share my place')?.click();
    await settle();
    expect(team.until).toBeNull();
    expect(said(root.querySelector('.share [role="alert"]'))).toContain(
      'Location is blocked',
    );
  });

  it('starts, shows on every page, and stops', async () => {
    const root = await open();
    button(root, 'Share my place')?.click();
    await settle();
    expect(team.places).toHaveLength(1);
    expect(Date.parse(team.until ?? '') - Date.now()).toBeGreaterThan(
      7.9 * HOUR,
    );
    expect(gps.watchers.size).toBe(1);
    // The page says it itself; elsewhere, a line over the page.
    expect(root.querySelector('.sharing')).toBeNull();
    await harness.navigateByUrl('/today/tasks');
    await settle();
    expect(said(root.querySelector('.sharing'))).toContain(
      'You share your place until',
    );
    button(root, 'Stop')?.click();
    await settle();
    expect(team.until).toBeNull();
    expect(gps.watchers.size).toBe(0);
    expect(root.querySelector('.sharing')).toBeNull();
    expect(localStorage.getItem(KEPT)).toBeNull();
  });

  it('forgets a position that comes after Stop', async () => {
    await open();
    const sharing = TestBed.inject(PlaceSharing);
    await sharing.start(1);
    const [late] = [...gps.watchers.values()];
    await sharing.stop();
    late({
      coords: { latitude: 33.9, longitude: 10.1, accuracy: 6 },
    } as GeolocationPosition);
    expect(sharing.here()).toBeNull();
    expect(team.places).toHaveLength(1);
  });

  it('leaves the GPS off when it ended before it began', async () => {
    await open();
    team.here = async () => null;
    const sharing = TestBed.inject(PlaceSharing);
    expect(await sharing.start(1)).toBe(false);
    expect(sharing.on()).toBe(false);
    expect(gps.watchers.size).toBe(0);
  });

  it('goes on after a reload, until its time', async () => {
    team.until = new Date(Date.now() + HOUR).toISOString();
    localStorage.setItem(KEPT, JSON.stringify({ who: ME, until: team.until }));
    await open('/today');
    expect(TestBed.inject(PlaceSharing).on()).toBe(true);
    TestBed.resetTestingModule();
    localStorage.setItem(KEPT, JSON.stringify({ who: ME, until: ago(1) }));
    await open('/today');
    expect(TestBed.inject(PlaceSharing).on()).toBe(false);
    expect(localStorage.getItem(KEPT)).toBeNull();
  });

  it('isn’t taken up by the next person on this phone', async () => {
    const until = new Date(Date.now() + HOUR).toISOString();
    localStorage.setItem(KEPT, JSON.stringify({ who: 'someone', until }));
    await open('/today');
    expect(TestBed.inject(PlaceSharing).on()).toBe(false);
    expect(localStorage.getItem(KEPT)).toBeNull();
  });

  it('stops when it was stopped on another phone', async () => {
    const root = await open();
    button(root, 'Share my place')?.click();
    await settle();
    team.until = null;
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 70_000);
    [...gps.watchers.values()][0]({
      coords: { latitude: 33.9, longitude: 10.1, accuracy: 6 },
    } as GeolocationPosition);
    await settle();
    vi.restoreAllMocks();
    expect(TestBed.inject(PlaceSharing).on()).toBe(false);
    expect(gps.watchers.size).toBe(0);
  });

  it('stopped with no signal, tells the server at the next chance', async () => {
    await open();
    const sharing = TestBed.inject(PlaceSharing);
    await sharing.start(1);
    team.failing = new RemoteError('offline', '');
    await sharing.stop();
    expect(sharing.on()).toBe(false);
    expect(sharing.problem()).toBe('stop-later');
    expect(gps.watchers.size).toBe(0);
    team.failing = null;
    globalThis.dispatchEvent(new Event('online'));
    await settle();
    expect(team.until).toBeNull();
    expect(sharing.problem()).toBeNull();
    expect(localStorage.getItem(KEPT)).toBeNull();
  });

  it('ends when this person signs out', async () => {
    await open();
    await TestBed.inject(PlaceSharing).start(1);
    await TestBed.inject(ParkSession).signOut();
    expect(team.until).toBeNull();
    expect(gps.watchers.size).toBe(0);
  });
});

describe('a nudge, over any page', () => {
  it('is answered in one tap', async () => {
    team.list = [nudge()];
    const root = await open('/today/tasks');
    const bar = () => root.querySelector('section.nudge');
    expect(said(bar())).toContain('ines X.: Come to me');
    button(bar() as Element, 'On my way')?.click();
    await settle();
    expect(team.list[0].answer).toBe('coming');
    expect(bar()).toBeNull();
  });

  it('stays, and says so, when the answer can’t go', async () => {
    team.list = [nudge()];
    const root = await open('/today/tasks');
    team.failing = new RemoteError('offline', '');
    button(root, 'OK')?.click();
    await settle();
    expect(said(root.querySelector('section.nudge [role="alert"]'))).toContain(
      'wasn’t sent',
    );
  });

  it('“where are you?” is answered with my place, for an hour', async () => {
    team.list = [nudge({ kind: 'where' })];
    const root = await open('/today/tasks');
    button(root, 'Share my place for 1 hour')?.click();
    await settle();
    expect(team.places).toHaveLength(1);
    expect(Date.parse(team.until ?? '') - Date.now()).toBeLessThan(1.01 * HOUR);
    expect(team.list[0].answer).toBe('ok');
  });
});

describe('the words', () => {
  it('are there in the three languages', () => {
    const paths = (o: object, at = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? paths(v, `${at}${k}.`)
          : [`${at}${k}${Array.isArray(v) ? v.length : ''}`],
      );
    const en = paths(TEAMMATES_COPY.en).sort();
    expect(paths(TEAMMATES_COPY.fr).sort()).toEqual(en);
    expect(paths(TEAMMATES_COPY.ar).sort()).toEqual(en);
  });
});
