import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, DemoSiteAdmin } from '@ah/products/gabes/data-access';
import {
  filmTicket,
  ticketPreset,
  withFilmDesign,
} from '@ah/products/gabes/domain/site';
import { PreferencesStore } from '@ah/shared/state';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { isolate } from '../../i18n/isolate';
import { RequestsScreen } from './requests-screen';
import { SITE_ADMIN } from './site-admin.token';
import { TICKET_COPY, WEBSITE_COPY } from './website-i18n';
import { askBeforeLeaving } from '../shared/unsaved';
import { WebsiteScreen } from './website-screen';
import { settled } from '../../../testing/settled';

/** Renders until `done()` holds: zoneless, and the remote is async. */
async function until(
  harness: RouterTestingHarness,
  done: () => boolean = () => false,
  rounds = 40,
) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settled(harness);
    harness.fixture.detectChanges();
    if (done()) return;
  }
}

function button(root: HTMLElement, text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === text,
  );
  if (!found) throw new Error(`No button "${text}"`);
  return found;
}

/** The part of the Website page each tab is in (ADR-0052). */
const PART: Readonly<Record<string, string>> = {
  Seasons: 'Look',
  'Layout and photos': 'Look',
  Texts: 'Content',
  Activities: 'Content',
  Offers: 'Content',
  'Open day and coming soon': 'Content',
  Questions: 'Content',
  Cinema: 'Cinema',
  Tickets: 'Cinema',
  Contact: 'Practical',
  'Contact and search': 'Practical',
};

/** A tab, its part opened first, as someone on the page does. */
function tab(root: HTMLElement, name: string): HTMLButtonElement {
  [...root.querySelectorAll<HTMLButtonElement>('.parts [role="radio"]')]
    .find((b) => b.textContent?.trim().startsWith(PART[name] ?? '-'))
    ?.click();
  TestBed.tick();
  const label = name === 'Cinema' ? 'Seats and films' : name;
  const found = [
    ...root.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
  ].find((b) => b.textContent?.includes(label));
  if (!found) throw new Error(`No tab "${name}"`);
  return found;
}

/** Picks a language in the page's "Write in" switch. */
function writeIn(root: HTMLElement, label: string): void {
  const found = [
    ...root.querySelectorAll<HTMLButtonElement>('.write-in [role="radio"]'),
  ].find((b) => b.textContent?.trim() === label);
  if (!found) throw new Error(`No "Write in" choice "${label}"`);
  found.click();
}

let site: DemoSiteAdmin;

async function open(
  path: 'website' | 'requests' | `website?${string}` | `requests?${string}`,
  prepare?: (site: DemoSiteAdmin) => void,
) {
  site = new DemoSiteAdmin();
  prepare?.(site);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        {
          path: 'website',
          component: WebsiteScreen,
          canDeactivate: [askBeforeLeaving],
        },
        { path: 'requests', component: RequestsScreen },
      ]),
      { provide: SITE_ADMIN, useValue: site },
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(`/${path}`);
  const root = harness.routeNativeElement as HTMLElement;
  await until(harness, () => root.querySelector('[role="tabpanel"]') !== null);
  return { harness, root };
}

