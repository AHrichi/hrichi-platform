import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoParkRemote,
  DemoSiteAdmin,
  ParkDatabase,
  RemoteError,
} from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { vi } from 'vitest';
import { GABES_ROUTES } from '../../gabes.routes';
import { CheckSync } from '../../park/check-sync';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';
import { gateDevice } from './gate-store';

async function until(
  harness: RouterTestingHarness,
  done: () => boolean = () => false,
  rounds = 60,
) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done()) return;
  }
}

const byText = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll<HTMLElement>('button, a')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLElement;

const TONIGHT = 'demo-screening-1';

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;
let site: DemoSiteAdmin;

async function open(path: string) {
  db = new ParkDatabase(`gate-test-${++n}`);
  remote = new DemoParkRemote();
  const park = remote;
  site = new DemoSiteAdmin(
    new Date(),
    async () => (await park.screenings()).screenings,
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
      { provide: SITE_ADMIN, useValue: site },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(path);
  const root = harness.fixture.nativeElement as HTMLElement;
  return { harness, root };
}

/** Types a code at the gate, as staff do when the camera can't read it. */
async function typeCode(
  harness: RouterTestingHarness,
  root: HTMLElement,
  code: string,
) {
  const input = root.querySelector<HTMLInputElement>('#gate-code');
  if (!input) throw new Error('No code field');
  input.value = code;
  input.dispatchEvent(new Event('input'));
  input.form?.dispatchEvent(new Event('submit', { cancelable: true }));
  await until(harness, () => !!root.querySelector('[data-test="verdict"]'));
  await until(harness, () => false, 5);
  return root.querySelector('[data-test="verdict"]')?.textContent ?? '';
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  vi.restoreAllMocks();
  await db?.delete();
});

