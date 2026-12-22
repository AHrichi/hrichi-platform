import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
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

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

const byText = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLButtonElement;

function cardOf(root: HTMLElement, title: string): HTMLElement {
  const card = [...root.querySelectorAll('.cards article')].find(
    (a) => a.querySelector('h2')?.textContent?.trim() === title,
  );
  if (!card) throw new Error(`No card for ${title}`);
  return card as HTMLElement;
}

const TONIGHT = 'Demo film: The Oasis';
const NEXT = 'Demo film: Desert Stars';

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open() {
  db = new ParkDatabase(`screenings-test-${++n}`);
  remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create('/screenings');
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => !!root.querySelector('.cards article'));
  return { harness, root };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('movie nights', () => {
  it('shows tonight’s count and licence, and next week’s missing licence', async () => {
    const { root } = await open();
    const tonight = cardOf(root, TONIGHT);
    expect(tonight.textContent).toContain('12 of 60 in');
    expect(tonight.textContent).toContain('Licence: DEMO-LICENCE-001');
    expect(tonight.textContent).toContain('Today');
    // Tonight's tickets are scanned on the gate page (ADR-0045).
    expect(tonight.querySelector('a.to-gate')?.getAttribute('href')).toBe(
      '/gate/demo-screening-1',
    );
    const next = cardOf(root, NEXT);
    expect(next.textContent).toContain(
      'No screening licence noted: the doors stay shut.',
    );
    expect(byText(next, '+1 in')).toBeUndefined();
  });

  it('counts people in and out at the door', async () => {
    const { harness, root } = await open();
    byText(cardOf(root, TONIGHT), '+1 in').click();
    await until(
      harness,
      () => cardOf(root, TONIGHT).textContent?.includes('13 of 60 in') ?? false,
    );
    // Read out once the count is saved on the phone.
    await until(
      harness,
      () =>
        root
          .querySelector('[aria-live=polite]')
          ?.textContent?.includes('13 in') ?? false,
    );
    expect(root.querySelector('[aria-live=polite]')?.textContent).toContain(
      '13 in',
    );
    byText(cardOf(root, TONIGHT), '−1 out').click();
    await until(
      harness,
      () => cardOf(root, TONIGHT).textContent?.includes('12 of 60 in') ?? false,
    );
  });

  it('keeps counting with no signal, and sends the counts later', async () => {
    const { harness, root } = await open();
    remote.setOnline(false);
    byText(cardOf(root, TONIGHT), '+1 in').click();
    await until(
      harness,
      () =>
        cardOf(root, TONIGHT).textContent?.includes(
          'On this phone, not yet sent: 1',
        ) ?? false,
    );
    expect(cardOf(root, TONIGHT).textContent).toContain('13 of 60 in');

    remote.setOnline(true);
    await TestBed.inject(CheckSync).flush();
    await until(
      harness,
      () =>
        !(cardOf(root, TONIGHT).textContent?.includes('not yet sent') ?? true),
    );
    expect(cardOf(root, TONIGHT).textContent).toContain('13 of 60 in');
  });

  it('plans a show, and stops at its capacity', async () => {
    const { harness, root } = await open();
    byText(root, 'Plan a movie night').click();
    await until(harness, () => !!root.querySelector('#show-title'));
    byText(root, 'Save the movie night').click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Enter the film.',
    );
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Capacity: a whole number from 1 to 2,000.',
    );

    type(root.querySelector('#show-title') as HTMLInputElement, 'Small room');
    type(root.querySelector('#show-capacity') as HTMLInputElement, '1');
    type(root.querySelector('#show-licence') as HTMLInputElement, 'L-9');
    await until(harness);
    byText(root, 'Save the movie night').click();
    await until(
      harness,
      () => root.textContent?.includes('Saved: Small room.') ?? false,
    );

    byText(cardOf(root, 'Small room'), '+1 in').click();
    await until(
      harness,
      () => cardOf(root, 'Small room').textContent?.includes('Full:') ?? false,
    );
    expect(cardOf(root, 'Small room').textContent).toContain('1 of 1 in');
    expect(byText(cardOf(root, 'Small room'), '+1 in').disabled).toBe(true);
  });

  it('puts a new show on the website in the same step, or keeps it off', async () => {
    const { harness, root } = await open();
    const plan = async (title: string, onSite: boolean) => {
      byText(root, 'Plan a movie night').click();
      await until(harness, () => !!root.querySelector('#show-title'));
      type(root.querySelector('#show-title') as HTMLInputElement, title);
      type(root.querySelector('#show-capacity') as HTMLInputElement, '50');
      type(root.querySelector('#show-licence') as HTMLInputElement, 'L-1');
      const box = root.querySelector('[role=switch]') as HTMLButtonElement;
      expect(box.getAttribute('aria-checked')).toBe('true');
      if (!onSite) box.click();
      await until(harness);
      byText(root, 'Save the movie night').click();
      await until(
        harness,
        () => root.textContent?.includes(`Saved: ${title}.`) ?? false,
      );
    };
    await plan('First', true);
    await plan('Second', true);
    await plan('Hidden', false);
    await until(
      harness,
      () => cardOf(root, 'Hidden').textContent?.includes('Not on') ?? false,
    );
    expect(cardOf(root, 'First').textContent).toContain('On the website');
    expect(cardOf(root, 'Second').textContent).toContain('On the website');
    expect(cardOf(root, 'Hidden').textContent).toContain('Not on the website');
    // The demo's own nights were never put on the website.
    expect(cardOf(root, NEXT).textContent).toContain('Not on the website');
  });

  it('cancels a show only after asking, and can restore it', async () => {
    const { harness, root } = await open();
    byText(cardOf(root, NEXT), `Cancel the screening: ${NEXT}`).click();
    await until(harness);
    byText(cardOf(root, NEXT), 'Keep it').click();
    await until(harness);
    expect(cardOf(root, NEXT).textContent).not.toContain('Cancelled');

    byText(cardOf(root, NEXT), `Cancel the screening: ${NEXT}`).click();
    await until(harness);
    byText(cardOf(root, NEXT), 'Yes, cancel it').click();
    await until(
      harness,
      () => root.textContent?.includes('Screening cancelled.') ?? false,
    );
    expect(cardOf(root, NEXT).textContent).toContain('Cancelled');
    byText(cardOf(root, NEXT), `Restore: ${NEXT}`).click();
    await until(
      harness,
      () => root.textContent?.includes('Screening restored.') ?? false,
    );
    expect(cardOf(root, NEXT).textContent).toContain('Coming up');
  });
});