describe('WebsiteScreen', () => {
  afterEach(() => localStorage.clear());

  it('opens on the built-in content, with nothing published yet', async () => {
    const { root } = await open('website');
    expect(root.textContent).toContain('Nothing published yet');
    expect(button(root, 'Save draft').disabled).toBe(true);
    expect(button(root, 'Publish').disabled).toBe(false);
  });

  it('fixes a season for the whole site, then publishes it', async () => {
    const { harness, root } = await open('website');
    const ramadan = [
      ...root.querySelectorAll<HTMLButtonElement>('.season'),
    ].find((b) => b.textContent?.includes('Ramadan'));
    ramadan?.click();
    await until(harness);
    expect(root.textContent).toContain('Changes not saved yet.');
    expect(root.textContent).toContain('Showing now: Ramadan');

    button(root, 'Publish').click();
    await until(
      harness,
      () => root.textContent?.includes('Published: version 1') ?? false,
    );
    const e = await site.edition();
    expect(e.version).toBe(1);
    expect(e.draft.theme.mode).toBe('fixed');
    expect(e.draft.theme.fixed).toBe('ramadan');
  });

  it('will not publish a text missing in one language, and says where', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Texts').click();
    await until(harness);
    // One box per text, in the language written in: at first the app's.
    expect(root.querySelector('ga-loc-field input[lang="ar"]')).toBeNull();
    expect(
      root.querySelectorAll('ga-loc-field input[lang="en"]').length,
    ).toBeGreaterThan(0);

    // Writing in Arabic instead: the Arabic boxes, the rest as chips.
    writeIn(root, 'العربية');
    await until(harness);
    expect(root.querySelector('ga-loc-field input[lang="en"]')).toBeNull();
    // The banner is first and optional; the big title is the third field.
    const boxes = root.querySelectorAll<HTMLInputElement>(
      'ga-loc-field input[lang="ar"]',
    );
    const title = boxes[2] as HTMLInputElement;
    title.value = '';
    title.dispatchEvent(new Event('input'));
    await until(harness);
    expect(button(root, 'Publish').disabled).toBe(true);
    // Each problem says where it is and what to write.
    const fix = root.querySelector('#site-problems .ah-fix-list__item');
    expect(fix?.textContent).toContain('Texts · Big title · العربية');
    expect(fix?.textContent).toContain('Write it in العربية.');
    expect(root.textContent).toContain('missing');
    expect(
      root.querySelector('[data-group="top"] .fold-meta')?.textContent,
    ).toContain('1 to finish');
    // Remembered on this device.
    expect(localStorage.getItem('gabes-site-edit-lang')).toBe('ar');

    button(root, 'Undo changes').click();
    await until(harness);
    expect(button(root, 'Publish').disabled).toBe(false);
  });

  it('takes the owner to the box a problem is in, glowing, with what to add', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Texts').click();
    await until(harness);
    writeIn(root, 'العربية');
    await until(harness);
    const title = root.querySelectorAll<HTMLInputElement>(
      'ga-loc-field input[lang="ar"]',
    )[2]!;
    title.value = '';
    title.dispatchEvent(new Event('input'));
    // Back to English and to another tab: the Arabic box is out of sight.
    writeIn(root, 'English');
    tab(root, 'Contact').click();
    await until(harness);
    expect(root.querySelector('ga-loc-field input[lang="ar"]')).toBeNull();

    const first = root.querySelector<HTMLButtonElement>('.fix-first')!;
    expect(first.textContent).toContain('What to fix (1)');
    first.click();
    await until(harness, () => root.querySelector('.ah-fix-on') !== null, 80);
    const field = root.querySelector<HTMLElement>('.ah-fix-on')!;
    expect(field.tagName).toBe('GA-LOC-FIELD');
    expect(tab(root, 'Texts').getAttribute('aria-selected')).toBe('true');
    // The Arabic box opened by itself, and has the cursor.
    const box = field.querySelector<HTMLInputElement>('input[lang="ar"]')!;
    expect(document.activeElement).toBe(box);
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(field.querySelector('.ah-fix-note')?.textContent).toBe(
      'Write it in العربية.',
    );

    // Writing it: the glow goes, and so does the problem.
    box.value = 'عنوان';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await until(harness);
    expect(root.querySelector('.ah-fix-on')).toBeNull();
    expect(root.querySelector('#site-problems')).toBeNull();
  });

  it('opens a language left out with a tap on its chip', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Texts').click();
    await until(harness);
    const field = root.querySelector('[data-group="top"] ga-loc-field');
    const chips = [
      ...(field?.querySelectorAll<HTMLButtonElement>('.chip') ?? []),
    ];
    expect(chips.map((c) => c.getAttribute('lang'))).toEqual(['ar', 'fr']);
    chips[1].click();
    await until(harness);
    expect(field?.querySelector('input[lang="fr"]')).not.toBeNull();
    expect(field?.querySelectorAll('.chip').length).toBe(1);

    // "All three" shows every box again.
    writeIn(root, 'All three');
    await until(harness);
    expect(root.querySelector('ga-loc-field .chip')).toBeNull();
  });

  it('adds an activity under a clean address', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Activities').click();
    await until(harness);
    const before = (await site.edition()).draft.activities.length;
    const box = root.querySelector<HTMLInputElement>(
      '#new-activity',
    ) as HTMLInputElement;
    box.value = 'Tir à l’Arc Géant';
    box.dispatchEvent(new Event('input'));
    await until(harness);
    button(root, 'Add').click();
    await until(harness);
    button(root, 'Save draft').click();
    await until(
      harness,
      () => root.textContent?.includes('Draft saved.') ?? false,
    );
    const after = (await site.edition()).draft.activities;
    expect(after.length).toBe(before + 1);
    expect(after.at(-1)?.slug).toBe('tir-a-l-arc-geant');
  });

  it('lays out the cinema: 50 chairs in two blocks, an aisle between', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Cinema').click();
    await until(harness);
    expect(root.textContent).toContain('50 seats, 50 people');
    if (!root.querySelector('.layout')) {
      button(root, 'Zone 1 · Chairs').click();
      await until(harness, () => root.querySelector('.layout') !== null);
    }
    const layout = root.querySelector('.layout') as HTMLElement;
    expect(layout.textContent).toContain('5 rows × (5 + 5) = 50 seats');
    expect(layout.textContent).toContain('Left block: seats per row');
    // Three blocks: the new one copies the last.
    const three = [
      ...layout.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
    ].find((b) => b.textContent?.trim() === '3') as HTMLButtonElement;
    three.click();
    await until(harness);
    expect(layout.textContent).toContain('5 rows × (5 + 5 + 5) = 75 seats');
    expect(layout.querySelectorAll('.pv-row i').length).toBe(75);
    expect(layout.querySelectorAll('.pv-row b').length).toBe(5 * 2);

    button(root, 'Save draft').click();
    await until(
      harness,
      () => root.textContent?.includes('Draft saved.') ?? false,
    );
    const zone = (await site.edition()).draft.cinema.zones[0];
    expect(zone?.blocks).toEqual([5, 5, 5]);
    expect(zone?.aisle).toBe(1.5);
  });

  it('turns the floating particles and the season drawings off', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Seasons').click();
    await until(harness, () => root.querySelector('.decor') !== null);
    const decor = root.querySelector('.decor') as HTMLElement;
    expect(
      decor.querySelectorAll('.decor-preview ga-season-motif').length,
    ).toBe(3);
    const none = [
      ...decor.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
    ].find((b) => b.textContent?.trim() === 'None') as HTMLButtonElement;
    none.click();
    (decor.querySelector('[role="switch"]') as HTMLButtonElement).click();
    await until(harness);
    expect(
      decor.querySelector('.decor-preview')?.getAttribute('data-off'),
    ).toBe('true');

    button(root, 'Save draft').click();
    await until(
      harness,
      () => root.textContent?.includes('Draft saved.') ?? false,
    );
    const theme = (await site.edition()).draft.theme;
    expect(theme.particles).toBe('off');
    expect(theme.motifs).toBe(false);
  });

  it('asks before a draft is lost, and says nothing once it is saved', async () => {
    const { harness, root } = await open('website');
    const router = TestBed.inject(Router);
    tab(root, 'Contact and search').click();
    await until(harness, () => !!root.querySelector('input[type=tel]'));
    const phone = root.querySelector<HTMLInputElement>('input[type=tel]')!;
    phone.value = '+21698123456';
    phone.dispatchEvent(new Event('input'));
    await until(harness);
    void router.navigateByUrl('/requests');
    await until(harness, () => !!root.querySelector('ga-unsaved p'));
    expect(router.url).toBe('/website');
    button(root, 'Save and leave').click();
    await until(harness, () => router.url === '/requests');
    expect(router.url).toBe('/requests');
    expect((await site.edition()).draft.contact.phone).toBe('+21698123456');
  });

  it('lists the nights, each a way to its film’s own page', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Cinema').click();
    await until(harness, () => !!root.querySelector('.nights a'));
    const nights = await site.screenings();
    const links = [
      ...root.querySelectorAll<HTMLAnchorElement>('.nights a'),
    ].map((a) => a.getAttribute('href'));
    expect(links).toEqual(nights.map((n) => `/screenings/${n.id}`));
    expect(root.textContent).toContain('coming nights on the website');
  });
});

