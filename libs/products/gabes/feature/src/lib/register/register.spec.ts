import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../park/park-remote.token';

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

const byText = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll('button, a')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLElement;

const cardTitles = (root: HTMLElement) =>
  [...root.querySelectorAll('.cards h2')].map((h) =>
    (h.textContent ?? '').replace(/\s+/g, ' ').trim(),
  );

function cardOf(root: HTMLElement, text: string): HTMLElement {
  const card = [...root.querySelectorAll('.cards article')].find((a) =>
    a.querySelector('h2')?.textContent?.includes(text),
  );
  if (!card) throw new Error(`No card for ${text}`);
  return card as HTMLElement;
}

function choose(scope: HTMLElement, label: string) {
  const l = [...scope.querySelectorAll('label.choice')].find(
    (x) => x.textContent?.trim() === label,
  );
  (l?.querySelector('input') as HTMLInputElement).click();
}

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(url: string) {
  db = new ParkDatabase(`register-test-${++n}`);
  remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(
    harness,
    () => root.querySelectorAll('.cards article').length > 0,
  );
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('equipment', () => {
  it('lists what needs attention first, most urgent on top', async () => {
    const { root } = await open('/equipment');
    expect(cardTitles(root)).toEqual([
      'T-02 Trolley',
      'L-01 Lanyard',
      'H-02 Harness',
      'K-01 Helmet',
    ]);
    expect(cardOf(root, 'T-02').textContent).toContain('Failed check');
    expect(cardOf(root, 'T-02').textContent).toContain('Wheel wobbles');
    expect(cardOf(root, 'L-01').textContent).toContain('Past its last day');
  });

  it('records a passed check, and the item leaves the list', async () => {
    const { harness, root } = await open('/equipment');
    byText(cardOf(root, 'H-02'), 'Check H-02').click();
    await until(harness, () => !!cardOf(root, 'H-02').querySelector('form'));
    byText(cardOf(root, 'H-02'), 'Save the check').click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Choose OK or Not OK.',
    );
    choose(cardOf(root, 'H-02'), 'OK');
    await until(harness);
    byText(cardOf(root, 'H-02'), 'Save the check').click();
    await until(
      harness,
      () => root.textContent?.includes('Check saved for H-02.') ?? false,
    );
    expect(cardTitles(root)).not.toContain('H-02 Harness');
  });

  it('takes an item out of use when its check fails, with what was found', async () => {
    const { harness, root } = await open('/equipment');
    byText(cardOf(root, 'K-01'), 'Check K-01').click();
    await until(harness, () => !!cardOf(root, 'K-01').querySelector('form'));
    choose(cardOf(root, 'K-01'), 'Not OK');
    await until(harness);
    byText(cardOf(root, 'K-01'), 'Save the check').click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Say what you found.',
    );
    type(
      cardOf(root, 'K-01').querySelector('textarea') as HTMLTextAreaElement,
      'Cracked shell',
    );
    await until(harness);
    byText(cardOf(root, 'K-01'), 'Save the check').click();
    await until(
      harness,
      () => cardOf(root, 'K-01').textContent?.includes('Failed check') ?? false,
    );
    expect(cardOf(root, 'K-01').textContent).toContain('Cracked shell');
  });

  it('adds an item, refusing a taken tag, and retires one', async () => {
    const { harness, root } = await open('/equipment');
    byText(root, 'Add an item').click();
    await until(harness, () => !!root.querySelector('#eq-label'));
    type(root.querySelector('#eq-label') as HTMLInputElement, 'H-01');
    type(root.querySelector('#eq-every') as HTMLInputElement, '30');
    await until(harness);
    byText(root, 'Save').click();
    await until(harness, () => !!root.querySelector('p.problem[role=alert]'));
    expect(root.textContent).toContain('Another item has that tag.');

    type(root.querySelector('#eq-label') as HTMLInputElement, 'H-09');
    type(root.querySelector('#eq-every') as HTMLInputElement, '0');
    await until(harness);
    byText(root, 'Save').click();
    await until(harness);
    expect(root.textContent).toContain('Enter a number of days from 1 to 366.');

    type(root.querySelector('#eq-every') as HTMLInputElement, '30');
    await until(harness);
    byText(root, 'Save').click();
    await until(
      harness,
      () => root.textContent?.includes('Item saved.') ?? false,
    );
    // New and never checked: it needs attention at once (fail-safe).
    expect(cardTitles(root)).toContain('H-09 Harness');

    byText(cardOf(root, 'T-02'), 'Retire T-02').click();
    await until(harness, () => !cardTitles(root).includes('T-02 Trolley'));
    const all = [...root.querySelectorAll('[role=radio]')].find(
      (b) => b.textContent?.trim() === 'All',
    ) as HTMLElement;
    all.click();
    await until(harness, () => cardTitles(root).includes('T-02 Trolley'));
    expect(cardOf(root, 'T-02').textContent).toContain('Retired');
  });
});

