import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { languageStorageKey, PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_DATABASE, PARK_REMOTE } from '../park/park-remote.token';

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

function card(root: HTMLElement, name: string): HTMLElement {
  const heading = [...root.querySelectorAll('h2')].find(
    (h) => h.textContent?.trim() === name,
  );
  const article = heading?.closest('article');
  if (!article) throw new Error(`No card for ${name}`);
  return article as HTMLElement;
}

function choose(root: HTMLElement, line: number, answer: 'OK' | 'Not OK') {
  const fieldset = root.querySelectorAll('fieldset')[line] as HTMLElement;
  const label = [...fieldset.querySelectorAll('label.choice')].find(
    (l) => l.textContent?.trim() === answer,
  );
  (label?.querySelector('input') as HTMLInputElement).click();
}

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(lang: 'en' | 'ar' = 'en', url = '/') {
  db = new ParkDatabase(`board-test-${++n}`);
  remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage(lang);
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(
    harness,
    () => root.querySelectorAll('article, fieldset, h1').length > 0,
  );
  return { harness, root };
}

afterEach(async () => {
  // Stop the sync before its database goes away.
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('status board', () => {
  it('shows every activity with its state in words', async () => {
    const { root } = await open();
    expect(root.querySelectorAll('article')).toHaveLength(5);
    expect(card(root, 'Zipline').textContent).toContain('Open');
    expect(card(root, 'Archery').textContent).toContain('Paused');
    expect(card(root, 'Climbing wall').textContent).toContain(
      'Missing on duty: Instructor.',
    );
    expect(root.textContent).toContain('Demo park');
  });

  it('closes an activity when a fault is reported, and says so', async () => {
    const { harness, root } = await open();
    (
      card(root, 'Zipline').querySelector('button.fault') as HTMLButtonElement
    ).click();
    await until(
      harness,
      () => card(root, 'Zipline').textContent?.includes('Closed') ?? false,
    );

    const after = card(root, 'Zipline');
    expect(after.textContent).toContain('Closed');
    expect(after.textContent).toContain('A check failed.');
    expect(root.querySelector('.announce')?.textContent).toContain(
      'Fault reported: Zipline',
    );
  });

  it('closes at once on a fault reported with no signal (fail-safe)', async () => {
    const { harness, root } = await open();
    remote.setOnline(false);
    (
      card(root, 'Zipline').querySelector('button.fault') as HTMLButtonElement
    ).click();
    await until(
      harness,
      () => root.textContent?.includes('Checks waiting to send: 1') ?? false,
    );

    expect(card(root, 'Zipline').textContent).toContain('Closed');
    expect(root.textContent).toContain('Checks waiting to send: 1');
  });

  it('reads right to left in Arabic', async () => {
    const { root } = await open('ar');
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(card(root, 'زيبلاين').textContent).toContain('مفتوح');
  });
});

describe('opening checklist', () => {
  it('opens the movie night once every line is OK', async () => {
    const { harness, root } = await open();
    const link = card(root, 'Movie night').querySelector(
      'a.checklist',
    ) as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Opening checklist');
    link.click();
    await until(harness, () => root.querySelectorAll('fieldset').length === 2);

    expect(root.querySelector('h1')?.textContent).toContain(
      'Opening checklist: Movie night',
    );
    choose(root, 0, 'OK');
    choose(root, 1, 'OK');
    await until(harness);
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(
      harness,
      () =>
        TestBed.inject(Router).url === '/' && !!root.querySelector('article'),
    );
    await until(
      harness,
      () => card(root, 'Movie night').textContent?.includes('Open') ?? false,
    );

    expect(card(root, 'Movie night').textContent).toContain('Open');
    expect(root.querySelector('.announce')?.textContent).toContain(
      'Checklist saved for Movie night.',
    );
    const sent = (await remote.today()).checks.at(-1);
    expect(sent?.answers).toHaveLength(2);
  });

  it('asks for every answer, and a note on what isn’t OK', async () => {
    const { harness, root } = await open(
      'en',
      '/checklist/demo-cinema/opening',
    );
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Answer every line.',
    );

    choose(root, 0, 'OK');
    choose(root, 1, 'Not OK');
    await until(harness);
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Say what you found on each line that isn’t OK.',
    );
    expect(TestBed.inject(Router).url).toContain('/checklist/');
  });

  it('keeps a failed checklist closed, with the reason', async () => {
    const { harness, root } = await open(
      'en',
      '/checklist/demo-cinema/opening',
    );
    choose(root, 0, 'OK');
    choose(root, 1, 'Not OK');
    await until(harness);
    type(
      root.querySelector('textarea') as HTMLTextAreaElement,
      'Licence missing',
    );
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(harness, () => !!root.querySelector('article'));
    await until(
      harness,
      () =>
        card(root, 'Movie night').textContent?.includes('A check failed') ??
        false,
    );

    expect(card(root, 'Movie night').textContent).toContain('Closed');
    expect(card(root, 'Movie night').textContent).toContain('A check failed.');
  });

  it('waits for the server before a pass counts, with no signal', async () => {
    const { harness, root } = await open(
      'en',
      '/checklist/demo-cinema/opening',
    );
    remote.setOnline(false);
    choose(root, 0, 'OK');
    choose(root, 1, 'OK');
    await until(harness);
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(harness, () => !!root.querySelector('article'));
    await until(
      harness,
      () => root.textContent?.includes('Checks waiting to send: 1') ?? false,
    );

    const night = card(root, 'Movie night');
    expect(night.textContent).toContain('Closed');
    expect(night.textContent).toContain('A checklist is saved on this phone.');
    expect(night.querySelector('a.checklist')).toBeNull();

    remote.setOnline(true);
    (
      [...root.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Send now',
      ) as HTMLButtonElement
    ).click();
    await until(
      harness,
      () => card(root, 'Movie night').textContent?.includes('Open') ?? false,
    );
    expect(card(root, 'Movie night').textContent).toContain('Open');
    expect(root.textContent).not.toContain('Checks waiting to send');
  });

  it('says so when an activity has no checklist yet', async () => {
    const { harness, root } = await open(
      'en',
      '/checklist/demo-cinema/opening',
    );
    await remote.saveChecklist('demo-cinema', 'opening', []);
    await TestBed.inject(Router).navigateByUrl('/');
    await until(harness, () => !!root.querySelector('article'));
    await TestBed.inject(Router).navigateByUrl(
      '/checklist/demo-cinema/opening',
    );
    await until(
      harness,
      () => root.textContent?.includes('no checklist') ?? false,
    );
    expect(root.textContent).toContain('There’s no checklist for this yet.');
    expect(root.querySelector('button[type=submit]')).toBeNull();
  });
});