describe('the page builder', () => {
  afterEach(() => localStorage.clear());

  const rows = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>('ga-page-builder li.row')].map((r) =>
      r.querySelector('.sname-text')?.textContent?.trim(),
    );

  it('adds a ready-made section, styles it, moves it, and saves it', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Layout').click();
    await until(harness, () => root.querySelector('ga-page-builder') !== null);
    expect(rows(root)[0]).toBe('Open day (shows only when it is on)');
    expect(rows(root)[1]).toBe('Activities');

    root
      .querySelector<HTMLButtonElement>(
        'button.template[data-template="announcement"]',
      )!
      .click();
    await until(harness);
    expect(rows(root).at(-1)).toBe('New this season');
    expect(root.textContent).toContain('Editing: New this season');

    // Night background, then up one place with the arrow button.
    [...root.querySelectorAll<HTMLButtonElement>('.tone')]
      .find((b) => b.dataset['tone'] === 'dark')!
      .click();
    await until(harness);
    root
      .querySelector<HTMLButtonElement>(
        '[aria-label="Move up: New this season"]',
      )!
      .click();
    await until(harness);
    expect(rows(root).at(-2)).toBe('New this season');
    // The sketch follows.
    const sketch = [...root.querySelectorAll<HTMLElement>('.sketch .sk')].find(
      (b) => b.textContent?.includes('New this season'),
    );
    expect(sketch?.dataset['tone']).toBe('dark');

    button(root, 'Save draft').click();
    await until(
      harness,
      () => root.textContent?.includes('Draft saved.') ?? false,
    );
    const { sections } = (await site.edition()).draft.layout;
    const made = sections.at(-2);
    expect(made?.custom?.layout).toBe('banner');
    expect(made?.style?.tone).toBe('dark');
    expect(made?.custom?.button?.target).toBe('book');
    expect(sections[0]?.id).toBe('hero');
  });

  it('drops a ready-made section where it is let go', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Layout').click();
    await until(harness, () => root.querySelector('ga-page-builder') !== null);
    const data = new Map<string, string>();
    const dataTransfer = {
      types: [] as string[],
      setData(k: string, v: string) {
        data.set(k, v);
        this.types.push(k);
      },
      getData: (k: string) => data.get(k) ?? '',
      effectAllowed: '',
      dropEffect: '',
    };
    const drag = (type: string, target: Element) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(e, { dataTransfer, clientY: -1 });
      target.dispatchEvent(e);
    };
    drag(
      'dragstart',
      root.querySelector('button.template[data-template="quote"]')!,
    );
    const list = root.querySelector('.page-list')!;
    // Above every row (jsdom has no layout: every row is at 0).
    drag('dragover', list);
    drag('drop', list);
    await until(harness);
    expect(rows(root)[0]).toBe('A visitor');
  });

  it('changes the whole site’s headings and corners', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Layout').click();
    await until(harness, () => root.querySelector('ga-page-builder') !== null);
    const pick = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
        .find((b) => b.textContent?.trim() === name)!
        .click();
    pick('Classic');
    await until(harness);
    pick('Round');
    await until(harness);
    button(root, 'Save draft').click();
    await until(
      harness,
      () => root.textContent?.includes('Draft saved.') ?? false,
    );
    expect((await site.edition()).draft.layout.design).toEqual({
      font: 'serif',
      corners: 'round',
    });
  });
});

