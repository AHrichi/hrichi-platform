import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  blankPalm,
  type CourseElement,
  type Palm,
} from '@ah/products/gabes/domain';
import { newHouse, newPaintballField } from '@ah/products/gabes/domain/scene';
import { PreferencesStore } from '@ah/shared/state';
import { BuildStore } from '../build-store';
import { FieldEditor } from '../paintball/field-editor';
import { PaintballScreen } from '../paintball/paintball-screen';
import { Park3dScreen } from '../park3d/park-3d-screen';
import { SCENE_AR } from './i18n/scene-copy.ar';
import { SCENE_EN } from './i18n/scene-copy.en';
import { SCENE_FR } from './i18n/scene-copy.fr';

type Leaf = string | ((...args: never[]) => string);

function leaves(value: unknown, path = ''): Map<string, Leaf> {
  const out = new Map<string, Leaf>();
  if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      for (const [k, v] of leaves(item, path ? `${path}.${key}` : key)) {
        out.set(k, v);
      }
    }
  } else {
    out.set(path, value as Leaf);
  }
  return out;
}

describe.each([
  ['French', SCENE_FR],
  ['Arabic', SCENE_AR],
])('%s 3D and paintball copy', (_name, copy) => {
  const english = leaves(SCENE_EN);
  const translated = leaves(copy);

  it('has every English string and nothing else', () => {
    expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it('takes the same arguments and shows each of them', () => {
    for (const [path, write] of english) {
      const other = translated.get(path);
      if (typeof write !== 'function') {
        expect(typeof other, path).toBe('string');
        expect((other as string).trim().length, path).toBeGreaterThan(0);
        continue;
      }
      expect(typeof other, path).toBe('function');
      const fn = other as (...a: unknown[]) => string;
      expect(fn.length, path).toBe(write.length);
      const markers = Array.from({ length: write.length }, (_, i) => `‹${i}›`);
      const text = fn(...markers);
      for (const marker of markers) expect(text, path).toContain(marker);
    }
  });
});

/** The parts of the build store these pages use, kept in memory. */
function fakeStore(elements: CourseElement[] = [], palms: Palm[] = []) {
  const els = signal(new Map(elements.map((e) => [e.id, e] as const)));
  const ps = signal(new Map(palms.map((p) => [p.id, p] as const)));
  const saved: { kind: string; data: { id: string } }[] = [];
  return {
    saved,
    state: computed(() => ({ elements: els(), palms: ps() })),
    elements: computed(() => [...els().values()].filter((e) => !e.deletedAt)),
    palms: computed(() => [...ps().values()].filter((p) => !p.deletedAt)),
    palmStates: computed(() => new Map<string, string>()),
    canManage: signal(true),
    who: signal<string | null>(null),
    start: async () => undefined,
    record: async (kind: string, data: CourseElement | Palm) => {
      saved.push({ kind, data });
      if (kind === 'element.saved') {
        els.update((m) => new Map(m).set(data.id, data as CourseElement));
      } else if (kind === 'palm.saved') {
        ps.update((m) => new Map(m).set(data.id, data as Palm));
      }
    },
    deletePalm: async () => null,
    restorePalm: async () => undefined,
  };
}

async function until(
  harness: RouterTestingHarness,
  done: () => boolean = () => false,
  rounds = 60,
) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done()) return;
  }
}

function button(root: HTMLElement, text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find((b) =>
    b.textContent?.trim().startsWith(text),
  );
  if (!found) throw new Error(`No button "${text}"`);
  return found;
}

/** A tray item taken by the keyboard, as a pointer tap does. */
function tapTray(root: HTMLElement, label: string) {
  const item = [
    ...root.querySelectorAll<HTMLElement>('ga-drop-tray .item'),
  ].find((b) => b.textContent?.trim() === label);
  if (!item) throw new Error(`No tray item "${label}"`);
  item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
}

async function open(url: string, store: ReturnType<typeof fakeStore>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'build/paintball', component: PaintballScreen },
        { path: 'build/paintball/:fieldId', component: FieldEditor },
        { path: 'build/park-3d', component: Park3dScreen },
        {
          path: 'build/houses',
          component: PaintballScreen,
          data: { use: 'house' },
        },
        { path: 'build/houses/:fieldId', component: FieldEditor },
      ]),
      { provide: BuildStore, useValue: store },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => root.querySelector('h1') !== null);
  return { harness, root };
}

afterEach(() => {
  TestBed.resetTestingModule();
  localStorage.clear();
});

