import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoParkRemote,
  ParkDatabase,
  RemoteError,
} from '@ah/products/gabes/data-access';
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

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(prepare: (r: DemoParkRemote) => void = () => undefined) {
  db = new ParkDatabase(`dashboard-test-${++n}`);
  remote = new DemoParkRemote();
  prepare(remote);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create('/admin/dashboard');
  return { harness, root: harness.fixture.nativeElement as HTMLElement };
}

const card = (root: HTMLElement, title: string) =>
  [...root.querySelectorAll('.card')].find(
    (c) => c.querySelector('h2')?.textContent?.trim() === title,
  ) as HTMLElement | undefined;

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

/** "2,345 rides" as 2345. */
const count = (root: HTMLElement) =>
  Number(
    (card(root, 'Rides')?.querySelector('.big')?.textContent ?? '').replace(
      /\D/g,
      '',
    ),
  );

describe('the owner’s dashboard', () => {
  it('shows rides, safety and what needs a look, from the park’s records', async () => {
    const { harness, root } = await open();
    await until(harness, () => !!card(root, 'Safety')?.querySelector('.lines'));
    const rides = card(root, 'Rides') as HTMLElement;
    expect(rides.querySelector('.big')?.textContent).toMatch(/\d+ rides/);
    expect(rides.querySelectorAll('.bars li').length).toBeGreaterThan(0);
    expect(rides.textContent).toMatch(
      /on the period before|Nothing to compare/,
    );
    const safety = card(root, 'Safety') as HTMLElement;
    expect(safety.textContent).toMatch(/Inspections: \d+ overdue/);
    expect(safety.textContent).toMatch(/Last rescue drill: .+ \(35 days ago\)/);
    // The demo has a failed trolley and a lanyard past its date.
    expect(root.querySelector('.attention')?.textContent).toMatch(
      /Gear due for a check or out of use: \d+/,
    );
    expect(card(root, 'Takings and visitors')?.textContent).toContain(
      'Not recorded yet',
    );
  });

  it('compares 30 days too', async () => {
    const { harness, root } = await open();
    await until(harness, () => !!card(root, 'Rides')?.querySelector('.big'));
    const week = count(root);
    (
      [...root.querySelectorAll('.period button')].find(
        (b) => b.textContent?.trim() === 'Last 30 days',
      ) as HTMLButtonElement
    ).click();
    await until(harness);
    const month = count(root);
    expect(month).toBeGreaterThan(week);
    expect(
      root.querySelector('.period [aria-pressed="true"]')?.textContent?.trim(),
    ).toBe('Last 30 days');
  });

  it('says which card couldn’t load, and keeps the others', async () => {
    const { harness, root } = await open((r) => {
      vi.spyOn(r, 'incidents').mockRejectedValue(
        new RemoteError('offline', 'No signal'),
      );
    });
    await until(harness, () => !!card(root, 'Rides')?.querySelector('.big'));
    expect(card(root, 'Incidents')?.textContent).toContain(
      'Couldn’t be loaded.',
    );
    expect(root.querySelector('.problem')?.textContent).toContain(
      'needs a connection',
    );
    expect(card(root, 'Rides')?.querySelector('.big')).not.toBeNull();
  });
});
