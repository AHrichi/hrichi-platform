import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { TeamScreen } from '../team/team-screen';
import { ADMIN_COPY } from './admin-i18n';
import { LogScreen } from './log-screen';
import { ResourcesScreen } from './resources-screen';

/** Renders until `done()` holds: zoneless, and the remote is async. */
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

function button(root: HTMLElement, text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find((b) =>
    b.textContent?.includes(text),
  );
  if (!found) throw new Error(`No button "${text}"`);
  return found;
}

const lines = (root: HTMLElement) =>
  [...root.querySelectorAll('.entry .what')].map((e) => e.textContent ?? '');

let remote: DemoParkRemote;

async function open(path: string, lang: 'en' | 'ar' = 'en') {
  remote = new DemoParkRemote();
  const me = await remote.me();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'team', component: TeamScreen },
        { path: 'team/log', component: LogScreen },
        { path: 'team/resources', component: ResourcesScreen },
      ]),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: ParkSession, useValue: { me: signal(me), enabled: false } },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage(lang);
  const harness = await RouterTestingHarness.create(path);
  const root = harness.routeNativeElement as HTMLElement;
  return { harness, root };
}

afterEach(() => {
  TestBed.resetTestingModule();
  localStorage.clear();
});

describe('the action log (ADR-0055)', () => {
  it('says who did what in words, by day, the newest first', async () => {
    const { harness, root } = await open('/team/log');
    await until(harness, () => lines(root).length > 3);
    const all = lines(root).join('\n');
    expect(all).toMatch(/marked paid: Ticket · \u2068Gharbi\u2069/);
    expect(all).toMatch(/confirmed: Booking request · \u2068Ben Salah\u2069/);
    expect(all).toMatch(/signed out one device of: Sign-in/);
    expect(all).toMatch(/chose a new password/);
    expect(root.querySelectorAll('.day h2').length).toBeGreaterThan(0);
    // The details say what changed, in words.
    const paid = [...root.querySelectorAll('.entry')].find((e) =>
      e.textContent?.includes('Gharbi'),
    );
    expect(paid?.querySelector('.changes')?.textContent).toMatch(
      /Paid: \u2068—\u2069 → /,
    );
  });

  it('reads from the right in Arabic, whoever’s name comes first', async () => {
    const { harness, root } = await open('/team/log', 'ar');
    await until(harness, () => lines(root).length > 3);
    // The name keeps its own direction, and the line keeps the page's:
    // `dir="auto"` would turn it round on a name in Latin letters.
    expect(lines(root).every((l) => l.startsWith('\u2068'))).toBe(true);
    expect(root.querySelectorAll('.entry [dir]').length).toBe(0);
  });

  it('filters by kind and by person, and opens on one person', async () => {
    const { harness, root } = await open('/team/log');
    await until(harness, () => lines(root).length > 3);
    // Leave out visitors: no ticket or request.
    const visitors = [...root.querySelectorAll('ah-filter-chips button')].find(
      (b) => b.textContent?.includes('Visitors'),
    ) as HTMLButtonElement;
    visitors.click();
    await until(harness, () => !lines(root).join().includes('Gharbi'));
    expect(lines(root).join()).not.toMatch(/Ticket|Booking request/);
    expect(root.querySelector('.showing button')?.textContent).toContain(
      'Show everything',
    );
  });

  it('opens on one person from their Team card', async () => {
    remote = new DemoParkRemote();
    const [, second] = await remote.staffList();
    const { harness: h2, root: r2 } = await open(`/team/log?who=${second?.id}`);
    await until(h2, () => lines(r2).length > 0);
    expect(lines(r2).every((l) => l.includes(second?.fullName ?? '?'))).toBe(
      true,
    );
    expect((r2.querySelector('#log-who') as HTMLSelectElement).value).toBe(
      second?.id,
    );
  });

  it('has every word in every language', () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === 'object' ? keys(v).map((x) => `${k}.${x}`) : [k],
      );
    const en = keys(ADMIN_COPY.en).sort();
    expect(keys(ADMIN_COPY.fr).sort()).toEqual(en);
    expect(keys(ADMIN_COPY.ar).sort()).toEqual(en);
  });
});

describe('resources (ADR-0055)', () => {
  it('shows the server against the free plans, its biggest tables and this phone', async () => {
    const { harness, root } = await open('/team/resources');
    await until(harness, () => root.querySelector('.meters') !== null);
    const text = root.textContent ?? '';
    expect(text).toContain('38.4 MB of 500 MB (8%)');
    expect(text).toContain('build_event');
    expect(text).toContain('site-media');
    expect(text).toContain('14 of 60');
    expect(text).toContain('Signed-in devices');
    expect(text).toContain('No error in the last 7 days.');
    expect(text).toContain('This phone');
    expect(text).toContain('dev');
  });
});

describe('who is signed in, on the team page (ADR-0055)', () => {
  it('says who is on now and signs one device out', async () => {
    const { harness, root } = await open('/team');
    const [me, second] = await remote.staffList();
    await until(harness, () =>
      (root.querySelector('.on-now')?.textContent ?? '').includes(
        second?.fullName ?? '?',
      ),
    );
    expect(root.querySelector('.on-now')?.textContent).toContain(
      me?.fullName ?? '?',
    );
    const person = root.querySelectorAll('.person')[1] as HTMLElement;
    expect(person.textContent).toContain('On now');
    expect(person.textContent).toContain('Chrome 131 · Android');
    button(person, 'Sign out this device').click();
    await until(harness, () =>
      (root.textContent ?? '').includes('Devices signed out: 1.'),
    );
    expect(
      (root.querySelectorAll('.person')[1] as HTMLElement).textContent,
    ).toContain('Signed in on no device.');
    // Oneself: the other devices only.
    const mine = root.querySelectorAll('.person')[0] as HTMLElement;
    expect(mine.textContent).toContain('This device');
    expect(mine.textContent).toContain('Not used for a month');
    button(mine, 'Sign out my other devices').click();
    await until(
      harness,
      () =>
        !(
          (root.querySelectorAll('.person')[0] as HTMLElement).textContent ?? ''
        ).includes('Safari'),
    );
    expect(
      (root.querySelectorAll('.person')[0] as HTMLElement).textContent,
    ).toContain('This device');
  });

  it('asks before a new one-time password, then hands it over with Copy', async () => {
    const { harness, root } = await open('/team');
    await until(harness, () => root.querySelectorAll('.person').length > 3);
    const [, , , fourth] = await remote.staffList();
    const person = root.querySelectorAll('.person')[3] as HTMLElement;
    expect(person.textContent).toContain('One-time password, given');
    expect(person.textContent).toContain('Given over a week ago');
    button(person, 'New one-time password').click();
    await until(harness, () => root.querySelector('.confirm') !== null);
    expect(root.querySelector('.confirm')?.textContent).toContain(
      `Give ${fourth?.fullName} a new one-time password?`,
    );
    button(root, 'Yes, do it').click();
    await until(harness, () => root.querySelector('.handover') !== null);
    expect(root.querySelector('.handover')?.textContent).toContain(
      'Copy the password',
    );
    const log = await remote.auditLog(null, 50, { tables: ['staff_password'] });
    expect(log[0]?.after).toEqual({ password: 'reset' });
  });
});