describe('paintball fields', () => {
  it('starts a field from a template and opens its designer', async () => {
    const store = fakeStore();
    const { harness, root } = await open('/build/paintball', store);
    expect(root.querySelector('h1')?.textContent).toContain('Paintball');
    button(root, SCENE_EN.pb.start).click();
    await until(harness, () => store.saved.length > 0);
    const field = store.saved[0]?.data as CourseElement;
    expect(field.kind).toBe('paintball-field');
    expect(field.code).toBe('PB-01');
    expect(field.field?.pieces.length ?? 0).toBe(0);
  });

  it('adds a door wall, extends it and lists what to buy', async () => {
    const el = newPaintballField('f1', [], [], 'empty', { x: 0, y: 0 });
    const store = fakeStore([el]);
    const { harness, root } = await open('/build/paintball/f1', store);
    await until(harness, () => root.querySelector('ga-drop-tray') !== null);
    // No WebGL here: the page says so and works from its lists.
    expect(root.querySelector('ga-scene-view')?.textContent).toContain(
      'can’t show 3D',
    );

    tapTray(root, SCENE_EN.pb.kinds.door);
    await until(harness, () => root.textContent?.includes('joined') === false);
    expect(root.querySelector('.side h2')?.textContent).toContain(
      SCENE_EN.pb.kinds.door,
    );
    // Its door is a hole in the wall, sized to walk through.
    expect(root.textContent).toContain(SCENE_EN.pb.opening(1));

    button(root, SCENE_EN.pb.turns.left).click();
    await until(harness);
    expect(root.textContent).toContain(SCENE_EN.pb.joinedTo(1));

    // The save waits for a pause in the changes.
    await new Promise((resolve) => setTimeout(resolve, 700));
    await until(harness, () => store.saved.length > 0);
    const saved = store.saved.at(-1)?.data as CourseElement;
    expect(saved.field?.pieces.map((p) => p.kind)).toEqual(['door', 'solid']);
    expect(saved.field?.links.length).toBe(1);

    const tabs = [...root.querySelectorAll<HTMLElement>('[role="tab"]')];
    tabs
      .find((t) => t.textContent?.includes(SCENE_EN.pb.tabs.materials))
      ?.click();
    await until(harness);
    expect(root.querySelector('.materials')?.textContent).toContain(
      SCENE_EN.pb.list.boards,
    );
  });

  it('says so when the field is not there', async () => {
    const { root } = await open('/build/paintball/nope', fakeStore());
    expect(root.textContent).toContain(SCENE_EN.pb.notFound);
  });
});

describe('houses', () => {
  it('starts a cabin from a template on the houses page', async () => {
    const store = fakeStore();
    const { harness, root } = await open('/build/houses', store);
    expect(root.querySelector('h1')?.textContent).toContain(
      SCENE_EN.house.title,
    );
    button(
      root,
      `${SCENE_EN.house.start}: ${SCENE_EN.house.templates['house-cabin'].name}`,
    ).click();
    await until(harness, () => store.saved.length > 0);
    const house = store.saved[0]?.data as CourseElement;
    expect(house.kind).toBe('house');
    expect(house.code).toBe('H-01');
    expect(house.field?.use).toBe('house');
    expect(house.field?.pieces.length).toBe(4);
  });

  it('builds with walls only, and lists the roof and floor', async () => {
    const el = newHouse('h1', [], [], 'house-cabin', { x: 0, y: 0 });
    const store = fakeStore([el]);
    const { harness, root } = await open('/build/houses/h1', store);
    await until(harness, () => root.querySelector('ga-drop-tray') !== null);
    const tray = root.querySelector('ga-drop-tray')?.textContent ?? '';
    // Walls and rooms; no bunkers, flags or start boxes in a house.
    expect(tray).toContain(SCENE_EN.pb.structures['house-room']);
    expect(tray).toContain(SCENE_EN.pb.structures.partition);
    expect(tray).not.toContain(SCENE_EN.pb.kinds.flag);
    expect(tray).not.toContain(SCENE_EN.pb.kinds.barrels);

    tapTray(root, SCENE_EN.pb.structures.partition);
    await until(harness, () => root.textContent?.includes('added') === true);
    await new Promise((resolve) => setTimeout(resolve, 700));
    await until(harness, () => store.saved.length > 0);
    const saved = store.saved.at(-1)?.data as CourseElement;
    expect(saved.field?.pieces.length).toBe(5);
    expect(saved.field?.pieces.at(-1)?.heightM).toBe(2.5);

    const tabs = [...root.querySelectorAll<HTMLElement>('[role="tab"]')];
    tabs
      .find((t) => t.textContent?.includes(SCENE_EN.house.tabs.materials))
      ?.click();
    await until(harness);
    const list = root.querySelector('.materials')?.textContent ?? '';
    expect(list).toContain(SCENE_EN.pb.list.roof);
    expect(list).toContain(SCENE_EN.pb.list.floor);
    expect(list).not.toContain(SCENE_EN.pb.list.net);
  });
});

describe('the park in 3D', () => {
  it('lists the park and adds a palm from the tray', async () => {
    const palm = blankPalm('p1', 'P-01', { at: { x: 4, y: 2 } });
    const store = fakeStore([], [palm]);
    const { harness, root } = await open('/build/park-3d', store);
    expect(root.querySelector('h1')?.textContent).toContain(
      SCENE_EN.park.title,
    );
    expect(root.querySelector('.piece-list')?.textContent).toContain('P-01');

    tapTray(root, SCENE_EN.park.newPalm);
    await until(harness, () => store.saved.length > 0);
    const added = store.saved[0]?.data as Palm;
    expect(store.saved[0]?.kind).toBe('palm.saved');
    expect(added.code).toBe('P-02');
    expect(added.at).not.toBeNull();
    // Kept clear of the palm already there.
    expect(added.at).not.toEqual(palm.at);
  });
});
