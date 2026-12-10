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

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function choose(select: HTMLSelectElement, value: string) {
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

const byText = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll('button, a')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLElement;

function card(root: HTMLElement, name: string): HTMLElement | null {
  const heading = [...root.querySelectorAll('h2')].find(
    (h) => h.textContent?.trim() === name,
  );
  return (heading?.closest('article') as HTMLElement) ?? null;
}

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open() {
  db = new ParkDatabase(`activity-test-${++n}`);
  remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create('/admin/activities');
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => root.querySelectorAll('.list li').length === 5);
  return { harness, root };
}

async function board(harness: RouterTestingHarness, root: HTMLElement) {
  await TestBed.inject(Router).navigateByUrl('/');
  await until(harness, () => root.querySelectorAll('article').length > 0);
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('the activity editor', () => {
  it('adds an activity that stays closed until its wind limit is set', async () => {
    const { harness, root } = await open();
    byText(root, 'Add an activity').click();
    await until(harness, () => !!root.querySelector('#activity-kind'));

    choose(
      root.querySelector('#activity-kind') as HTMLSelectElement,
      'archery',
    );
    type(
      root.querySelector('#activity-name-ar') as HTMLInputElement,
      'رماية ثانية',
    );
    type(
      root.querySelector('#activity-name-fr') as HTMLInputElement,
      'Second pas de tir',
    );
    type(
      root.querySelector('#activity-name-en') as HTMLInputElement,
      'Second range',
    );
    byText(root, 'Add a post').click();
    await until(harness);
    choose(
      root.querySelector('#activity-post-0') as HTMLSelectElement,
      'instructor',
    );
    const wind = root.querySelector('.check input') as HTMLInputElement;
    wind.click();
    await until(harness);
    byText(root, 'Save').click();
    await until(
      harness,
      () => root.textContent?.includes('Activity saved.') ?? false,
    );

    const added = [...root.querySelectorAll('.list li')].find((li) =>
      li.textContent?.includes('Second range'),
    );
    expect(added?.textContent).toContain('Archery · Instructor');
    expect(added?.textContent).toContain('No wind limit set: stays closed');

    await board(harness, root);
    const range = card(root, 'Second range');
    expect(range?.textContent).toContain('Closed');
    expect(range?.textContent).toContain('No wind limit is set.');
  });

  it('says what is missing, and refuses an impossible wind limit', async () => {
    const { harness, root } = await open();
    byText(root, 'Add an activity').click();
    await until(harness, () => !!root.querySelector('#activity-kind'));
    byText(root, 'Save').click();
    await until(harness, () => !!root.querySelector('ul[role=alert]'));
    const alert = root.querySelector('ul[role=alert]')?.textContent ?? '';
    expect(alert).toContain('Write the name in all three languages.');
    expect(alert).toContain('Add at least one post');

    (root.querySelector('.check input') as HTMLInputElement).click();
    await until(harness);
    type(root.querySelector('#activity-wind-limit') as HTMLInputElement, '300');
    await until(harness);
    byText(root, 'Save').click();
    await until(harness);
    expect(root.querySelector('ul[role=alert]')?.textContent).toContain(
      'Enter a gust from 1 to 200 km/h, or leave it empty.',
    );
    expect((await remote.activitySettings()).length).toBe(5);
  });

  it('changes a wind limit, and the board follows', async () => {
    const { harness, root } = await open();
    byText(root, 'Edit Zipline').click();
    await until(harness, () => !!root.querySelector('#activity-wind-limit'));
    expect(
      (root.querySelector('#activity-wind-limit') as HTMLInputElement).value,
    ).toBe('30');
    type(root.querySelector('#activity-wind-limit') as HTMLInputElement, '20');
    await until(harness);
    byText(root, 'Save').click();
    await until(
      harness,
      () => root.textContent?.includes('Activity saved.') ?? false,
    );

    await board(harness, root);
    // The sample's last gust is 27 km/h.
    expect(card(root, 'Zipline')?.textContent).toContain(
      'Gusts of 27 km/h, over its limit of 20 km/h.',
    );
  });

  it('archives an activity off the board, and restores it', async () => {
    const { harness, root } = await open();
    byText(root, 'Archive Mini golf').click();
    await until(harness, () => !!byText(root, 'Restore Mini golf'));
    await board(harness, root);
    expect(card(root, 'Mini golf')).toBeNull();

    await TestBed.inject(Router).navigateByUrl('/admin/activities');
    await until(harness, () => !!byText(root, 'Restore Mini golf'));
    byText(root, 'Restore Mini golf').click();
    await until(harness, () => !!byText(root, 'Archive Mini golf'));
    await board(harness, root);
    expect(card(root, 'Mini golf')).not.toBeNull();
  });
});
