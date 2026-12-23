import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { procedureById } from '@ah/products/gabes/domain/howto';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../../gabes.routes';
import { GABES_FOCUS } from '../../park/focus';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { GUIDES_COPY } from './guides-i18n';

/**
 * Lets the page settle: until `done` holds or, with no `done`, until the
 * page stays the same three rounds running. (Waiting all 60 rounds after
 * every click made the long runner tests pass the 5 s limit.)
 */
async function until(
  harness: RouterTestingHarness,
  done?: () => boolean,
  rounds = 60,
) {
  const page = harness.fixture.nativeElement as HTMLElement;
  let last = '';
  let same = 0;
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done) {
      if (done()) return;
      continue;
    }
    const now = page.innerHTML;
    same = now === last ? same + 1 : 0;
    last = now;
    if (same >= 3) return;
  }
}

let n = 0;
let db: ParkDatabase;

async function open(url: string, fresh = true) {
  if (!fresh) TestBed.resetTestingModule();
  db = new ParkDatabase(`guides-test-${++n}`);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      { provide: PARK_DATABASE, useValue: db },
      { provide: GABES_FOCUS, useValue: 'build' },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => !!root.querySelector('h1'));
  return { harness, root, router: TestBed.inject(Router) };
}

const button = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === text,
  );

async function type(
  harness: RouterTestingHarness,
  root: HTMLElement,
  text: string,
) {
  const input = must(root.querySelector<HTMLInputElement>('#guide-search'));
  input.value = text;
  input.dispatchEvent(new Event('input'));
  await until(harness);
}

const LADDER = must(procedureById('guide-ladder'));

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('the guides hub (ADR-0040)', () => {
  it('finds a guide by a word in any language and opens it step by step', async () => {
    const { harness, root } = await open('/guides');
    expect(root.querySelector('h1')?.textContent).toBe('Guides and tools');
    expect(root.querySelector('label[for="guide-search"]')?.textContent).toBe(
      'Find a guide',
    );
    expect(root.querySelectorAll('.tile').length).toBe(8);

    await type(harness, root, 'echelle');
    const first = root.querySelector<HTMLAnchorElement>('.results a');
    expect(first?.getAttribute('href')).toBe('/guides/do/guide-ladder');
    expect(first?.textContent).toContain('Using a ladder');
    expect(first?.textContent).toContain('Draft');
    expect(root.querySelector('.count')?.textContent).toMatch(
      /Guides found: \d+/,
    );
    expect(root.querySelectorAll('.tile').length).toBe(0);

    await type(harness, root, 'zzzz nothing');
    expect(root.querySelector('.count')?.textContent?.trim()).toBe(
      'No guide has all of these words. Try one word.',
    );
  });
});