describe('the site guide', () => {
  afterEach(() => localStorage.clear());

  it('opens from its button, with every part, and takes you to a part’s tab', async () => {
    const { harness, root } = await open('website');
    button(root, 'How to use this page').click();
    await until(harness, () => root.querySelector('ga-website-guide') !== null);
    const parts = root.querySelectorAll('ga-website-guide section.part');
    expect(parts.length).toBe(11);
    expect(parts[0]?.textContent).toContain('Draft, then publish');
    const layout = [...parts].find((p) =>
      p.textContent?.includes('Put the home page together'),
    ) as HTMLElement;
    button(layout, 'Open this tab').click();
    await until(harness, () => root.querySelector('ga-page-builder') !== null);
    expect(root.querySelector('ga-website-guide')).toBeNull();
  });

  it('opens the tab the address names', async () => {
    const { harness, root } = await open('website');
    await harness.navigateByUrl('/website?tab=events');
    await until(
      harness,
      () => root.textContent?.includes('Add a countdown') ?? false,
    );
    await harness.navigateByUrl('/website?tab=guide');
    await until(harness, () => root.querySelector('ga-website-guide') !== null);
    // An unknown tab changes nothing.
    await harness.navigateByUrl('/website?tab=nope');
    await until(harness);
    expect(root.querySelector('ga-website-guide')).not.toBeNull();
  });
});