describe('the ticket gate (ADR-0045)', () => {
  it('gets tonight’s list ready on the phone, and opens its gate', async () => {
    const { harness, root } = await open('/gate');
    await until(harness, () => !!root.querySelector('.cards .card'));
    const card = root.querySelector('.cards .card') as HTMLElement;
    expect(card.textContent).toContain('Demo film: The Oasis');
    expect(card.textContent).toContain('Tonight');
    expect(card.textContent).toContain('3 tickets');
    expect((await db.gateNights.get(TONIGHT))?.tickets).toHaveLength(3);
    // The owner sees the tickets to look at: none yet.
    await until(
      harness,
      () => root.textContent?.includes('Nothing to look at.') ?? false,
    );
    expect(root.textContent).toContain('Nothing to look at.');
    expect(byText(root, 'Open the gate').getAttribute('href')).toBe(
      `/gate/${TONIGHT}`,
    );
  });

  it('lets a paid ticket in at once, and says so when it comes back', async () => {
    const { harness, root } = await open(`/gate/${TONIGHT}`);
    await until(harness, () => !!root.querySelector('#gate-code'));
    // jsdom has no camera reader: the code is typed.
    expect(root.textContent).toContain('This browser can’t read QR codes');
    const first = await typeCode(harness, root, 'demg-7tq2');
    expect(first).toContain('Valid ticket');
    expect(first).toContain('Démo · Famille Gharbi · 2 in');
    expect(first).toContain('Seats C1, C2');
    // The cancelled ticket doesn't count: 3 people may come.
    const counts = [...root.querySelectorAll('.count')].map((c) => [
      c.querySelector('strong')?.textContent?.trim(),
      c.querySelector('span')?.textContent?.trim(),
    ]);
    expect(counts).toEqual([
      ['2 / 3', 'People in'],
      ['1 / 2', 'Tickets used'],
    ]);
    const again = await typeCode(harness, root, 'DEMG7TQ2');
    expect(again).toContain('Already used at');
    expect(again).toContain('Let in on this phone.');
    // Sent: the server used the ticket, and the scan names this phone.
    await TestBed.inject(CheckSync).flush();
    const night = await site.gateNight(TONIGHT);
    expect(night.tickets.find((t) => t.code === 'DEMG7TQ2')?.status).toBe(
      'used',
    );
    expect((await db.scanOutbox.toArray())[0]).toMatchObject({
      code: 'DEMG7TQ2',
      device: gateDevice(),
      status: 'sent',
    });
  });

  it('asks to collect an unpaid ticket first, and refuses the others', async () => {
    const { harness, root } = await open(`/gate/${TONIGHT}`);
    await until(harness, () => !!root.querySelector('#gate-code'));
    const unpaid = await typeCode(harness, root, 'DEMG4WP8');
    expect(unpaid).toContain('To collect:');
    expect(unpaid).toContain('12.000');
    byText(root, 'Collected, let 1 in').click();
    await until(
      harness,
      () => root.textContent?.includes('Valid ticket') ?? false,
    );
    const [scan] = await db.scanOutbox.toArray();
    expect(scan).toMatchObject({ code: 'DEMG4WP8', collectedMillimes: 12000 });

    expect(await typeCode(harness, root, 'DEMG9KX3')).toContain(
      'Cancelled ticket: don’t let in.',
    );
    const unknown = await typeCode(harness, root, 'ZZZZ2222');
    expect(unknown).toContain('Not on tonight’s list');
    expect(unknown).toContain('ZZZZ2222');
    expect(await typeCode(harness, root, 'hello')).toContain(
      'This isn’t one of the park’s tickets.',
    );
  });

  it('checks tickets from the kept list when there is no signal', async () => {
    const { harness, root } = await open('/gate');
    await until(harness, () => !!root.querySelector('.cards .card'));
    vi.spyOn(remote, 'screenings').mockRejectedValue(
      new RemoteError('offline', 'no signal'),
    );
    vi.spyOn(site, 'gateNight').mockRejectedValue(
      new RemoteError('offline', 'no signal'),
    );
    vi.spyOn(site, 'recordTicketScan').mockRejectedValue(
      new RemoteError('offline', 'no signal'),
    );
    await harness.navigateByUrl(`/gate/${TONIGHT}`);
    await until(
      harness,
      () => root.textContent?.includes('No signal') ?? false,
    );
    expect(root.textContent).toContain('No signal: using the list from');
    expect(await typeCode(harness, root, 'DEMG7TQ2')).toContain('Valid ticket');
    await until(
      harness,
      () => root.textContent?.includes('1 entry not sent yet') ?? false,
    );
    expect(root.textContent).toContain('1 entry not sent yet');
    // The list of nights, too, comes from the phone.
    await harness.navigateByUrl('/gate');
    await until(harness, () => !!root.querySelector('.cards .card'));
    expect(root.querySelector('.cards .card')?.textContent).toContain(
      'Demo film: The Oasis',
    );
  });

  it('shows the bookings team a ticket let in twice, until marked as looked at', async () => {
    const { harness, root } = await open('/gate');
    await until(harness, () => !!root.querySelector('.cards .card'));
    const scan = (id: string, device: string) => ({
      id,
      screeningId: TONIGHT,
      code: 'DEMG7TQ2',
      at: new Date().toISOString(),
      device,
      collectedMillimes: 0,
    });
    await site.recordTicketScan(scan('s1', 'phone-AAAA'));
    await site.recordTicketScan(scan('s2', 'phone-BBBB'));
    await harness.navigateByUrl('/gate/x');
    await harness.navigateByUrl('/gate');
    await until(
      harness,
      () => root.textContent?.includes('Let in twice') ?? false,
    );
    const card = [...root.querySelectorAll('.card')].find((c) =>
      c.textContent?.includes('Let in twice'),
    ) as HTMLElement;
    expect(card.textContent).toContain('phone-AAAA');
    expect(card.textContent).toContain('phone-BBBB');
    byText(card, 'Mark as looked at').click();
    await until(
      harness,
      () => root.textContent?.includes('Marked as looked at.') ?? false,
    );
    expect(await site.scanConflicts()).toEqual([]);
  });
});