describe('checklist editor', () => {
  it('saves a list that staff then answer', async () => {
    const { harness, root } = await open('en', '/admin/checklists');
    await until(harness, () => root.querySelectorAll('fieldset').length > 0);
    // The first activity's opening list: the zipline's four lines.
    expect(root.querySelectorAll('fieldset')).toHaveLength(4);

    (
      root.querySelector(
        'button[aria-label="Move line 2 up"]',
      ) as HTMLButtonElement
    ).click();
    await until(harness);
    const removeLast = [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Remove line 4',
    ) as HTMLButtonElement;
    removeLast.click();
    await until(harness);
    expect(root.querySelectorAll('fieldset')).toHaveLength(3);

    const save = [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Save checklist',
    ) as HTMLButtonElement;
    save.click();
    await until(
      harness,
      () => root.textContent?.includes('Checklist saved.') ?? false,
    );

    const zipline = (await remote.today()).checklists
      .filter((i) => i.activityId === 'demo-zipline' && i.kind === 'opening')
      .sort((a, b) => a.position - b.position);
    expect(zipline.map((i) => i.text.en)).toEqual([
      'Trolleys, lanyards and harnesses inspected',
      'Cable, clamps and anchors: no visible damage or movement',
      'Brake tested with a test load',
    ]);
  });

  it('refuses a line missing a language', async () => {
    const { harness, root } = await open('en', '/admin/checklists');
    await until(harness, () => root.querySelectorAll('fieldset').length > 0);
    const add = [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Add a line',
    ) as HTMLButtonElement;
    add.click();
    await until(harness);
    type(root.querySelector('#line-4-en') as HTMLInputElement, 'Only English');
    const save = [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Save checklist',
    ) as HTMLButtonElement;
    save.click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Every line needs all three languages.',
    );
  });

  it('says so when there is no signal', async () => {
    const { harness, root } = await open('en', '/admin/checklists');
    await until(harness, () => root.querySelectorAll('fieldset').length > 0);
    remote.setOnline(false);
    const save = [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Save checklist',
    ) as HTMLButtonElement;
    save.click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'No signal: the checklist wasn’t saved.',
    );
  });
});

describe('GabesI18n.restore', () => {
  beforeEach(() => {
    db = new ParkDatabase(`i18n-test-${++n}`);
  });

  it('starts staff in Arabic when they never picked a language', () => {
    TestBed.configureTestingModule({});
    TestBed.inject(GabesI18n).restore();
    expect(TestBed.inject(GabesI18n).lang()).toBe('ar');
  });

  it('keeps a language someone picked', () => {
    localStorage.setItem(languageStorageKey, 'fr');
    TestBed.configureTestingModule({});
    TestBed.inject(GabesI18n).restore();
    expect(TestBed.inject(GabesI18n).lang()).toBe('fr');
  });
});