describe('RequestsScreen', () => {
  afterEach(() => localStorage.clear());

  it('shows the new requests and confirms one', async () => {
    const { harness, root } = await open('requests');
    await until(harness, () => root.querySelectorAll('.card').length > 0);
    const fresh = (await site.requests()).filter((r) => r.status === 'new');
    expect(root.querySelectorAll('.card').length).toBe(fresh.length);
    // Yes or no comes first on the card; the rest is folded.
    const card = root.querySelector('.card') as HTMLElement;
    expect(card.querySelector('.actions button')?.textContent?.trim()).toBe(
      'Confirm',
    );
    expect(card.querySelector('details')?.open).toBe(false);
    button(card, 'Confirm').click();
    await until(harness);
    const status = async () =>
      (await site.requests()).find((r) => r.id === fresh[0]?.id)?.status;
    expect(await status()).toBe('confirmed');
    expect(root.querySelectorAll('.card').length).toBe(fresh.length - 1);
    // What to do next, and the way back.
    const said = root.querySelector('.answered') as HTMLElement;
    expect(said.textContent).toContain('confirmed. Tell them on WhatsApp.');
    expect(said.querySelector('a')?.href).toContain('wa.me');
    button(said, 'Undo').click();
    await until(harness);
    expect(await status()).toBe('new');
    expect(root.querySelector('.answered')).toBeNull();
  });

  it('answers on WhatsApp in the visitor’s own language', async () => {
    const { harness, root } = await open('requests');
    await until(harness, () => root.querySelectorAll('.card').length > 0);
    tab(root, 'Requests').click();
    const all = [
      ...root.querySelectorAll<HTMLButtonElement>(
        'ah-segmented-control button',
      ),
    ].find((b) => b.textContent?.includes('All'));
    all?.click();
    await until(harness);
    const links = [
      ...root.querySelectorAll<HTMLAnchorElement>('a[href*="wa.me"]'),
    ].map((a) => decodeURIComponent(a.href));
    const arabic = (await site.requests()).find((r) => r.lang === 'ar');
    expect(
      links.some(
        (l) =>
          l.includes(arabic?.phone?.slice(1) ?? '?') && l.includes('مرحبًا'),
      ),
    ).toBe(true);
  });

  it('filters the cinema tickets by state, and finds one by name', async () => {
    const { harness, root } = await open('requests?view=bookings');
    await until(harness, () => root.querySelectorAll('.ticket').length > 0);
    const all = await site.bookings();
    const cards = () => root.querySelectorAll('ga-night-bookings .ticket');
    expect(cards()).toHaveLength(all.length);
    const chip = (word: string) =>
      [
        ...root.querySelectorAll<HTMLButtonElement>('ah-filter-chips button'),
      ].find((b) => b.textContent?.trim().startsWith(word));
    // Each chip says how many it holds; a tap leaves those tickets out.
    const paid = all.filter((b) => b.paidAt && b.status === 'booked').length;
    expect(chip('Paid')?.textContent).toContain(`(${paid})`);
    chip('Paid')?.click();
    await until(harness);
    expect(cards()).toHaveLength(all.length - paid);
    expect(root.textContent).toContain(
      `${all.length - paid} of ${all.length} tickets`,
    );
    button(root, 'Show all').click();
    await until(harness);
    expect(cards()).toHaveLength(all.length);

    const one = all[0]!;
    const find = root.querySelector<HTMLInputElement>('#ticket-find')!;
    find.value = one.code.toLowerCase();
    find.dispatchEvent(new Event('input'));
    await until(harness);
    expect(cards()).toHaveLength(1);
    expect(cards()[0]?.textContent).toContain(one.name);
  });

  it('keeps a film’s name apart from its date, in any language', async () => {
    const { harness, root } = await open('requests?view=bookings');
    await until(harness, () => root.querySelector('.night-head') !== null);
    const heads = [...root.querySelectorAll('.night-head h2')];
    expect(heads.length).toBeGreaterThan(0);
    for (const h of heads) {
      expect(h.textContent?.trim()).toMatch(/^\u2068[^\u2069]+\u2069 · /);
    }
  });

  it('puts the chair tickets away when another tab is picked', async () => {
    const { harness, root } = await open('requests?view=bookings');
    await until(harness, () => root.querySelector('.night-head') !== null);
    button(root, 'Print chair tickets').click();
    await until(harness, () => root.querySelector('ga-chair-tickets') !== null);
    tab(root, 'Requests').click();
    await until(harness);
    expect(root.querySelector('ga-chair-tickets')).toBeNull();
    expect(root.querySelector('ah-segmented-control')).not.toBeNull();
    tab(root, 'Cinema tickets').click();
    await until(harness);
    // Back on the tickets, the list shows, not the chairs left open.
    expect(root.querySelector('ga-chair-tickets')).toBeNull();
    expect(root.querySelector('ga-night-bookings')).not.toBeNull();
  });

  it('cancels a cinema ticket', async () => {
    const { harness, root } = await open('requests');
    tab(root, 'Cinema tickets').click();
    await until(harness, () => root.querySelectorAll('.ticket').length > 0);
    const cancelled = async () =>
      (await site.bookings()).filter((b) => b.status === 'cancelled').length;
    const before = await cancelled();
    button(
      root.querySelector('.ticket') as HTMLElement,
      'Cancel the ticket',
    ).click();
    await until(harness);
    expect(await cancelled()).toBe(before + 1);
  });
});

