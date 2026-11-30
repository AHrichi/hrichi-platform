import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { ParkBoard } from '../board/park-board';
import { GABES_ROUTES } from '../gabes.routes';
import { CheckSync } from '../park/check-sync';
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

function choose(root: HTMLElement, label: string) {
  const l = [...root.querySelectorAll('label.choice')].find(
    (x) => x.textContent?.trim() === label,
  );
  (l?.querySelector('input') as HTMLInputElement).click();
}

function select(root: HTMLElement, id: string, text: string) {
  const s = root.querySelector(`#${id}`) as HTMLSelectElement;
  const option = [...s.options].find((o) => o.textContent?.trim() === text);
  s.value = option?.value ?? '';
  s.dispatchEvent(new Event('change'));
}

const titles = (root: HTMLElement) =>
  [...root.querySelectorAll('.cards h2')].map((h) => h.textContent?.trim());

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(url: string) {
  db = new ParkDatabase(`incidents-test-${++n}`);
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
  await until(harness, () => !root.textContent?.includes('Loading'));
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

async function fillReport(harness: RouterTestingHarness, root: HTMLElement) {
  await until(
    harness,
    () => !!root.querySelector('#incident-where option + option'),
  );
  choose(root, 'Injury');
  select(root, 'incident-where', 'Zipline');
  type(
    root.querySelector('#incident-what') as HTMLTextAreaElement,
    'Rider bumped a knee landing at the palm.',
  );
  type(
    root.querySelector('#incident-who') as HTMLInputElement,
    'Visitor, about 30',
  );
  await until(harness);
}

describe('incidents', () => {
  it('says what a report is missing, and moves to the first field', async () => {
    const { harness, root } = await open('/incidents/new');
    byText(root, 'Save the report').click();
    await until(harness);
    expect(root.textContent).toContain('Choose what happened.');
    expect(root.textContent).toContain('Describe what happened.');
    expect(root.querySelector('[aria-invalid="true"]')?.tagName).toBe(
      'FIELDSET',
    );
  });

  it('saves a report, lists it, and closes the activity until it is cleared', async () => {
    const { harness, root } = await open('/incidents/new');
    await fillReport(harness, root);
    const close = root.querySelector('.check-row input') as HTMLInputElement;
    expect(close.checked).toBe(true);
    byText(root, 'Save the report').click();
    await until(harness, () => titles(root).includes('Injury'));
    expect(root.textContent).toContain('Report saved.');
    expect(root.textContent).toContain('Rider bumped a knee');

    const board = TestBed.inject(ParkBoard);
    await board.load();
    const zip = board.rows().find((r) => r.activity.kind === 'zipline');
    expect(zip?.status.reasons.map((r) => r.code)).toContain('failed-check');
  });

  it('keeps a report on the phone with no signal, and sends it later', async () => {
    const { harness, root } = await open('/incidents/new');
    remote.setOnline(false);
    await fillReport(harness, root);
    (root.querySelector('.check-row input') as HTMLInputElement).click();
    await until(harness);
    byText(root, 'Save the report').click();
    await until(
      harness,
      () =>
        root.textContent?.includes('On this phone, waiting to send') ?? false,
    );
    const sync = TestBed.inject(CheckSync);
    expect(sync.pendingCount()).toBe(1);
    // Nothing to open while it's only on the phone.
    expect(root.querySelector('.cards h2 a')).toBeNull();

    remote.setOnline(true);
    await sync.flush();
    await until(harness, () => !!root.querySelector('.cards h2 a'));
    expect(sync.pendingCount()).toBe(0);
    expect(root.textContent).not.toContain('waiting to send');
  });

  it('adds follow-ups, and one of them closes the incident', async () => {
    const { harness, root } = await open('/incidents/new');
    await fillReport(harness, root);
    byText(root, 'Save the report').click();
    await until(harness, () => !!root.querySelector('.cards h2 a'));
    (root.querySelector('.cards h2 a') as HTMLElement).click();
    await until(harness, () => !!root.querySelector('#incident-note'));
    expect(root.querySelector('h1')?.textContent).toContain('Injury');
    expect(root.textContent).toContain('Involved: Visitor, about 30');

    byText(root, 'Save the follow-up').click();
    await until(harness);
    expect(root.textContent).toContain('Write the follow-up.');

    type(
      root.querySelector('#incident-note') as HTMLTextAreaElement,
      'Called the family; ice and rest.',
    );
    (root.querySelector('.check-row input') as HTMLInputElement).click();
    await until(harness);
    byText(root, 'Save the follow-up').click();
    await until(harness, () => !root.querySelector('#incident-note'));
    expect(root.textContent).toContain('Called the family; ice and rest.');
    expect(root.querySelector('ah-badge')?.textContent).toContain('Closed');
  });

  it('says so when a report is not there', async () => {
    const { root } = await open('/incidents/no-such-report');
    expect(root.textContent).toContain('This report isn’t here');
  });

  it('refuses a photo the phone cannot read, and keeps the form', async () => {
    const { harness, root } = await open('/incidents/new');
    const input = root.querySelector('#incident-photos') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: [new File(['not an image'], 'x.jpg', { type: 'image/jpeg' })],
    });
    input.dispatchEvent(new Event('change'));
    await until(
      harness,
      () => root.textContent?.includes('couldn’t be read') ?? false,
    );
    expect(root.querySelectorAll('.photos img')).toHaveLength(0);
  });
});
