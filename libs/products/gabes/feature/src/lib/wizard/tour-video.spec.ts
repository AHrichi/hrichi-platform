import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TourService } from '@ah/platform/tour';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../park/park-remote.token';
import { CHAPTERS } from './gabes-wizard';
import { TourVideoPlayer } from './tour-video-player';
import { TOUR_VIDEOS } from './tour-videos';
import { WizardService } from './wizard.service';

let n = 0;
let db: ParkDatabase;

async function setUp() {
  db = new ParkDatabase(`tour-video-test-${++n}`);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  // Signs the demo in, so the wizard knows the role.
  const harness = await RouterTestingHarness.create('/tour');
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await harness.fixture.whenStable();
  }
  return harness;
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('help for the page on screen', () => {
  it('starts the chapter that covers the page, at its step', async () => {
    await setUp();
    const wizard = TestBed.inject(WizardService);
    const tour = TestBed.inject(TourService);
    expect(wizard.startHere('/inspections')).toBe(true);
    expect(tour.active()?.definition.steps.map((s) => s.id)).toEqual([
      'emergency',
      'equipment',
      'inspections',
      'qualifications',
    ]);
    expect(tour.step()?.id).toBe('inspections');
    tour.close('skipped');
    // The longest matching screen: the plan, not the build's home.
    expect(wizard.startHere('/build/plan?layer=palms')).toBe(true);
    expect(tour.step()?.id).toBe('build-plan');
    tour.close('skipped');
    expect(wizard.startHere('/incidents/abc')).toBe(true);
    expect(tour.step()?.id).toBe('incidents');
    tour.close('skipped');
    expect(wizard.startHere('/nowhere-at-all')).toBe(false);
  });
});

describe('the demo videos', () => {
  it('name only real chapters and steps, each clip inside its video', () => {
    const steps = new Map(
      CHAPTERS.map((c) => [c.id as string, c.steps.map((s) => s.id)]),
    );
    for (const byChapter of Object.values(TOUR_VIDEOS)) {
      for (const [chapter, video] of Object.entries(byChapter ?? {})) {
        expect(steps.has(chapter)).toBe(true);
        expect(video.src).toMatch(/^\/videos\/tour\/(ar|fr|en)\/[a-z]+\.webm$/);
        for (const [step, [start, end]] of Object.entries(video.steps)) {
          expect(steps.get(chapter)).toContain(step);
          expect(start).toBeLessThan(end);
          expect(end).toBeLessThanOrEqual(video.duration);
        }
      }
    }
  });

  it('float beside the wizard on a recorded step, until closed for that tour', async () => {
    await setUp();
    const wizard = TestBed.inject(WizardService);
    const tour = TestBed.inject(TourService);
    const fixture = TestBed.createComponent(TourVideoPlayer);
    const root = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      for (let i = 0; i < 5; i++) {
        TestBed.tick();
        await new Promise((r) => setTimeout(r, 0));
        fixture.detectChanges();
      }
    };
    await settle();
    expect(root.querySelector('video')).toBeNull();
    wizard.start(['safety']);
    await settle();
    const video = root.querySelector('video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe(TOUR_VIDEOS.en?.['safety']?.src);
    expect(
      root.querySelector('[role="region"]')?.getAttribute('aria-label'),
    ).toBe('Demo video of this step');
    (
      root.querySelector(
        'button[aria-label="Close the video"]',
      ) as HTMLButtonElement
    ).click();
    await settle();
    expect(root.querySelector('video')).toBeNull();
    tour.close('skipped');
    await settle();
    wizard.start(['safety']);
    await settle();
    expect(root.querySelector('video')).not.toBeNull();
    tour.close('skipped');
  });
});
