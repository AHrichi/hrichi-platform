import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SignDatabase } from '@ah/products/gabes/data-access';
import type { SignDesign } from '@ah/products/gabes/domain/signs';
import { PreferencesStore } from '@ah/shared/state';
import { ParkBoard } from '../../board/park-board';
import { BuildStore } from '../build-store';
import { svgFile } from './sign-export';
import { dataUrlBlob, readSignFile, writeSignFile } from './sign-file';
import { SignEditor } from './sign-editor';
import { SIGN_DATABASE, SignStore } from './sign-store';
import { SignsScreen } from './signs-screen';
import { STATION_COPY, StationBadges } from './station-badges';

/** Renders until `done()` holds: zoneless, and IndexedDB is async. */
async function until(
  harness: RouterTestingHarness,
  done: () => boolean = () => false,
  rounds = 40,
) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done()) return;
  }
}

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function button(root: HTMLElement, text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find((b) =>
    b.textContent?.includes(text),
  );
  if (!found) throw new Error(`No button "${text}"`);
  return found;
}

let n = 0;
let db: SignDatabase;

let planElements: unknown[] = [];

async function open(url: string, lang: 'en' | 'ar' = 'en') {
  db = new SignDatabase(`signs-test-${++n}`);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'site/signs', component: SignsScreen },
        { path: 'site/signs/new/:templateId', component: SignEditor },
        { path: 'site/signs/sets/:setId', component: StationBadges },
        { path: 'site/signs/:id', component: SignEditor },
      ]),
      { provide: SIGN_DATABASE, useValue: db },
      // The board and the course log aren't what these tests are about.
      {
        provide: ParkBoard,
        useValue: {
          loaded: signal(true),
          activities: signal([]),
          load: async () => undefined,
        },
      },
      {
        provide: BuildStore,
        useValue: {
          elements: signal(planElements),
          start: async () => undefined,
        },
      },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage(lang);
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(
    harness,
    () => root.querySelector('h1, .editor, .empty, .station') !== null,
  );
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('signs screen', () => {
  it('offers a template for every kind of sign, then for each game', async () => {
    const { harness, root } = await open('/site/signs');
    await until(harness, () => root.querySelector('.mine .empty') !== null);
    expect(root.querySelector('h1')?.textContent).toContain('Signs');
    expect(root.textContent).toContain('No signs yet');
    const templates = () => root.querySelectorAll('.gallery a.template').length;
    // Short at first; the rest comes on demand.
    expect(templates()).toBe(8);
    root.querySelector<HTMLButtonElement>('ga-more button')?.click();
    await until(harness);
    expect(templates()).toBeGreaterThan(20);
    const chips = [...root.querySelectorAll<HTMLButtonElement>('.chip')];
    expect(chips[0]?.getAttribute('aria-pressed')).toBe('true');
    chips[2]?.click();
    await until(harness);
    expect(chips[2]?.getAttribute('aria-pressed')).toBe('true');
    expect(root.textContent).toContain('Zip line');
  });

  it('finds templates by name', async () => {
    const { harness, root } = await open('/site/signs');
    type(
      root.querySelector('input[type="search"]') as HTMLInputElement,
      'first aid',
    );
    await until(harness);
    const names = [...root.querySelectorAll('.gallery .name')].map((e) =>
      e.textContent?.trim(),
    );
    // By its name, or by its kind (emergency and first aid).
    expect(names).toContain('First aid');
    expect(names).not.toContain('No smoking');
  });
});

describe('sign editor', () => {
  it('opens a template as a draft and keeps it on the first change', async () => {
    const { harness, root } = await open('/site/signs/new/rules-board');
    const store = TestBed.inject(SignStore);
    expect(root.querySelector('svg[role="img"]')).not.toBeNull();
    expect(root.textContent).toContain('Not saved yet');
    expect(store.designs().length).toBe(0);

    const title = root.querySelector('#sf-title') as HTMLInputElement;
    type(title, 'Park rules');
    await until(harness, () => store.designs().length === 1);
    expect(store.designs()[0]?.title.en).toBe('Park rules');
    expect(root.textContent).toContain('Saved on this phone');
    expect(root.querySelector('svg[role="img"]')?.textContent).toContain(
      'Park rules',
    );

    button(root, 'Undo').click();
    await until(harness);
    expect(store.designs()[0]?.title.en).not.toBe('Park rules');
  });

  it('opens the part of the sign that is tapped, and shows the norm checks', async () => {
    const { harness, root } = await open('/site/signs/new/no-smoking');
    const pick = root.querySelector<HTMLButtonElement>(
      'button.pick[aria-label="Change the symbols"]',
    );
    expect(pick).not.toBeNull();
    pick?.click();
    await until(harness);
    expect(root.querySelector('#sf-symbols')).not.toBeNull();

    (root.querySelector('.badge') as HTMLButtonElement).click();
    await until(harness);
    expect(root.querySelector('.disclaimer')?.textContent).toContain(
      'not a certification',
    );
    expect(root.querySelectorAll('.check-list li').length).toBeGreaterThan(3);
    expect(root.textContent).toContain('ISO 7010');
  });

  it('writes Arabic right to left', async () => {
    const { root } = await open('/site/signs/new/how-to', 'ar');
    const title = root.querySelector('#sf-title') as HTMLInputElement;
    expect(title.getAttribute('dir')).toBe('rtl');
    expect(title.value.length).toBeGreaterThan(0);
    const text = [...root.querySelectorAll('svg[role="img"] text')];
    expect(text.some((t) => t.getAttribute('direction') === 'rtl')).toBe(true);
  });

  it('says so when the sign is not on this phone', async () => {
    const { root } = await open('/site/signs/sign-nowhere');
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'isn’t on this phone',
    );
  });
});