describe('the open day (ADR-0043)', () => {
  afterEach(() => localStorage.clear());

  it('lists the sign-ups with the places taken, and marks one as come', async () => {
    const { harness, root } = await open('requests');
    tab(root, 'Open day').click();
    await until(harness, () => root.querySelectorAll('.ticket').length > 0);
    const signups = await site.openDaySignups();
    expect(root.querySelectorAll('.ticket').length).toBe(signups.length);
    expect(root.querySelector('.count')?.textContent).toContain('7 people');
    button(root.querySelector('.ticket') as HTMLElement, 'Came').click();
    await until(harness);
    expect((await site.openDaySignups())[0]?.status).toBe('came');
  });

  it('switches the open day on and adds a countdown in the editor', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Open day and coming soon').click();
    await until(
      harness,
      () => root.textContent?.includes('Add a countdown') ?? false,
    );
    root
      .querySelector<HTMLElement>('ah-switch button, ah-switch input')!
      .click();
    await until(harness);
    button(root, 'Add a countdown').click();
    await until(harness);
    button(root, 'Save draft').click();
    await until(
      harness,
      () => root.textContent?.includes('Draft saved.') ?? false,
    );
    const { draft } = await site.edition();
    expect(draft.openDay.enabled).toBe(true);
    expect(draft.countdowns.length).toBe(1);
  });
});

describe('chair tickets', () => {
  afterEach(() => localStorage.clear());

  it('prints a ticket with a QR code for each free chair, and holds them', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { harness, root } = await open('requests');
    tab(root, 'Cinema tickets').click();
    await until(harness);
    button(root, 'Print chair tickets').click();
    await until(harness, () => root.querySelector('.seat') !== null);
    // The demo night has B4, B5 and D6 booked: 47 of the 50 chairs free.
    expect(root.textContent).toContain('47 of 50 chairs free');
    // It lets in 60 people: more than the chairs, so no limit is said.
    expect(root.querySelector('ga-chair-tickets .limit')).toBeNull();
    const taken = root.querySelectorAll<HTMLButtonElement>('.seat.taken');
    expect(taken).toHaveLength(3);
    expect(taken[0]?.disabled).toBe(true);

    root.querySelector<HTMLButtonElement>('[aria-label="Row A"]')!.click();
    await until(harness);
    button(root, 'Print 10 tickets').click();
    await until(harness, () => root.querySelector('.sheet .ticket') !== null);
    const tickets = root.querySelectorAll('.sheet .ticket');
    expect(tickets).toHaveLength(10);
    expect(
      tickets[0]?.querySelector('[data-field="seat"] .val')?.textContent,
    ).toBe('A1');
    expect(tickets[0]?.querySelector('svg.qr path')?.getAttribute('d')).toMatch(
      /^M\d/,
    );
    expect(print).toHaveBeenCalled();

    const held = (await site.bookings()).filter((b) => b.source === 'printed');
    expect(held).toHaveLength(10);
    expect(held.every((b) => b.phone === null && b.seats.length === 1)).toBe(
      true,
    );
    print.mockRestore();
  });
});

