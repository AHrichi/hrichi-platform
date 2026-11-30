import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote } from '@ah/products/gabes/data-access';
import { languageStorageKey, PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

/** Waits for async work and renders: zoneless, so stability is explicit. */
async function settle(harness: RouterTestingHarness, rounds = 6) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

function card(root: HTMLElement, name: string): HTMLElement {
  const heading = [...root.querySelectorAll('h2')].find(
    (h) => h.textContent?.trim() === name,
  );
  const article = heading?.closest('article');
  if (!article) throw new Error(`No card for ${name}`);
  return article as HTMLElement;
}

async function open(lang: 'en' | 'ar' = 'en') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useFactory: () => new DemoParkRemote() },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage(lang);
  const harness = await RouterTestingHarness.create('/');
  await settle(harness);
  return harness;
}

afterEach(() => localStorage.clear());

describe('status board', () => {
  it('shows every activity with its state in words', async () => {
    const harness = await open();
    const root = harness.fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('article')).toHaveLength(5);
    expect(card(root, 'Zipline').textContent).toContain('Open');
    expect(card(root, 'Archery').textContent).toContain('Paused');
    expect(card(root, 'Climbing wall').textContent).toContain(
      'Missing on duty: Instructor.',
    );
    expect(root.textContent).toContain('Demo park');
  });

  it('closes an activity when a fault is reported, and says so', async () => {
    const harness = await open();
    const root = harness.fixture.nativeElement as HTMLElement;
    const zipline = card(root, 'Zipline');
    (zipline.querySelector('button.fault') as HTMLButtonElement).click();
    await settle(harness);

    const after = card(root, 'Zipline');
    expect(after.textContent).toContain('Closed');
    expect(after.textContent).toContain('A check failed.');
    expect(root.querySelector('[role=status]')?.textContent).toContain(
      'Fault reported: Zipline',
    );
  });

  it('reads right to left in Arabic', async () => {
    const harness = await open('ar');
    const root = harness.fixture.nativeElement as HTMLElement;
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(card(root, 'زيبلاين').textContent).toContain('مفتوح');
  });
});

describe('GabesI18n.restore', () => {
  it('starts staff in Arabic when they never picked a language', () => {
    TestBed.configureTestingModule({});
    TestBed.inject(GabesI18n).restore();
    expect(TestBed.inject(GabesI18n).lang()).toBe('ar');
  });

  it('keeps a language someone picked', () => {
    localStorage.setItem(languageStorageKey, 'fr');
    TestBed.configureTestingModule({});
    TestBed.inject(GabesI18n).restore();
    expect(TestBed.inject(GabesI18n).lang()).toBe('fr');
  });
});
