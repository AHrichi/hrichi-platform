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

const entries = (root: HTMLElement) =>
  [...root.querySelectorAll('.log > li')].map((li) =>
    (li.textContent ?? '')
      // The bidi isolates around each value.
      .replace(/[\u2068\u2069]/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );

let n = 0;
let db: ParkDatabase;

async function open() {
  db = new ParkDatabase(`audit-test-${++n}`);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create('/admin/audit');
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => entries(root).length > 0);
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('the audit log', () => {
  it('says who changed what, in words, newest first', async () => {
    const { harness, root } = await open();
    // The demo's older lines, after the visitors' and sign-ins (ADR-0055).
    const of = (text: string) =>
      entries(root).find((e) => e.includes(text)) ?? '';
    await until(harness, () => of('Certificate').includes('Mehdi A.'));
    const limit = of('Activity · Zipline');
    const cert = of('Added: Certificate');
    const staff = of('Rim D.');
    const all = entries(root);
    expect(all.indexOf(limit)).toBeLessThan(all.indexOf(cert));
    expect(all.indexOf(cert)).toBeLessThan(all.indexOf(staff));
    expect(limit).toContain('Changed: Activity · Zipline');
    expect(limit).toContain('Yassine B.,');
    expect(limit).toContain('Wind limit (km/h): 35 → 30');
    expect(cert).toContain('Added: Certificate · Mehdi A.');
    expect(cert).toContain('Kind: Climbing instructor');
    expect(cert).toContain('Person: Mehdi A.');
    expect(staff).toContain('The system (no one signed in)');
    expect(staff).toContain('Active: Yes');
    expect(root.textContent).toContain('That’s everything.');
  });

  it('shows one kind of change', async () => {
    const { harness, root } = await open();
    const select = root.querySelector('#audit-table') as HTMLSelectElement;
    select.value = 'qualification';
    select.dispatchEvent(new Event('change'));
    await until(harness, () => entries(root).length === 1);
    expect(entries(root)[0]).toContain('Added: Certificate');
  });
});
