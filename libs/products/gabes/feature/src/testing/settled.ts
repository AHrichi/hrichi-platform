import type { RouterTestingHarness } from '@angular/router/testing';

/**
 * For the specs: the page has loaded and is drawn, however slow the machine.
 * Or it asks "Save before leaving?": that holds the navigation, and with it
 * Angular's own "stable", until someone answers.
 */
export async function settled(harness: RouterTestingHarness): Promise<void> {
  const page = harness.fixture.nativeElement as HTMLElement;
  let waiting = true;
  const asking = async () => {
    while (waiting && !page.querySelector('ga-unsaved dialog[open]')) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  };
  await Promise.race([harness.fixture.whenStable(), asking()]);
  waiting = false;
}