describe('a night that lets in fewer people than its chairs', () => {
  afterEach(() => localStorage.clear());

  it('says the limit beside the free chairs', async () => {
    const { harness, root } = await open('requests?view=bookings', (demo) => {
      const read = demo.screenings.bind(demo);
      vi.spyOn(demo, 'screenings').mockImplementation(async () =>
        (await read()).map((n) => ({ ...n, capacity: 20 })),
      );
    });
    await until(harness, () => root.querySelector('.night-head') !== null);
    button(root, 'Print chair tickets').click();
    await until(harness, () => root.querySelector('.seat') !== null);
    // 20 people, 3 of them booked (B4, B5, D6): 17 more, fewer than the
    // 47 free chairs.
    expect(root.textContent).toContain('47 of 50 chairs free');
    expect(
      root.querySelector('ga-chair-tickets .limit')?.textContent,
    ).toContain('lets in 17 more people');
  });
});

describe('a film with its own ticket (ADR-0046)', () => {
  afterEach(() => localStorage.clear());

  it('is given its own ticket from its night, and the default stays', async () => {
    // From the film's own page: "Design its ticket".
    const film = (await new DemoSiteAdmin().screenings())[0]!.title;
    const { harness, root } = await open(
      `website?tab=tickets&film=${encodeURIComponent(film)}`,
    );
    const [first] = await site.screenings();
    await until(harness, () => !!root.querySelector('.target'));
    expect(root.querySelector('.target')?.textContent).toContain(
      `“${first!.title}” prints the default ticket.`,
    );
    // Nothing to change until the film has its own: the controls wait.
    expect(root.querySelector('.preset')).toBeNull();

    button(root, 'Give this film its own ticket').click();
    await until(harness, () => !!root.querySelector('.preset'));
    root
      .querySelector<HTMLButtonElement>('.preset[data-preset="night"]')!
      .click();
    await until(harness);
    expect(
      root
        .querySelector<HTMLElement>('.the-ticket .ticket')!
        .style.getPropertyValue('--paper'),
    ).toBe('#141a33');
    // The preview is the film's: its title, not the sample's.
    expect(
      root.querySelector('.the-ticket [data-field="film"]')?.textContent,
    ).toContain(first!.title);
    button(root, 'Save draft').click();
    await until(
      harness,
      () => root.textContent?.includes('Draft saved') ?? false,
    );
    const saved = (await site.edition()).draft.tickets;
    expect(filmTicket(saved, first!.title)?.design.paper).toBe('#141a33');
    expect(saved.design.paper).not.toBe('#141a33');

    // Back to the default: the film's own ticket goes.
    button(root, 'Back to the default ticket').click();
    await until(harness);
    button(root, 'Save draft').click();
    await until(harness);
    expect((await site.edition()).draft.tickets.films).toEqual([]);
  });

  it('prints its chair tickets with its own design', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { harness, root } = await open('requests');
    tab(root, 'Cinema tickets').click();
    await until(harness);
    const opener = button(root, 'Print chair tickets');
    // The heading is "<film> · <when>": the film is what comes first.
    const heading = opener.closest('section')?.querySelector('h2')?.textContent;
    const title = (await site.screenings()).find((n) =>
      heading?.includes(isolate(n.title)),
    )!.title;
    const e = await site.edition();
    await site.saveDraft({
      ...e.draft,
      tickets: withFilmDesign(e.draft.tickets, title, ticketPreset('night')),
    });
    opener.click();
    await until(harness, () => root.querySelector('.seat') !== null);
    root.querySelector<HTMLButtonElement>('[aria-label="Row A"]')!.click();
    await until(harness);
    button(root, 'Print 10 tickets').click();
    await until(harness, () => root.querySelector('.sheet .ticket') !== null);
    const ticket = root.querySelector<HTMLElement>('.sheet .ticket')!;
    expect(ticket.dataset['font']).toBe('display');
    // One ticket a page, each page the ticket's size.
    expect(root.querySelector('[data-test="page-size"]')?.textContent).toMatch(
      /Each page: \d+ × \d+ mm/,
    );
    expect(print).toHaveBeenCalled();
    print.mockRestore();
  });
});

describe('the website pages’ words', () => {
  /** Every key path of a copy, functions counted as leaves. */
  function keys(o: object, at = ''): string[] {
    return Object.entries(o).flatMap(([k, v]) =>
      v && typeof v === 'object'
        ? keys(v as object, `${at}${k}.`)
        : [`${at}${k}`],
    );
  }

  it('says the same things in every language, none empty', () => {
    const en = keys(WEBSITE_COPY.en).sort();
    for (const copy of Object.values(WEBSITE_COPY)) {
      expect(keys(copy).sort()).toEqual(en);
      for (const [k, v] of Object.entries(copy)) {
        if (typeof v === 'string')
          expect(v.trim().length, k).toBeGreaterThan(0);
      }
    }
  });
});

