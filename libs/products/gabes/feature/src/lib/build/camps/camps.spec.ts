import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoCamps,
  DemoParkRemote,
  DemoSiteAdmin,
  ParkDatabase,
  RemoteError,
} from '@ah/products/gabes/data-access';
import { addDays, type CampPlan, parkDay } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { vi } from 'vitest';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';
import { CAMP_REMOTE, CampStore } from './camp-store';
import { CAMPS_COPY } from './camps-i18n';

const CAMP = '/camps/demo-camp-1';
const today = () => parkDay(new Date());

let camps: DemoCamps;
let site: DemoSiteAdmin;
let harness: RouterTestingHarness;
let n = 0;

async function settle(rounds = 25) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    // A page asking "save first?" holds the navigation, and so stability.
    await Promise.race([
      harness.fixture.whenStable(),
      new Promise((resolve) => setTimeout(resolve, 5)),
    ]);
    harness.fixture.detectChanges();
  }
}

function provide() {
  const park = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: park },
      {
        provide: PARK_DATABASE,
        useValue: new ParkDatabase(`camps-test-${++n}`),
      },
      { provide: SITE_ADMIN, useValue: site },
      { provide: CAMP_REMOTE, useValue: camps },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
}

async function open(path: string): Promise<HTMLElement> {
  provide();
  harness = await RouterTestingHarness.create(path);
  await settle();
  return harness.fixture.nativeElement as HTMLElement;
}

const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];
const button = (root: ParentNode, name: string | RegExp) => {
  const found = all(root, 'button, a, summary').find((b) => {
    const label = b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '';
    return typeof name === 'string' ? label === name : name.test(label);
  });
  if (!found) throw new Error(`No button ${name}`);
  return found;
};
const type = (root: ParentNode, id: string, value: string, on = 'input') => {
  const box = root.querySelector<HTMLInputElement>(`#${id}`);
  if (!box) throw new Error(`No box ${id}`);
  box.value = value;
  box.dispatchEvent(new Event(on));
};
/** The part of a camp's page under this heading. */
const part = (root: HTMLElement, id: string) => {
  const found = root.querySelector(`#${id}`)?.closest('section');
  if (!found) throw new Error(`No part ${id}`);
  return found as HTMLElement;
};
const rowOf = (root: ParentNode, text: string) => {
  const found = all(root, 'li').find((li) => li.textContent?.includes(text));
  if (!found) throw new Error(`No row ${text}`);
  return found;
};

beforeEach(() => {
  localStorage.clear();
  camps = new DemoCamps();
  site = new DemoSiteAdmin();
});

describe('the camps', () => {
  it('lists what is coming with what each still needs, the past apart', async () => {
    const root = await open('/camps');
    const cards = all(root, '.tabpanel > .cards .card');
    expect(cards.map((c) => c.querySelector('strong')?.textContent)).toEqual([
      'Démo · Nuit sous les palmiers',
      'Démo · Classe découverte',
    ]);
    expect(cards[0].textContent).toContain('14 of 24 places taken');
    expect(cards[0].textContent).toContain('1 booking to answer');
    expect(cards[0].textContent).toContain('1 group’s tent to sort out');
    expect(root.querySelector('.past summary')?.textContent).toContain('(1)');
  });

  it('plans one: the price follows the nights, then opens it', async () => {
    const root = await open('/camps');
    button(root, 'Plan a camp').click();
    await settle();
    // Nothing filled in: it says what is missing, and stays.
    button(root, 'Create the camp').click();
    await settle();
    expect(root.textContent).toContain('Give the camp a name.');
    expect(root.textContent).toContain('Choose the first night.');

    type(root, 'camp-name', 'New Year under the palms');
    type(root, 'camp-day', addDays(today(), 9));
    type(root, 'camp-nights', '3');
    await settle();
    expect(root.querySelector<HTMLInputElement>('#camp-adult')?.value).toBe(
      '135',
    );
    button(root, 'Create the camp').click();
    await settle();
    expect(TestBed.inject(Router).url).toMatch(/^\/camps\/demo-camp-new-1/);
    const made = (await camps.camps()).find((c) => c.title.startsWith('New'));
    expect(made).toMatchObject({
      nights: 3,
      adultMillimes: 135_000,
      childMillimes: 90_000,
      arrive: '17:00',
      published: false,
      kind: 'open',
    });
  });

  it('warns when the camps of one night outgrow the site', async () => {
    await camps.saveSettings({ ...(await camps.settings()), capacity: 10 });
    const root = await open('/camps');
    expect(
      all(root, '.banner.is-wrong').map((b) => b.textContent?.trim())[0],
    ).toContain('14 people for a site that sleeps 10');
  });

  it('leads to what visitors can’t see yet', async () => {
    await camps.saveSettings({ ...(await camps.settings()), published: false });
    const edition = await site.edition();
    await site.publish({
      ...edition.draft,
      activities: edition.draft.activities.filter((a) => a.kind !== 'camping'),
    });
    const root = await open('/camps');
    const banners = all(root, '.banner').map((b) => b.textContent);
    expect(banners[0]).toContain('doesn’t show camping yet');
    expect(banners[1]).toContain('isn’t in the website’s activities');
    expect(banners[2]).toContain('1 group asks for a night');
    button(root, 'Set up the camping site').click();
    await settle();
    expect(root.querySelector('ga-camp-settings')).not.toBeNull();
  });
});

