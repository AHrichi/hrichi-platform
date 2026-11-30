import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function select(root: HTMLElement, id: string, value: string) {
  const s = root.querySelector(`#${id}`) as HTMLSelectElement;
  s.value = value;
  s.dispatchEvent(new Event('change'));
}

const byText = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLElement;

function cardOf(root: HTMLElement, name: string): HTMLElement {
  const card = [...root.querySelectorAll('.cards article')].find(
    (a) => a.querySelector('h2')?.textContent?.trim() === name,
  );
  if (!card) throw new Error(`No card for ${name}`);
  return card as HTMLElement;
}

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open() {
  db = new ParkDatabase(`qualifications-test-${++n}`);
  remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create('/qualifications');
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => !!root.querySelector('.cards article'));
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('qualifications', () => {
  it('lists each person’s certificates, what needs doing first', async () => {
    const { root } = await open();
    expect(root.querySelector('.summary')?.textContent).toContain(
      'Expired or expiring within 30 days: 2',
    );
    const hamza = cardOf(root, 'Hamza T.');
    expect(hamza.querySelector('.held li')?.textContent).toContain(
      'Rescue at height',
    );
    expect(hamza.querySelector('.held li')?.textContent).toContain(
      'Expires soon',
    );
    const mehdi = cardOf(root, 'Mehdi A.').textContent ?? '';
    expect(mehdi).toContain('Expired');
    expect(mehdi).toContain('Doesn’t expire');
    expect(cardOf(root, 'Rim D.').textContent).toContain('Expired');
  });

  it('records a certificate, checking its dates first', async () => {
    const { harness, root } = await open();
    byText(cardOf(root, 'Rim D.'), 'Record a certificate').click();
    await until(harness, () => !!root.querySelector('form'));
    expect((root.querySelector('#q-person') as HTMLSelectElement).value).toBe(
      'demo-staff-6',
    );
    type(root.querySelector('#q-from') as HTMLInputElement, '2999-01-01');
    await until(harness);
    byText(root, 'Save the certificate').click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'It can’t start in the future.',
    );

    type(root.querySelector('#q-from') as HTMLInputElement, '2026-01-01');
    type(root.querySelector('#q-until') as HTMLInputElement, '2025-01-01');
    await until(harness);
    byText(root, 'Save the certificate').click();
    await until(harness);
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'The last day can’t be before the first.',
    );

    type(root.querySelector('#q-until') as HTMLInputElement, '');
    select(root, 'q-kind', 'rescue');
    type(root.querySelector('#q-ref') as HTMLInputElement, 'R-77');
    await until(harness);
    byText(root, 'Save the certificate').click();
    await until(
      harness,
      () => root.textContent?.includes('Certificate saved for Rim D.') ?? false,
    );
    const rim = cardOf(root, 'Rim D.').textContent ?? '';
    expect(rim).toContain('Rescue at height');
    expect(rim).toContain('No. R-77');
  });

  it('withdraws a certificate only after asking, for good', async () => {
    const { harness, root } = await open();
    const hamza = () => cardOf(root, 'Hamza T.');
    byText(hamza(), 'Withdraw: Rescue at height').click();
    await until(harness);
    expect(hamza().textContent).toContain('Withdraw it for good?');
    byText(hamza(), 'Keep it').click();
    await until(harness);
    expect(hamza().textContent).not.toContain('Withdraw it for good?');

    byText(hamza(), 'Withdraw: Rescue at height').click();
    await until(harness);
    byText(hamza(), 'Yes, withdraw').click();
    await until(
      harness,
      () => root.textContent?.includes('Certificate withdrawn.') ?? false,
    );
    expect(hamza().textContent).toContain('Withdrawn');
    expect(byText(hamza(), 'Withdraw: Rescue at height')).toBeUndefined();
  });
});
