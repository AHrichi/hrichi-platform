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

async function open(url: string, lang: 'en' | 'ar' = 'en') {
  db = new SignDatabase(`signs-test-${++n}`);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'build/signs', component: SignsScreen },
        { path: 'build/signs/new/:templateId', component: SignEditor },
        { path: 'build/signs/:id', component: SignEditor },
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
        useValue: { elements: signal([]), start: async () => undefined },
      },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage(lang);
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(
    harness,
    () => root.querySelector('h1, .editor, .empty') !== null,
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
    const { harness, root } = await open('/build/signs');
    await until(harness, () => root.querySelector('.mine .empty') !== null);
    expect(root.querySelector('h1')?.textContent).toContain('Signs');
    expect(root.textContent).toContain('No signs yet');
    const templates = () => root.querySelectorAll('.gallery a.template').length;
    expect(templates()).toBeGreaterThan(20);
    const chips = [...root.querySelectorAll<HTMLButtonElement>('.chip')];
    expect(chips[0]?.getAttribute('aria-pressed')).toBe('true');
    chips[2]?.click();
    await until(harness);
    expect(chips[2]?.getAttribute('aria-pressed')).toBe('true');
    expect(root.textContent).toContain('Zip line');
  });

  it('finds templates by name', async () => {
    const { harness, root } = await open('/build/signs');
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
    const { harness, root } = await open('/build/signs/new/rules-board');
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
    const { harness, root } = await open('/build/signs/new/no-smoking');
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
    const { root } = await open('/build/signs/new/how-to', 'ar');
    const title = root.querySelector('#sf-title') as HTMLInputElement;
    expect(title.getAttribute('dir')).toBe('rtl');
    expect(title.value.length).toBeGreaterThan(0);
    const text = [...root.querySelectorAll('svg[role="img"] text')];
    expect(text.some((t) => t.getAttribute('direction') === 'rtl')).toBe(true);
  });

  it('says so when the sign is not on this phone', async () => {
    const { root } = await open('/build/signs/sign-nowhere');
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
    const { harness } = await open('/build/signs/new/first-aid');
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
