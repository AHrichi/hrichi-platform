import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { NO_FORECAST } from '@ah/products/gabes/domain';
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
  db = new ParkDatabase(`forecast-test-${++n}`);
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
  const harness = await RouterTestingHarness.create('/forecast');
  const root = harness.fixture.nativeElement as HTMLElement;
  return { harness, root };
}

const day = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll('.days > li')].find(
    (li) => li.querySelector('h2')?.textContent?.trim() === name,
  ) as HTMLElement | undefined;

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('the weather forecast', () => {
  it('shows the week, with tomorrow’s wind over the zipline’s limit', async () => {
    const { harness, root } = await open();
    await until(
      harness,
      () => !!day(root, 'Tomorrow')?.querySelector('ah-badge'),
    );
    expect(root.querySelectorAll('.days > li')).toHaveLength(7);
    const tomorrow = day(root, 'Tomorrow') as HTMLElement;
    expect(tomorrow.dataset['outlook']).toBe('over');
    const zipline = [...tomorrow.querySelectorAll('.outlooks > li')].find(
      (li) => li.textContent?.includes('Zipline'),
    );
    expect(zipline?.textContent).toContain('Over the limit');
    expect(zipline?.textContent).toContain('(limit 30 km/h)');
    expect(zipline?.textContent).toMatch(
      /Mean wind over its limit \d\d:00–\d\d:00, so gusts are too/,
    );
    // Like Gabès's: no gusts, said once; no empty gust or rain column.
    expect(root.textContent).toContain('MET Norway forecasts no gusts here');
    expect(tomorrow.querySelectorAll('thead th')).toHaveLength(5);
    expect(tomorrow.querySelectorAll('tbody tr')).toHaveLength(24);
    expect(root.textContent).toContain('never on this forecast');
    const credit = root.querySelector('.credit a') as HTMLAnchorElement;
    expect(credit.textContent?.trim()).toBe('MET Norway');
  });

  it('keeps the last forecast on the phone for when there is no signal', async () => {
    const first = await open();
    await until(first.harness, () => !!day(first.root, 'Today'));
    TestBed.resetTestingModule();
    await db.delete();

    const { harness, root } = await open((r) => r.setOnline(false));
    await until(harness, () =>
      (root.textContent ?? '').includes('copy kept on this phone'),
    );
    expect(day(root, 'Tomorrow')).toBeDefined();
  });

  it('says when the forecast isn’t set up yet', async () => {
    const { harness, root } = await open((r) =>
      vi.spyOn(r, 'forecast').mockResolvedValue(NO_FORECAST),
    );
    await until(harness, () =>
      (root.textContent ?? '').includes('isn’t set up yet'),
    );
    expect(root.querySelector('.days')).toBeNull();
  });
});