describe('the camping site’s settings', () => {
  it('saves the site, with several tents added at once', async () => {
    const root = await open('/camps?tab=site');
    expect(
      root.querySelector<HTMLButtonElement>('.save-bar button')?.disabled,
    ).toBe(true);
    type(root, 'add-count', '3');
    type(root, 'add-letter', 'K');
    await settle();
    button(root, 'Add 3').click();
    type(root, 'site-adult', '50,5');
    type(root, 'site-wind', '35', 'change');
    await settle();
    button(root, 'Save the settings').click();
    await settle();
    expect(root.textContent).toContain('Settings saved.');
    const s = await camps.settings();
    expect(s.pitches.slice(-3).map((p) => p.name)).toEqual(['K1', 'K2', 'K3']);
    expect(s).toMatchObject({ adultMillimes: 50_500, windLimitKmh: 35 });
  });

  it('won’t save a price that isn’t one, or two tents with one name', async () => {
    const root = await open('/camps?tab=site');
    type(root, 'site-adult', 'forty');
    type(root, 'pitch-name-p1', 'T2');
    await settle();
    expect(root.querySelector('.save-bar .problem')?.textContent).toContain(
      'Two tents have the same name',
    );
    expect(root.querySelector('.save-bar .problem')?.textContent).toContain(
      'A price in dinars',
    );
    expect(
      root.querySelector<HTMLButtonElement>('.save-bar button')?.disabled,
    ).toBe(true);
  });
});

describe('leaving the camping site’s settings', () => {
  it('asks first when they changed, on a tab or another page', async () => {
    const root = await open('/camps?tab=site');
    const router = TestBed.inject(Router);
    type(root, 'site-adult', '50');
    await settle();
    all(root, '[role=tab]')[0]?.click();
    await settle();
    expect(root.querySelector('ga-camp-settings')).not.toBeNull();
    button(root, 'Stay on this page');
    button(root, 'Save and leave').click();
    await settle();
    expect(root.querySelector('ga-camp-settings')).toBeNull();
    expect((await camps.settings()).adultMillimes).toBe(50_000);

    // A price that isn't one can't be saved: it stays, and says why.
    await harness.navigateByUrl('/camps?tab=site');
    await settle();
    type(root, 'site-adult', 'forty');
    await settle();
    void router.navigateByUrl('/visitors');
    await settle();
    button(root, 'Save and leave').click();
    await settle();
    expect(router.url).toBe('/camps?tab=site');
    expect(root.querySelector('.save-bar .problem')).not.toBeNull();
  });
});

