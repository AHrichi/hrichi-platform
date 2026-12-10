import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

const button = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLButtonElement;

const has = (root: HTMLElement, text: string) => () =>
  (root.textContent ?? '').includes(text);

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(
  url: string,
  prepare: (r: DemoParkRemote) => void = () => undefined,
) {
  db = new ParkDatabase(`park-info-test-${++n}`);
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
  const harness = await RouterTestingHarness.create(url);
  return { harness, root: harness.fixture.nativeElement as HTMLElement };
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('park info', () => {
  it('tells staff the hours, the prices by activity and the rules', async () => {
    const { harness, root } = await open('/park');
    await until(harness, has(root, 'Demo: 12 arrows'));
    expect(root.querySelector('.today .hours')?.textContent).toMatch(
      /Open today|Closed today/,
    );
    const groups = [...root.querySelectorAll('.group h3')].map((h) =>
      h.textContent?.trim(),
    );
    expect(groups).toEqual(['Whole park', 'Zipline', 'Archery']);
    // Dinars with their three decimals (a no-break space after TND).
    expect(root.textContent).toMatch(/TND\s25\.000/);
    expect(root.textContent).toMatch(/TND\s15\.500/);
    expect(root.textContent).toContain('Rules for visitors');
    // The team's notice is on the board, not here.
    expect(root.textContent).not.toContain('school group');
    expect(root.querySelectorAll('.week > div')).toHaveLength(7);
    expect(
      (root.querySelector('a[href="/admin/park"]') as HTMLAnchorElement)
        .textContent,
    ).toContain('Edit prices, hours and texts');
  });

  it('keeps a copy on the phone for when there is no signal', async () => {
    const first = await open('/park');
    await until(first.harness, has(first.root, 'Demo: 12 arrows'));
    TestBed.resetTestingModule();
    await db.delete();

    const { harness, root } = await open('/park', (r) => r.setOnline(false));
    await until(harness, has(root, 'copy kept on this phone'));
    expect(root.textContent).toContain('Demo: 12 arrows');
  });

  it('shows today’s hours and the team’s notice on the board', async () => {
    const { harness, root } = await open('/');
    await until(harness, has(root, 'school group'));
    expect(root.querySelector('.notice')?.textContent).toContain(
      'Notice for the team',
    );
    expect(root.querySelector('.hours a')?.getAttribute('href')).toBe('/park');
  });
});

describe('the park editor', () => {
  it('adds a price, saying first what is wrong with it', async () => {
    const { harness, root } = await open('/admin/park');
    await until(
      harness,
      () => root.querySelectorAll('#pe-prices ~ ol li').length > 0,
    );
    button(root, 'Add a price').click();
    await until(harness);
    const i = root.querySelectorAll('#pe-prices ~ ol > li').length - 1;
    type(root.querySelector(`#pr-amount-${i}`) as HTMLInputElement, '12.3456');
    for (const lang of ['ar', 'fr', 'en']) {
      type(
        root.querySelector(`#pr-name-${i}-${lang}`) as HTMLInputElement,
        lang === 'ar' ? 'مجموعة' : 'Group',
      );
    }
    button(root, 'Save the prices').click();
    await until(harness, has(root, 'with up to three decimals'));
    expect(
      root.querySelector(`#pr-amount-${i}`)?.getAttribute('aria-invalid'),
    ).toBe('true');
    type(root.querySelector(`#pr-amount-${i}`) as HTMLInputElement, '12,5');
    button(root, 'Save the prices').click();
    await until(harness, has(root, 'Prices saved.'));
    const info = await remote.parkInfo();
    expect(info.prices.at(-1)).toMatchObject({
      activityId: null,
      amountMillimes: 12_500,
      name: { en: 'Group', fr: 'Group', ar: 'مجموعة' },
    });
  });

  it('refuses overlapping hours, then saves the week and a holiday', async () => {
    const { harness, root } = await open('/admin/park');
    await until(harness, () => !!root.querySelector('#wk-0-o'));
    // The demo's Tuesday is 09:00–13:00 and 15:00–19:00 (periods 0, 1).
    type(root.querySelector('#wk-0-c') as HTMLInputElement, '16:00');
    button(root, 'Save the hours').click();
    await until(harness, has(root, 'the periods overlap'));
    type(root.querySelector('#wk-0-c') as HTMLInputElement, '14:00');
    button(root, 'Add a day').click();
    await until(harness);
    const days = root.querySelectorAll('#pe-hours ~ ol > li').length;
    const i = days - 1;
    const later = new Date(Date.now() + 20 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    type(root.querySelector(`#ex-day-${i}`) as HTMLInputElement, later);
    button(root, 'Save the hours').click();
    await until(harness, has(root, 'Opening hours saved.'));
    const info = await remote.parkInfo();
    expect(info.week.find((p) => p.weekday === 2)?.closes).toBe('14:00');
    expect(info.exceptions.map((x) => x.day)).toContain(later);
  });

  it('removes a text left empty in every language', async () => {
    const { harness, root } = await open('/admin/park');
    await until(harness, () => {
      const t = root.querySelector('#tx-notice-en') as HTMLTextAreaElement;
      return !!t && t.value.length > 0;
    });
    for (const lang of ['ar', 'fr', 'en']) {
      type(root.querySelector(`#tx-notice-${lang}`) as HTMLTextAreaElement, '');
    }
    type(root.querySelector('#tx-about-en') as HTMLTextAreaElement, 'A park');
    button(root, 'Save the texts').click();
    await until(harness, has(root, 'About the park: all three languages'));
    type(root.querySelector('#tx-about-en') as HTMLTextAreaElement, '');
    button(root, 'Save the texts').click();
    await until(harness, has(root, 'Texts saved.'));
    const info = await remote.parkInfo();
    expect(Object.keys(info.texts)).toEqual(['rules']);
  });
});
