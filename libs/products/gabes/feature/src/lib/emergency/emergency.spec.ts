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

const has = (root: HTMLElement, text: string) =>
  root.textContent?.includes(text) ?? false;

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(url: string, offline = false) {
  db = new ParkDatabase(`emergency-test-${++n}`);
  remote = new DemoParkRemote();
  if (offline) remote.setOnline(false);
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
  await until(harness, () => !has(root, 'Loading'));
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('the emergency plan', () => {
  it('puts the numbers to call first, as links that dial', async () => {
    const { harness, root } = await open('/emergency');
    await until(harness, () => !!root.querySelector('.call'));
    const call = root.querySelector('.call') as HTMLAnchorElement;
    expect(call.getAttribute('href')).toBe('tel:+21600000000');
    expect(call.getAttribute('aria-label')).toBe(
      'Call Park manager (demo): +216 00 000 000',
    );
    expect(
      [...root.querySelectorAll('.sections h2')].map((h) => h.textContent),
    ).toEqual(['Raise the alarm', 'Rescue on the zipline']);
  });

  it('opens from the phone’s copy with no signal', async () => {
    const first = await open('/emergency');
    await until(first.harness, () => !!first.root.querySelector('.call'));
    expect(localStorage.getItem('gabes.emergency-plan')).toContain(
      'Raise the alarm',
    );

    // The app opened again on the same phone, now with no signal.
    TestBed.resetTestingModule();
    await db.delete();
    const { harness, root } = await open('/emergency', true);
    await until(harness, () => has(root, 'No signal'));
    expect(root.textContent).toContain(
      'No signal: this is the copy kept on this phone.',
    );
    expect(root.textContent).toContain('Raise the alarm');
    expect(root.querySelector('.call')).not.toBeNull();
  });

  it('says so when this phone has never loaded it and has no signal', async () => {
    const { harness, root } = await open('/emergency', true);
    await until(harness, () => has(root, 'No signal'));
    expect(root.textContent).toContain(
      'No signal, and this phone hasn’t loaded the plan yet.',
    );
  });
});

describe('the drill log', () => {
  it('logs a drill, saying first what is missing', async () => {
    const { harness, root } = await open('/emergency');
    await until(harness, () => has(root, 'Last drill'));
    byText(root, 'Log a drill').click();
    await until(harness, () => !!root.querySelector('#drill-scenario'));
    byText(root, 'Save the drill').click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Say what was practised.',
    );
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Tick who took part.',
    );

    type(
      root.querySelector('#drill-scenario') as HTMLTextAreaElement,
      'Evacuation of the tower',
    );
    type(root.querySelector('#drill-minutes') as HTMLInputElement, '9');
    const people = [
      ...root.querySelectorAll('.people label'),
    ] as HTMLLabelElement[];
    (people[0]?.querySelector('input') as HTMLInputElement).click();
    (people[2]?.querySelector('input') as HTMLInputElement).click();
    await until(harness);
    byText(root, 'Save the drill').click();
    await until(harness, () => has(root, 'Drill saved.'));
    const first = root.querySelector('.log li')?.textContent ?? '';
    expect(first).toContain('Evacuation of the tower');
    expect(first).toContain('9 min');
    expect(first).toContain('With Yassine B. and Hamza T.');
  });
});

describe('the plan editor', () => {
  it('lets the owner add a section and a number, in three languages', async () => {
    const { harness, root } = await open('/admin/emergency');
    await until(harness, () => !!root.querySelector('#s-title-1-en'));
    byText(root, 'Add a section').click();
    byText(root, 'Add a number').click();
    await until(harness, () => !!root.querySelector('#s-title-2-en'));
    type(root.querySelector('#s-title-2-en') as HTMLInputElement, 'Evacuate');
    type(root.querySelector('#c-phone-1') as HTMLInputElement, 'soon');
    await until(harness);
    byText(root, 'Save the plan').click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    const alert = root.querySelector('[role=alert]')?.textContent ?? '';
    expect(alert).toContain('Section 3: a title in all three languages.');
    expect(alert).toContain('Section 3: what to do, in all three languages.');
    expect(alert).toContain('Number 2: digits and spaces only');

    for (const lang of ['ar', 'fr', 'en']) {
      type(
        root.querySelector(`#s-title-2-${lang}`) as HTMLInputElement,
        lang === 'ar' ? 'الإخلاء' : 'Evacuate',
      );
      type(
        root.querySelector(`#s-body-2-${lang}`) as HTMLTextAreaElement,
        lang === 'ar' ? 'نص' : 'Gather at the gate.',
      );
      type(
        root.querySelector(`#c-name-1-${lang}`) as HTMLInputElement,
        lang === 'ar' ? 'الحارس' : 'Guard',
      );
    }
    type(
      root.querySelector('#c-phone-1') as HTMLInputElement,
      '+216 00 000 009',
    );
    // Move the new section to the top.
    byText(root, 'Move section 3 up').click();
    byText(root, 'Move section 2 up').click();
    await until(harness);
    byText(root, 'Save the plan').click();
    await until(harness, () => has(root, 'Plan saved.'));

    await TestBed.inject(Router).navigateByUrl('/emergency');
    await until(harness, () => root.querySelectorAll('.call').length === 2);
    expect(root.querySelector('.sections h2')?.textContent).toBe('Evacuate');
  });
});