describe('one camp', () => {
  it('answers a booking: confirm it, then WhatsApp with what to bring', async () => {
    const root = await open(CAMP);
    const row = () => rowOf(part(root, 'camp-people'), 'Famille Trabelsi');
    // The ones to answer come first.
    expect(all(root, '.bookings > li')[0]).toBe(row());
    button(row(), 'Confirm').click();
    await settle();
    expect(row().textContent).toContain('Confirmed');
    const link = decodeURIComponent(
      row().querySelector<HTMLAnchorElement>('a.wa')?.href ?? '',
    );
    // In the visitor's language, which is Arabic here.
    expect(link).toContain('تم تأكيد مكانكم');
    expect(link).toContain('• كيس نوم');
  });

  it('writes down who calls, and marks them paid', async () => {
    const root = await open(CAMP);
    const people = part(root, 'camp-people');
    button(people, 'Add someone who called').click();
    await settle();
    type(people, 'guest-phone', '12');
    button(people, 'Add them').click();
    await settle();
    expect(people.textContent).toContain('Write a name.');
    expect(people.textContent).toContain('doesn’t look right');
    type(people, 'guest-name', 'Salma');
    type(people, 'guest-phone', '20 111 222');
    type(people, 'guest-children', '1');
    button(people, 'Add them').click();
    await settle();
    const row = () => rowOf(people, 'Salma');
    // 2 × 90 + 1 × 60 for the two nights.
    expect(row().textContent).toMatch(/240/);
    expect(row().textContent).toContain('Confirmed');
    button(row(), 'Mark as paid').click();
    await settle();
    expect(row().textContent).toContain('✓ Paid');
  });

  it('gives everyone a tent, and says who has none left', async () => {
    const root = await open(CAMP);
    const tents = part(root, 'camp-tents');
    button(tents, 'Place everyone').click();
    await settle();
    expect(tents.textContent).toContain('2 groups placed.');
    // Five people: the tent for six, not two tents.
    expect(rowOf(tents, 'Yassine').textContent).toContain('F1');
    expect(tents.querySelector('.wrong')).toBeNull();
    // By hand: another tent for a group, never one already given.
    button(tents, 'Change: Tents for Démo · Yassine et ses amis').click();
    await settle();
    const choice = (name: string) =>
      all(tents, '.tent').find((l) => l.textContent?.includes(name));
    expect(
      choice('T1')?.querySelector<HTMLInputElement>('input')?.disabled,
    ).toBe(true);
    choice('F1')?.querySelector<HTMLInputElement>('input')?.click();
    await settle();
    expect(rowOf(tents, 'Yassine').textContent).toContain('No tent yet');
  });

  it('counts what to pack by who comes, and keeps each tick', async () => {
    const root = await open(CAMP);
    const packing = part(root, 'camp-supplies');
    // 14 people, 2 nights, 3 litres each.
    expect(packing.textContent).toContain('84 L, Eau à boire');
    const tick = () =>
      rowOf(packing, 'Eau à boire').querySelector<HTMLInputElement>('input');
    tick()?.click();
    await settle();
    expect(tick()?.checked).toBe(true);
    const saved = (await camps.camps()).find((c) => c.id === 'demo-camp-1');
    expect(
      saved?.plan.supplies.find((s) => s.name === 'Eau à boire')?.done,
    ).toBe(true);
  });

  it('starts an empty camp from a ready-made plan, then changes a line', async () => {
    const root = await open('/camps/demo-camp-2');
    button(root, 'Start from a ready-made plan').click();
    await settle();
    expect(root.querySelector('.starter')).toBeNull();
    const programme = part(root, 'camp-programme');
    button(programme, /^Change:.*Campfire/).click();
    await settle();
    const box = programme.querySelector<HTMLInputElement>('form input');
    if (!box) throw new Error('No form');
    box.value = 'Stories by the fire';
    box.dispatchEvent(new Event('change'));
    button(programme, 'Done').click();
    await settle();
    expect(programme.textContent).toContain('Stories by the fire');
    const saved = (await camps.camps()).find((c) => c.id === 'demo-camp-2');
    expect(saved?.plan.programme.map((p) => p.what)).toContain(
      'Stories by the fire',
    );
  });

  it('calls the roll: names who is missing, and writes it down', async () => {
    const root = await open(CAMP);
    const roll = part(root, 'camp-roll');
    // Confirmed only: 4 + 5 + 2.
    button(roll, 'Everyone is here').click();
    await settle();
    expect(roll.textContent).toContain('11 of 11 here');
    type(roll, 'count-b2', '4');
    await settle();
    expect(roll.textContent).toContain(
      'Missing: Démo · Yassine et ses amis (1)',
    );
    button(roll, 'Save with 1 person missing').click();
    await settle();
    const [call] = await camps.rollCalls('demo-camp-1');
    expect(call).toMatchObject({ kind: 'arrival', present: 10, expected: 11 });
    expect(roll.querySelector('.calls')?.textContent).toContain('10 of 11');
  });

  it('asks before it cancels, and leaves the website', async () => {
    const root = await open(CAMP);
    button(root, 'Cancel the camp').click();
    await settle();
    expect(root.querySelector('.confirm')?.textContent).toContain('14 people');
    button(root, 'Yes, cancel it').click();
    await settle();
    expect(
      (await camps.camps()).find((c) => c.id === 'demo-camp-1'),
    ).toMatchObject({ cancelled: true, published: false });
    expect(root.textContent).toContain('This camp is cancelled');
  });

  it('prints who comes with boxes for each night, and the plan', async () => {
    const root = await open(CAMP);
    const sheet = root.querySelector('ga-camp-sheet');
    const rows = all(sheet as HTMLElement, 'tbody tr');
    expect(rows).toHaveLength(3); // the unconfirmed one isn't on it
    expect(rows[0].querySelectorAll('td.tick')).toHaveLength(4);
    expect(sheet?.textContent).toContain('T1');
    expect(sheet?.textContent).toContain('Eau à boire');
    expect(sheet?.textContent).toContain('Children stay with an adult');
  });

  it('says when a camp isn’t there', async () => {
    const root = await open('/camps/nope');
    expect(root.textContent).toContain('isn’t here any more');
  });
});

