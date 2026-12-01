import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { parkDay, ridesOn } from '@ah/products/gabes/domain';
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

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(url: string) {
  db = new ParkDatabase(`rides-test-${++n}`);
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
  return { harness, root: harness.fixture.nativeElement as HTMLElement };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('ride counts on the board', () => {
  it('counts on an open activity, kept on the phone with no signal', async () => {
    const { harness, root } = await open('/');
    await until(harness, () => !!root.querySelector('.rides'));
    // Only an open activity takes taps.
    const card = [...root.querySelectorAll('li.activity')].find(
      (li) => (li as HTMLElement).dataset['state'] === 'open',
    ) as HTMLElement | undefined;
    for (const li of root.querySelectorAll('li.activity')) {
      if ((li as HTMLElement).dataset['state'] !== 'open') {
        expect(li.querySelector('button.ride')).toBeNull();
      }
    }
    // The demo opens some activities (its crew, checks and wind allow it).
    if (!card) throw new Error('No open activity on the demo board');
    const counter = () => card.querySelector('.rides p')?.textContent ?? '';
    const before = Number(/\d+/.exec(counter())?.[0]);
    remote.setOnline(false);
    (card.querySelector('button.ride') as HTMLButtonElement).click();
    await until(
      harness,
      () =>
        counter().includes(String(before + 1)) &&
        (root.querySelector('.announce')?.textContent ?? '').includes(
          `${before + 1} rides today`,
        ),
    );
    expect(counter()).toBe(`Rides today: ${before + 1}`);
    expect(root.querySelector('.announce')?.textContent).toContain(
      `${before + 1} rides today`,
    );
    (card.querySelector('button.undo-ride') as HTMLButtonElement).click();
    await until(harness, () => counter().includes(String(before)));
    remote.setOnline(true);
    window.dispatchEvent(new Event('online'));
    const sync = TestBed.inject(CheckSync);
    // Wait for the taps to leave the phone, not for a number of rounds.
    await until(
      harness,
      () => sync.waitingRides().every((r) => r.status !== 'pending'),
      200,
    );
    const day = await remote.today();
    const id = card.querySelector('h2')?.id.replace('activity-', '') ?? '';
    expect(ridesOn(id, parkDay(new Date()), day.rides)).toBe(before);
  });

  it('shows the zipline’s taps so far, and none on the cinema', async () => {
    const { harness, root } = await open('/');
    await until(harness, () => !!root.querySelector('.rides'));
    const zip = root.querySelector('#activity-demo-zipline')?.closest('li');
    expect(zip?.querySelector('.rides p')?.textContent).toMatch(
      /Rides today: \d+/,
    );
    const cinema = root.querySelector('#activity-demo-cinema')?.closest('li');
    expect(cinema?.querySelector('.rides')).toBeNull();
  });
});

describe('the rides screen', () => {
  it('lays out two weeks by day and a month’s share per activity', async () => {
    const { harness, root } = await open('/rides');
    await until(harness, () => !!root.querySelector('tbody tr'));
    expect(root.querySelectorAll('tbody tr')).toHaveLength(14);
    const heads = [...root.querySelectorAll('thead th')].map((th) =>
      th.textContent?.trim(),
    );
    expect(heads).toEqual([
      'Day',
      'Zipline',
      'Climbing wall',
      'Archery',
      'Mini golf',
      'Total',
    ]);
    expect(root.querySelectorAll('.shares li')).toHaveLength(4);
    expect(root.querySelector('.shares li')?.textContent).toMatch(/\(\d+%\)/);
  });
});

describe('gear wear by rides', () => {
  it('says how many rides a trolley has had since its check', async () => {
    const { harness, root } = await open('/equipment');
    await until(harness, () => (root.textContent ?? '').includes('T-01'));
    const all = [...root.querySelectorAll('button, [role="radio"]')].find(
      (b) => b.textContent?.trim() === 'All',
    ) as HTMLElement | undefined;
    all?.click();
    await until(harness, () =>
      (root.textContent ?? '').includes('since its last check'),
    );
    expect(root.textContent).toMatch(
      /\d+ rides since its last check \(check every 500\)/,
    );
  });
});