describe('inspections', () => {
  it('lists the most urgent first', async () => {
    const { root } = await open('/inspections');
    const titles = cardTitles(root);
    expect(titles[0]).toBe('Fire extinguisher check');
    expect(cardOf(root, 'Fire extinguisher').textContent).toContain(
      'Never done',
    );
    expect(titles[1]).toBe('Zipline operational inspection');
    expect(cardOf(root, 'Zipline operational').textContent).toContain(
      'Due soon',
    );
  });

  it('closes the zipline on the board when its yearly inspection fails', async () => {
    const { harness, root } = await open('/inspections');
    const yearly = () => cardOf(root, 'Zipline yearly inspection');
    byText(yearly(), 'Record: Zipline yearly inspection').click();
    await until(harness, () => !!yearly().querySelector('form'));

    choose(yearly(), 'Failed');
    await until(harness);
    byText(yearly(), 'Save the inspection').click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Write who inspected.',
    );
    type(
      yearly().querySelector('input[id^=rec-who]') as HTMLInputElement,
      'Inspection body',
    );
    await until(harness);
    byText(yearly(), 'Save the inspection').click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Say what failed.',
    );
    type(
      yearly().querySelector('textarea') as HTMLTextAreaElement,
      'Clamp corrosion',
    );
    await until(harness);
    byText(yearly(), 'Save the inspection').click();
    await until(
      harness,
      () => yearly().textContent?.includes('Failed') ?? false,
    );

    await TestBed.inject(Router).navigateByUrl('/');
    await until(harness, () => root.querySelectorAll('article').length > 0);
    const zipline = [...root.querySelectorAll('article')].find(
      (a) => a.querySelector('h2')?.textContent?.trim() === 'Zipline',
    );
    expect(zipline?.textContent).toContain('Closed');
    expect(zipline?.textContent).toContain(
      'Inspection not up to date: Zipline yearly inspection.',
    );
  });

  it('refuses a date in the future', async () => {
    const { harness, root } = await open('/inspections');
    const op = () => cardOf(root, 'Zipline operational');
    byText(op(), 'Record: Zipline operational inspection').click();
    await until(harness, () => !!op().querySelector('form'));
    type(
      op().querySelector('input[type=date]') as HTMLInputElement,
      '2999-01-01',
    );
    choose(op(), 'Passed');
    await until(harness);
    byText(op(), 'Save the inspection').click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'not a future one',
    );
  });

  it('adds a plan, with its name in every language', async () => {
    const { harness, root } = await open('/inspections');
    byText(root, 'Add an inspection').click();
    await until(harness, () => !!root.querySelector('#plan-every'));
    byText(root, 'Save').click();
    await until(harness);
    const alert = root.querySelector('ul[role=alert]')?.textContent ?? '';
    expect(alert).toContain('Write the name in all three languages.');
    expect(alert).toContain('Enter a number of days from 1 to 1096.');

    type(
      root.querySelector('#plan-title-ar') as HTMLInputElement,
      'فحص الحبال',
    );
    type(
      root.querySelector('#plan-title-fr') as HTMLInputElement,
      'Contrôle des cordes',
    );
    type(
      root.querySelector('#plan-title-en') as HTMLInputElement,
      'Rope inspection',
    );
    type(root.querySelector('#plan-every') as HTMLInputElement, '90');
    await until(harness);
    byText(root, 'Save').click();
    await until(
      harness,
      () => root.textContent?.includes('Inspection saved.') ?? false,
    );
    expect(cardOf(root, 'Rope inspection').textContent).toContain('Never done');
  });
});