describe('two people on one plan', () => {
  const add =
    (id: string) =>
    (plan: CampPlan): CampPlan => ({
      ...plan,
      checks: [
        ...plan.checks,
        { id, when: 'before', text: id, doneAt: null, doneBy: '' },
      ],
    });
  const ids = async () =>
    (await camps.camps())
      .find((c) => c.id === 'demo-camp-2')
      ?.plan.checks.map((c) => c.id);

  it('keeps both changes when someone saved first', async () => {
    provide();
    const store = TestBed.inject(CampStore);
    await store.load();
    // Another phone saves in between.
    await camps.savePlan(
      'demo-camp-2',
      add('theirs')({ programme: [], supplies: [], shifts: [], checks: [] }),
      0,
    );
    await store.changePlan('demo-camp-2', add('mine'));
    expect(await ids()).toEqual(['theirs', 'mine']);
    expect(store.planState()).toBe('saved');
    expect(
      store
        .camps()
        .find((c) => c.id === 'demo-camp-2')
        ?.plan.checks.map((c) => c.id),
    ).toEqual(['theirs', 'mine']);
  });

  it('shows a change at once with no signal, and sends it when it’s back', async () => {
    provide();
    const store = TestBed.inject(CampStore);
    await store.load();
    const save = vi
      .spyOn(camps, 'savePlan')
      .mockRejectedValueOnce(new RemoteError('offline', 'x'));
    await store.changePlan('demo-camp-2', add('one'));
    expect(store.planState()).toBe('unsaved');
    expect(
      store.camps().find((c) => c.id === 'demo-camp-2')?.plan.checks,
    ).toHaveLength(1);
    // Reading the camps again must not undo what waits.
    await store.load();
    expect(
      store.camps().find((c) => c.id === 'demo-camp-2')?.plan.checks,
    ).toHaveLength(1);
    await store.changePlan('demo-camp-2', add('two'));
    expect(await ids()).toEqual(['one', 'two']);
    expect(save).toHaveBeenCalledTimes(2);
    expect(store.planState()).toBe('saved');
  });

  it('gives up on a change the server refuses, and says so', async () => {
    provide();
    const store = TestBed.inject(CampStore);
    await store.load();
    vi.spyOn(camps, 'savePlan').mockRejectedValue(
      new RemoteError('rejected', 'too big'),
    );
    await store.changePlan('demo-camp-2', add('one'));
    expect(store.failure()).toBe('rejected');
    expect(
      store.camps().find((c) => c.id === 'demo-camp-2')?.plan.checks,
    ).toHaveLength(0);
  });
});

describe('from the other pages', () => {
  it('makes a camp of a group’s request, on Requests', async () => {
    const root = await open('/requests');
    const row = rowOf(root, 'Lycée exemple');
    expect(row.textContent).toContain('Asks for 1 night');
    button(row, 'Make their camp').click();
    await settle();
    expect(TestBed.inject(Router).url).toMatch(/^\/camps\/demo-camp-new/);
  });

  it('adds camping to a site published without it, in one tap', async () => {
    const edition = await site.edition();
    await site.publish({
      ...edition.draft,
      activities: edition.draft.activities.filter((a) => a.kind !== 'camping'),
    });
    const root = await open('/website?tab=activities');
    button(root, '+ Camping').click();
    await settle();
    expect(root.textContent).toContain('“Camping” is added');
    expect(root.querySelector('.ready')).toBeNull();
    button(root, /^Publish/).click();
    await settle();
    const now = (await site.edition()).draft.activities.at(-1);
    expect(now).toMatchObject({ slug: 'camping', visible: true });
    expect(now?.name.ar).toBe('تخييم');
  });
});

describe('the words', () => {
  type Leaf = string | ((...args: string[]) => string);
  function leaves(value: unknown, path = ''): Map<string, Leaf> {
    if (typeof value === 'object' && value !== null) {
      return new Map(
        Object.entries(value).flatMap(([k, v]) => [
          ...leaves(v, path ? `${path}.${k}` : k),
        ]),
      );
    }
    return new Map([[path, value as Leaf]]);
  }
  const english = leaves(CAMPS_COPY.en);

  it.each(['fr', 'ar'] as const)('are complete in %s', (lang) => {
    const other = leaves(CAMPS_COPY[lang]);
    expect([...other.keys()].sort()).toEqual([...english.keys()].sort());
    for (const [path, write] of english) {
      const said = other.get(path);
      if (typeof write !== 'function') {
        expect((said as string).trim().length, path).toBeGreaterThan(0);
        continue;
      }
      // Every argument is said, for a number no language spells out.
      const args = Array.from({ length: write.length }, (_, i) => `${15 + i}`);
      const text = (said as (...a: string[]) => string)(...args);
      for (const arg of args) expect(text, path).toContain(arg);
    }
  });
});
