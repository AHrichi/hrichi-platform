import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TourService } from '@ah/platform/tour';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { GABES_FOCUS } from '../park/focus';
import { PARK_DATABASE, PARK_REMOTE } from '../park/park-remote.token';
import { WizardService } from './wizard.service';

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

async function open(focus: 'park' | 'build' = 'park') {
  db = new ParkDatabase(`tour-test-${++n}`);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      { provide: PARK_DATABASE, useValue: db },
      { provide: GABES_FOCUS, useValue: focus },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create('/tour');
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => root.querySelectorAll('.parts li').length > 0);
  return { harness, root };
}

const button = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLButtonElement;

const names = (root: HTMLElement) =>
  [...root.querySelectorAll('.parts .name')].map((e) => e.textContent?.trim());

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('the tour page', () => {
  it('offers the whole tour, or the parts for this person’s role', async () => {
    const { root } = await open();
    expect(names(root)).toEqual([
      'The basics',
      'The day at the park',
      'Information',
      'Safety records',
      'Incidents',
      'Setting up the park',
      'Running the app',
      'Today',
      'Site',
      'Guides',
      'Tools',
      'Team and access',
      'The public website',
      'Signs',
    ]);
    expect(root.querySelector('.whole .meta')?.textContent).toMatch(
      /82 steps, about 28 min/,
    );
  });

  it('runs only the chosen parts, and marks each one seen once walked', async () => {
    const { harness, root } = await open();
    const tour = TestBed.inject(TourService);
    button(root, 'Choose none').click();
    await until(harness);
    const box = (name: string) =>
      [...root.querySelectorAll('.parts li')]
        .find((li) => li.querySelector('.name')?.textContent?.trim() === name)
        ?.querySelector('input') as HTMLInputElement;
    box('Incidents').click();
    box('Safety records').click();
    await until(harness);
    expect(root.querySelector('.actions .meta')?.textContent).toMatch(
      /6 steps/,
    );
    button(root, 'Start the parts I chose').click();
    await until(harness);
    const steps = tour.active()?.definition.steps.map((s) => s.id);
    expect(steps).toEqual([
      'emergency',
      'equipment',
      'inspections',
      'qualifications',
      'incidents',
      'report',
    ]);
    // Walk the safety part (as someone would, a step at a time), then skip.
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      tour.next();
    }
    TestBed.tick();
    tour.close('skipped');
    TestBed.tick();
    await harness.navigateByUrl('/tour');
    await until(harness, () => !!root.querySelector('ah-badge'));
    const seen = [...root.querySelectorAll('.parts li')]
      .filter((li) => li.querySelector('ah-badge'))
      .map((li) => li.querySelector('.name')?.textContent?.trim());
    expect(seen).toEqual(['Safety records']);
  });

  it('asks for a part before starting, and forgets what was seen on request', async () => {
    const { harness, root } = await open();
    const wizard = TestBed.inject(WizardService);
    button(root, 'Choose none').click();
    await until(harness);
    button(root, 'Start the parts I chose').click();
    await until(harness);
    expect(root.querySelector('.problem')?.textContent).toContain(
      'Choose at least one part.',
    );
    expect(TestBed.inject(TourService).active()).toBeNull();
    wizard.start(['incidents']);
    const tour = TestBed.inject(TourService);
    tour.next();
    tour.next(); // the last step: finished
    TestBed.tick();
    await until(harness);
    expect(wizard.done().has('incidents')).toBe(true);
    button(root, 'Forget what I’ve seen').click();
    await until(harness);
    expect(wizard.done().size).toBe(0);
    expect(root.textContent).toContain('Every part is new again');
  });

  it('in this version, keeps to the basics and the areas', async () => {
    const { root } = await open('build');
    expect(names(root)).toEqual([
      'The basics',
      'Today',
      'Site',
      'Guides',
      'Tools',
      'Team and access',
      'The public website',
      'Signs',
    ]);
  });
});

describe('the invitation', () => {
  it('is shown until it is answered, then never again', async () => {
    const { harness, root } = await open();
    await harness.navigateByUrl('/');
    await until(harness, () => !!root.ownerDocument.querySelector('.invite'));
    // The shell isn't in this harness; the service decides it.
    const wizard = TestBed.inject(WizardService);
    expect(wizard.isNew()).toBe(true);
    wizard.dismiss();
    expect(wizard.isNew()).toBe(false);
  });
});
