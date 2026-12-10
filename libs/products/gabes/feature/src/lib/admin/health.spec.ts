import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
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

const has = (root: HTMLElement, text: string) =>
  root.textContent?.includes(text) ?? false;

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open() {
  db = new ParkDatabase(`health-test-${++n}`);
  remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create('/admin/health');
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => has(root, 'Last backup'));
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('system health', () => {
  it('shows the backup and the space used against the free plans', async () => {
    const { root } = await open();
    expect(root.querySelector('.summary')?.textContent).toContain('All good.');
    expect(root.textContent).toContain('38 MB of 500 MB (8%)');
    expect(root.textContent).toContain('212 MB of 1 GB (21%)');
    // Eleven kept copies of a 2.4 MB backup.
    expect(root.textContent).toContain('26 MB of 10 GB (0%)');
    expect(root.textContent).toContain(
      'Nothing waiting: everything is on the server.',
    );
  });

  it('says what waits on this phone, and what the server refused', async () => {
    const { harness, root } = await open();
    remote.setOnline(false);
    const sync = TestBed.inject(CheckSync);
    await sync.saveWind({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      gustKmh: 10,
      by: 'demo-staff-1',
    });
    // A count the server will refuse: next week's show has no licence.
    remote.setOnline(true);
    await sync.saveDoorCount({
      id: crypto.randomUUID(),
      screeningId: 'demo-screening-2',
      delta: 1,
      at: new Date().toISOString(),
      by: 'demo-staff-1',
    });
    await sync.flush();
    await until(harness, () => has(root, 'Refused by the server: 1'));
    expect(root.textContent).toContain('Door count');
    expect(root.textContent).toContain('door-closed: no-licence');
    expect(root.querySelector('.summary')?.textContent).toContain(
      'Something needs a look.',
    );
  });
});