describe('the step runner', () => {
  it('starts only once everything is ticked, then goes a step at a time to done', async () => {
    const { harness, root } = await open('/guides/do/guide-ladder');
    expect(root.querySelector('h1')?.textContent).toBe('Using a ladder');
    expect(root.querySelector('[role="note"]')?.textContent).toContain(
      'Not approved by the owner',
    );
    const start = must(button(root, 'Start'));
    expect(start.disabled).toBe(true);
    const boxes = root.querySelectorAll<HTMLInputElement>('.ticks input');
    expect(boxes.length).toBe(LADDER.wear.length + LADDER.before.length);
    for (const box of boxes) box.click();
    await until(harness);
    expect(start.disabled).toBe(false);

    start.click();
    await until(harness);
    const total = LADDER.steps.length;
    expect(root.querySelector('h2')?.textContent?.trim()).toBe(
      `Step 1 of ${total}`,
    );
    expect(root.querySelector('.step-text')?.textContent).toBe(
      must(LADDER.steps[0]).en,
    );
    expect(root.ownerDocument.activeElement?.id).toBe('stage-title');

    must(button(root, 'Back')).click();
    await until(harness);
    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Get ready');
    must(button(root, 'Start')).click();
    await until(harness);
    for (let i = 1; i < total; i++) {
      must(button(root, 'Next step')).click();
      await until(harness);
    }
    must(button(root, 'Last step done')).click();
    await until(harness);
    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Done');
    expect(root.textContent).toContain('Every step done, at');
    expect(
      root.querySelector('a[href="/guides/safety/guide-ladder"]')?.textContent,
    ).toContain('The whole card');
  });

  it('asks for the checks after the steps when a card has them', async () => {
    const knot = must(procedureById('knot-eight-follow'));
    expect(knot.check.length).toBeGreaterThan(0);
    const { harness, root } = await open('/guides/do/knot-eight-follow');
    if (button(root, 'Start')?.disabled) {
      for (const box of root.querySelectorAll<HTMLInputElement>('.ticks input'))
        box.click();
      await until(harness);
    }
    must(button(root, 'Start')).click();
    await until(harness);
    for (let i = 1; i < knot.steps.length; i++) {
      must(button(root, 'Next step')).click();
      await until(harness);
    }
    must(button(root, 'Last step done')).click();
    await until(harness);
    expect(root.querySelector('h2')?.textContent?.trim()).toBe(
      'Check it before you trust it',
    );
    expect(must(button(root, 'Done')).disabled).toBe(true);
    for (const box of root.querySelectorAll<HTMLInputElement>('.ticks input'))
      box.click();
    await until(harness);
    must(button(root, 'Done')).click();
    await until(harness);
    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Done');
  });

  it('keeps the step after a reload, and offers to carry on from the hub', async () => {
    let { harness, root } = await open('/guides/do/guide-ladder');
    for (const box of root.querySelectorAll<HTMLInputElement>('.ticks input'))
      box.click();
    await until(harness);
    must(button(root, 'Start')).click();
    await until(harness);
    must(button(root, 'Next step')).click();
    await until(harness);

    ({ harness, root } = await open('/guides/do/guide-ladder', false));
    await until(harness, () => !!root.querySelector('.step-text'));
    expect(root.querySelector('h2')?.textContent?.trim()).toBe(
      `Step 2 of ${LADDER.steps.length}`,
    );

    await harness.navigateByUrl('/guides');
    await until(harness, () => !!root.querySelector('.carry-on'));
    const card = root.querySelector<HTMLAnchorElement>('.carry-on');
    expect(card?.getAttribute('href')).toBe('/guides/do/guide-ladder');
    expect(card?.textContent).toContain('Using a ladder');
    expect(card?.textContent).toContain(`Step 2 of ${LADDER.steps.length}`);
  });

  it('says so when there is no guide at the address', async () => {
    const { root } = await open('/guides/do/nothing-here');
    expect(root.querySelector('h1')?.textContent).toBe(
      'There is no guide at this address.',
    );
  });

  it('is linked from the safety guide and the knot card', async () => {
    const { harness, root } = await open('/guides/safety/guide-ladder');
    expect(
      root.querySelector('a[href="/guides/do/guide-ladder"]')?.textContent,
    ).toContain('Do it step by step');
    await harness.navigateByUrl('/guides/knots/knot-eight-follow');
    await until(
      harness,
      () => !!root.querySelector('a[href="/guides/do/knot-eight-follow"]'),
    );
    expect(
      root.querySelector('a[href="/guides/do/knot-eight-follow"]'),
    ).not.toBeNull();
  });
});

describe('the guides words', () => {
  type Shape = Record<string, unknown>;
  function shape(value: unknown): unknown {
    if (typeof value === 'function') return `fn${value.length}`;
    if (value && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value as Shape).map(([k, v]) => [k, shape(v)]),
      );
    return typeof value;
  }

  it('have the same keys and arguments in every language', () => {
    expect(shape(GUIDES_COPY.fr)).toEqual(shape(GUIDES_COPY.en));
    expect(shape(GUIDES_COPY.ar)).toEqual(shape(GUIDES_COPY.en));
  });
});

/** The value, or a failed test saying it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing');
  return value;
}