describe('the ticket designer', () => {
  afterEach(() => localStorage.clear());

  it('starts from a ready-made design, and publishes it', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Tickets').click();
    await until(harness, () => !!root.querySelector('.preset'));
    expect(
      root.querySelector('.the-ticket .ticket')?.getAttribute('data-size'),
    ).toBe('a6');
    const night = root.querySelector<HTMLButtonElement>(
      '.preset[data-preset="night"]',
    );
    night!.click();
    await until(harness);
    const ticket = root.querySelector<HTMLElement>('.the-ticket .ticket')!;
    expect(ticket.style.getPropertyValue('--paper')).toBe('#141a33');
    expect(ticket.dataset['font']).toBe('display');
    button(root, 'Publish').click();
    await until(
      harness,
      () => root.textContent?.includes('Published') ?? false,
    );
    const published = (await site.edition()).draft.tickets.design;
    expect(published.paper).toBe('#141a33');
  });

  it('hides a block and warns when the gate could not read the ticket', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Tickets').click();
    await until(harness, () => !!root.querySelector('.block'));
    const toggle = (field: string) =>
      root.querySelector<HTMLInputElement>(
        `.block[data-field="${field}"] .show input`,
      )!;
    toggle('film').click();
    await until(harness);
    expect(root.querySelector('.the-ticket [data-field="film"]')).toBeNull();
    toggle('qr').click();
    toggle('code').click();
    await until(harness);
    expect(root.querySelector('.problems')?.textContent).toContain(
      'the gate needs one',
    );
    // The page will not publish it, and says where to fix it.
    expect(button(root, 'Publish').disabled).toBe(true);
    expect(
      root.querySelector('#site-problems .ah-fix-list__where')?.textContent,
    ).toBe('Tickets · Every film (the default ticket) · What the ticket shows');
  });

  it('prints black on white, one column, on a receipt roll', async () => {
    const { harness, root } = await open('website');
    tab(root, 'Tickets').click();
    await until(harness, () => !!root.querySelector('.preset'));
    root
      .querySelector<HTMLButtonElement>('.preset[data-preset="night"]')!
      .click();
    await until(harness);
    root
      .querySelector<HTMLButtonElement>('.preset[data-preset="receipt"]')!
      .click();
    await until(harness);
    const ticket = root.querySelector<HTMLElement>('.the-ticket .ticket')!;
    expect(ticket.dataset['size']).toBe('receipt-80');
    expect(ticket.dataset['layout']).toBe('stack');
    expect(ticket.style.getPropertyValue('--paper')).toBe('#ffffff');
    expect(root.textContent).toContain('A receipt printer prints black only');
  });
});

describe('a booking with a time to pay', () => {
  afterEach(() => localStorage.clear());

  it('is marked paid by the team, and can be reminded on WhatsApp', async () => {
    const { harness, root } = await open('requests');
    tab(root, 'Cinema tickets').click();
    await until(harness, () => !!root.querySelector('.ticket'));
    const card = [...root.querySelectorAll<HTMLElement>('.ticket')].find((c) =>
      c.textContent?.includes('Famille Ben Salah'),
    )!;
    expect(card.querySelector('.pay')?.textContent).toContain('To pay by');
    const remind = [...card.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Remind on WhatsApp'),
    );
    expect(remind?.getAttribute('href')).toMatch(
      /^https:\/\/wa\.me\/21620000001/,
    );
    button(card, 'Mark paid').click();
    await until(harness);
    expect(card.querySelector('.pay')?.textContent).toContain('Paid');
    const saved = (await site.bookings()).find((b) => b.code === 'DEMQ4K7P');
    expect(saved?.paidAt).not.toBeNull();
  });
});

describe('the ticket designer’s words', () => {
  function keys(o: object, at = ''): string[] {
    return Object.entries(o).flatMap(([k, v]) =>
      v && typeof v === 'object'
        ? keys(v as object, `${at}${k}.`)
        : [`${at}${k}`],
    );
  }
  it('says the same things in every language', () => {
    const en = keys(TICKET_COPY.en).sort();
    for (const copy of Object.values(TICKET_COPY)) {
      expect(keys(copy).sort()).toEqual(en);
    }
  });
});
