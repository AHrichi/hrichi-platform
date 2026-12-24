import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SYNC_TRANSPORT } from '@ah/platform/sync';
import { PLAN_START } from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { STUDYTRACK_ROUTES } from '../studytrack.routes';

/** Waits for async work and renders: zoneless, so stability is explicit. */
export async function settle(
  harness: RouterTestingHarness,
  rounds = 4,
): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

/** An element's words, with its line breaks and indents as single spaces. */
export const text = (el: Element | null | undefined): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The words of each child, without the empty ones. */
export const parts = (el: Element | null | undefined): string[] =>
  Array.from(el?.children ?? [])
    .map(text)
    .filter(Boolean);

/** The app at an address, with sync off, on the plan's second day. */
export async function openScreen(
  url: string,
  today = PLAN_START + 1,
): Promise<{
  readonly harness: RouterTestingHarness;
  readonly root: HTMLElement;
  readonly store: StudyStore;
  /** The first button or link with these words. */
  readonly press: (name: RegExp, within?: Element | null) => Promise<void>;
}> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(STUDYTRACK_ROUTES, withComponentInputBinding()),
      {
        provide: SYNC_TRANSPORT,
        useValue: { call: async () => ({ ok: false, code: 'NOT_CONFIGURED' }) },
      },
    ],
  });
  const store = TestBed.inject(StudyStore);
  store.today.set(today);
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  const root = harness.fixture.nativeElement as HTMLElement;
  return {
    harness,
    root,
    store,
    press: async (name, within = root) => {
      const found = Array.from(
        within?.querySelectorAll<HTMLElement>('button, a') ?? [],
      ).find((el) => name.test(text(el)));
      if (!found) throw new Error(`no button or link ${name}`);
      found.click();
      await settle(harness);
    },
  };
}