describe('sign files', () => {
  it('keeps the edit-only marks and Angular’s attributes out of the SVG', () => {
    const doc = document.implementation.createDocument(
      'http://www.w3.org/2000/svg',
      'svg',
    );
    const svg = doc.documentElement as unknown as SVGSVGElement;
    svg.setAttribute('role', 'img');
    svg.setAttribute('_ngcontent-abc', '');
    const outline = doc.createElementNS('http://www.w3.org/2000/svg', 'rect');
    outline.setAttribute('data-edit-only', '');
    const text = doc.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.textContent = 'Hello';
    svg.append(outline, text, doc.createComment('ng'));
    const out = svgFile(svg, {});
    expect(out.startsWith('<?xml')).toBe(true);
    expect(out).toContain('Hello');
    expect(out).not.toContain('data-edit-only');
    expect(out).not.toContain('_ngcontent');
    expect(out).not.toContain('role=');
    expect(out).not.toContain('<!--');
  });

  it('reads back a design file it wrote, and refuses anything else', async () => {
    const { harness } = await open('/site/signs/new/first-aid');
    const store = TestBed.inject(SignStore);
    const editor = harness.routeDebugElement?.componentInstance as {
      design: () => SignDesign;
    };
    const design = editor.design();
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const back = readSignFile(
      writeSignFile(design, { img1: png, bad: 'javascript:1' }),
    );
    expect(back?.design.title).toEqual(design.title);
    expect(back?.images).toEqual({ img1: png });
    expect(readSignFile('{"kind":"other"}')).toBeNull();
    expect(readSignFile('not json')).toBeNull();
    expect(dataUrlBlob(png).type).toBe('image/png');
    expect(store.designs().length).toBe(0);
  });
});

describe('the course station badges', () => {
  const stations = (root: HTMLElement) => [
    ...root.querySelectorAll<HTMLElement>('li.station'),
  ];

  it('starts with the usual course, one badge per station, drawn to match', async () => {
    planElements = [];
    const { harness, root } = await open('/site/signs/sets/course');
    await until(harness, () => stations(root).length === 11);
    const list = stations(root);
    expect(list).toHaveLength(11);
    expect(list[0]?.querySelector('h3')?.textContent).toContain('Station 1');
    const img = list[3]?.querySelector('img');
    expect(img?.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    expect(img?.getAttribute('alt')).toBe(
      'Station 4: Barrel tunnel. One person at a time. Keep both carabiners on the line.',
    );
    // The last one has no number: the climbing wall, its picture large.
    expect(list[10]?.querySelector('h3')?.textContent).toContain(
      'Climbing wall',
    );
  });

  it('adds a station with the next number, and keeps the set on the phone', async () => {
    planElements = [];
    const { harness, root } = await open('/site/signs/sets/course');
    await until(harness, () => stations(root).length === 11);
    button(root, 'Add a numbered station').click();
    await until(harness, () => stations(root).length === 12);
    expect(stations(root)[11]?.querySelector('h3')?.textContent).toContain(
      'Station 11',
    );
    await until(harness, () => false, 10);
    const kept = await db.badgeSets.get('course');
    expect(kept?.badges).toHaveLength(12);
    expect(kept?.badges[11]?.number).toBe(11);
  });

  it('says so when two badges have the same number', async () => {
    planElements = [];
    const { harness, root } = await open('/site/signs/sets/course');
    await until(harness, () => stations(root).length === 11);
    const num = stations(root)[1]?.querySelector<HTMLInputElement>(
      '.num input',
    ) as HTMLInputElement;
    num.value = '1';
    num.dispatchEvent(new Event('change'));
    await until(harness, () => root.querySelector('.problem') !== null);
    expect(root.querySelector('.problem')?.textContent).toContain(
      'Two badges have the number 1.',
    );
  });

  it('makes the set from the course plan, in the order of the plan’s codes', async () => {
    planElements = [
      { id: 'e3', code: 'A-10', kind: 'zipline' },
      { id: 'e1', code: 'A-2', kind: 'net' },
      { id: 'e2', code: 'A-3', kind: 'tower' },
      { id: 'e4', code: 'A-1', kind: 'bridge' },
    ];
    const { harness, root } = await open('/site/signs/sets/course');
    await until(harness, () => stations(root).length === 11);
    button(root, 'Make from the course plan').click();
    await until(harness, () => stations(root).length === 3);
    expect(
      stations(root).map((li) => li.querySelector('img')?.getAttribute('alt')),
    ).toEqual([
      'Station 1: Plank bridge. Up to 2 people at once. Keep both carabiners on the line.',
      'Station 2: Net crossing. Up to 2 people at once. Keep both carabiners on the line.',
      'Station 3: Zip line. One person at a time. Keep both carabiners on the line.',
    ]);
    planElements = [];
  });

  it('has every word in Arabic, French and English', () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(STATION_COPY.ar)).toEqual(keys(STATION_COPY.en));
    expect(keys(STATION_COPY.fr)).toEqual(keys(STATION_COPY.en));
    expect(keys(STATION_COPY.ar.scenes)).toEqual(keys(STATION_COPY.en.scenes));
    expect(keys(STATION_COPY.fr.scenes)).toEqual(keys(STATION_COPY.en.scenes));
  });
});
