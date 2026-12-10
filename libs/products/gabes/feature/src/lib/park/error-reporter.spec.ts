import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { ErrorReporter, GabesErrorHandler } from './error-reporter';
import { PARK_DATABASE, PARK_REMOTE } from './park-remote.token';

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
  db = new ParkDatabase(`errors-test-${++n}`);
  remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
      { provide: ErrorHandler, useClass: GabesErrorHandler },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  return { harness, root: harness.fixture.nativeElement as HTMLElement };
}

const reported = () =>
  remote.errorReports(new Date(Date.now() - 60_000).toISOString());

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('error reports', () => {
  it('sends a cleaned report once, with the screen’s shape', async () => {
    const { harness } = await open(
      '/incidents/d560b8c1-36fe-48fc-b8f8-f68d6618b749',
    );
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handler = TestBed.inject(ErrorHandler);
    const error = new TypeError(
      'No staff for ines@example.com, +216 75 000 000',
    );
    handler.handleError(error);
    handler.handleError(error);
    await until(harness);
    const sent = await reported();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      name: 'TypeError',
      message: 'No staff for [email], [number]',
      route: '/incidents/:id',
      // An unstamped build (a test, a dev server) says so.
      build: 'dev',
    });
    expect(sent[0]?.fingerprint).toMatch(/^[0-9a-f]{8}$/);
  });

  it('keeps a report with no signal and sends it when the signal comes back', async () => {
    const { harness } = await open('/');
    const reporter = TestBed.inject(ErrorReporter);
    remote.setOnline(false);
    reporter.report(new Error('Lost at the palm'));
    await until(harness);
    remote.setOnline(true);
    expect(await reported()).toEqual([]);
    window.dispatchEvent(new Event('online'));
    await until(harness);
    expect((await reported()).map((r) => r.message)).toEqual([
      'Lost at the palm',
    ]);
  });

  it('shows on the health page, grouped', async () => {
    const { harness, root } = await open('/admin/health');
    const reporter = TestBed.inject(ErrorReporter);
    reporter.report(new RangeError('Bad gust 300'));
    await until(harness);
    (
      [...root.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Check again',
      ) as HTMLButtonElement
    ).click();
    await until(
      harness,
      () => root.textContent?.includes('RangeError: Bad gust 300') ?? false,
    );
    expect(root.textContent).toContain('Seen: 1 · last');
    expect(root.querySelector('.summary')?.textContent).toContain(
      'Something needs a look.',
    );
    expect(root.textContent).toContain('Build: ⁨dev⁩');
    expect(root.textContent).toContain('This phone runs build');
  });
});
