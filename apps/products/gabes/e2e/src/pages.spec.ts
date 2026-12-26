import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo, test } from '@playwright/test';
import {
  drawTilesHere,
  OPS,
  publishOpenDay,
  SITE,
  watchErrors,
} from './support';

/**
 * Every page of both apps, on a phone, a tablet and a desktop, in the
 * languages people read them in: nothing wider than the screen, no text cut
 * off or spilling out of its box, buttons big enough to tap, every control
 * named, and the WCAG 2.2 AA checks. With `GABES_PAGES_OUT=<dir>` each page
 * also leaves a full-page picture and what was found, for a report.
 */

type Kind = 'wide' | 'cut' | 'spills' | 'small' | 'unstyled';

interface Finding {
  readonly kind: Kind;
  readonly what: string;
}

interface Measured {
  readonly findings: readonly Finding[];
  /** Big sections that don't fold, for the report: not a failure. */
  readonly long: readonly string[];
}

/** What's measured in the page; self-contained, it runs in the browser. */
function measure(touch: boolean): Measured {
  const findings: Finding[] = [];
  const long: string[] = [];
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;

  const shown = (el: Element): boolean =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !el.closest('[inert], [aria-hidden="true"]');
  const name = (el: Element): string => {
    const cls = [...el.classList]
      .filter((c) => !c.startsWith('ng-'))
      .slice(0, 2)
      .map((c) => `.${c}`)
      .join('');
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    const label = el.getAttribute('aria-label');
    return `${el.tagName.toLowerCase()}${cls} "${(label ?? text).slice(0, 48)}"`;
  };
  const clips = (o: string) => o !== 'visible';
  const ownText = (el: Element) =>
    [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
    );
  const all = [...document.body.querySelectorAll('*')].filter(
    (el) => !(el instanceof SVGElement) || el instanceof SVGSVGElement,
  );

  // Wider than the screen, and nothing between it and the page clips it.
  const wide = new Set<Element>();
  for (const el of all) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || (r.right <= vw + 1 && r.left >= -1)) continue;
    let held = false;
    for (let a = el.parentElement; a && a !== document.body;) {
      const s = getComputedStyle(a);
      if (clips(s.overflowX) || s.position === 'fixed') {
        held = true;
        break;
      }
      a = a.parentElement;
    }
    if (!held && getComputedStyle(el).position !== 'fixed') wide.add(el);
  }
  for (const el of wide) {
    if (el.parentElement && wide.has(el.parentElement)) continue;
    const r = el.getBoundingClientRect();
    findings.push({
      kind: 'wide',
      what: `${name(el)} ${Math.round(r.left)}..${Math.round(r.right)} of ${vw}`,
    });
  }

  // Text cut off by its own box, or spilling out of a button or a label.
  const boxed =
    'button, a, label, [role="tab"], [role="button"], .ah-button, .chip, .tag, th, h1, h2, h3, h4, legend, summary, dt';
  for (const el of all) {
    if (!ownText(el) || !shown(el)) continue;
    const s = getComputedStyle(el);
    if (s.display === 'inline' || s.display === 'contents') continue;
    if (el.closest('ah-truncated-text, [data-may-cut], code, pre')) continue;
    // Text for screen readers only, held in a 1 px box on purpose.
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || s.clipPath !== 'none') continue;
    if (/rect\(/.test(s.clip)) continue;
    const overX = el.scrollWidth - el.clientWidth > 1;
    const overY = el.scrollHeight - el.clientHeight > 1;
    const scrolls = /auto|scroll/;
    if (
      (overX && clips(s.overflowX) && !scrolls.test(s.overflowX)) ||
      (overY && clips(s.overflowY) && !scrolls.test(s.overflowY))
    ) {
      findings.push({ kind: 'cut', what: name(el) });
    } else if (overX && el.matches(boxed) && !clips(s.overflowX)) {
      findings.push({ kind: 'spills', what: name(el) });
    }
  }

  // Too small to tap on a touch screen (WCAG 2.2 asks 24 px; the design
  // system's buttons are 36 and 44).
  if (touch) {
    const targets =
      'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"]';
    for (const el of document.body.querySelectorAll(targets)) {
      if (!shown(el)) continue;
      const s = getComputedStyle(el);
      // A link in a sentence is read, then tapped: the text is its size.
      if (
        s.display === 'inline' &&
        el.closest('p, li, dd, td, small, span, figcaption, caption')
      )
        continue;
      let box = el.getBoundingClientRect();
      if (el.matches('input[type="checkbox"], input[type="radio"]')) {
        const label =
          el.closest('label') ??
          document.querySelector(`label[for="${el.id}"]`);
        if (label) box = label.getBoundingClientRect();
      }
      if (box.width <= 2 || box.height <= 2) continue; // drawn by its label
      // A shortcut with a full-size control beside it (WCAG 2.5.8 allows).
      if (el.closest('[data-equivalent]')) continue;
      // A dense map (a cinema's seats) keeps WCAG 2.5.8's own 24 px.
      const least = el.closest('[data-dense]') ? 24 : 32;
      if (Math.min(box.width, box.height) < least) {
        findings.push({
          kind: 'small',
          what: `${name(el)} ${Math.round(box.width)}x${Math.round(box.height)}`,
        });
      }
    }
  }

  // A button the browser drew: no style of ours reached it.
  for (const el of document.body.querySelectorAll('button')) {
    if (!shown(el)) continue;
    const s = getComputedStyle(el);
    if (
      s.borderTopStyle === 'outset' ||
      s.backgroundColor === 'rgb(239, 239, 239)'
    ) {
      findings.push({ kind: 'unstyled', what: name(el) });
    }
  }

  // Sections taller than a screen and a half that can't be folded: from
  // a heading to the next one, or to the end of what holds it, less the
  // parts of it that fold.
  const heads = [...document.body.querySelectorAll('h1, h2')].filter(shown);
  heads.forEach((h, i) => {
    if (h.tagName !== 'H2') return;
    if (h.closest('details, ah-fold-section, ah-accordion-item, [data-folds]'))
      return;
    const top = h.getBoundingClientRect().top;
    const holder = h.closest('section, article, main, dialog') ?? document.body;
    const next = heads[i + 1];
    const end =
      next && holder.contains(next)
        ? next.getBoundingClientRect().top
        : holder.getBoundingClientRect().bottom;
    // What folds inside it doesn't count: those parts can be put away.
    let folded = 0;
    for (const f of document.body.querySelectorAll(
      'ah-fold-section, details, ah-accordion-item',
    )) {
      if (!shown(f) || f.parentElement?.closest('ah-fold-section, details'))
        continue;
      const r = f.getBoundingClientRect();
      if (r.top >= top && r.top < end) folded += r.height;
    }
    const height = end - top - folded;
    if (height > vh * 1.5) long.push(`${name(h)} ${Math.round(height)}px`);
  });

  return { findings, long };
}

/**
 * What someone meets when a page of the team app opens (ADR-0052), before
 * they scroll or tap. Self-contained too.
 */
function atFirst(menu: number) {
  // What is open over the page is what they look at.
  const main =
    document.querySelector('dialog[open]') ??
    document.querySelector('.frame .page') ??
    document.querySelector('main');
  if (!main) throw new Error('No page');
  const vh = window.innerHeight - (main.matches('dialog') ? 0 : menu);
  const inView = (el: Element) => {
    const r = el.getBoundingClientRect();
    return (
      r.width > 1 &&
      r.height > 1 &&
      r.top < vh - 8 &&
      r.bottom > 0 &&
      el.checkVisibility({ visibilityProperty: true })
    );
  };
  const text = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  let words = 0;
  while (text.nextNode()) {
    const said = text.currentNode.nodeValue?.trim();
    const el = text.currentNode.parentElement;
    // The words drawn on a sign are its picture, not the page's.
    if (said && el && !el.closest('svg, [data-drawing]') && inView(el))
      words += said.split(/\s+/).length;
  }
  const main1 = [...main.querySelectorAll('.ah-button--primary')]
    .filter(inView)
    .map((b) => (b.textContent ?? '').replace(/\s+/g, ' ').trim());
  return {
    words,
    /** The buttons that stand out: the same one on several cards is one. */
    mainButtons: [...new Set(main1)],
    controls: [
      ...main.querySelectorAll('a[href], button, input, select, summary'),
    ].filter(inView).length,
    screens: main.getBoundingClientRect().height / vh,
    /** A bar with Save in it that would scroll away. */
    looseSaves: [...main.querySelectorAll('.save-bar, .savebar')]
      .filter((b) => b.checkVisibility())
      .filter((b) => !/sticky|fixed/.test(getComputedStyle(b).position))
      .map((b) => b.className),
  };
}

/**
 * The rules every page keeps on a phone: few enough words to take in,
 * something to do without scrolling, one thing that stands out, Save in
 * view, and no page longer than seven screens.
 */
const AT_FIRST = { words: 170, mainButtons: 1, screens: 7 };

async function checkFirst(page: Page, info: TestInfo) {
  if (info.project.name !== 'phone') return;
  const menu = page.locator('nav.bottom');
  const height = (await menu.isVisible())
    ? ((await menu.boundingBox())?.height ?? 0)
    : 0;
  // The title comes first and what the page reads a moment later: measured
  // once there is something to do, or after ten seconds if there never is.
  let first = await page.evaluate(atFirst, height);
  for (let i = 0; first.controls === 0 && i < 100; i++) {
    await page.waitForTimeout(100);
    first = await page.evaluate(atFirst, height);
  }
  const on = `on ${page.url()}`;
  expect
    .soft(first.words, `words in the first screen ${on}`)
    .toBeLessThanOrEqual(AT_FIRST.words);
  expect
    .soft(first.controls, `something to do in the first screen ${on}`)
    .toBeGreaterThan(0);
  expect
    .soft(
      first.mainButtons.slice(AT_FIRST.mainButtons),
      `more than one main button ${on}: ${first.mainButtons.join(', ')}`,
    )
    .toEqual([]);
  expect
    .soft(first.screens, `screens long ${on}`)
    .toBeLessThanOrEqual(AT_FIRST.screens);
  expect.soft(first.looseSaves, `Save scrolls away ${on}`).toEqual([]);
}

/**
 * Boxes side by side that don't line up: one starts lower than the other, or
 * is taller. A note under one of them, or a label on two lines, does it when
 * their row isn't an `.ah-field-row`. Self-contained too.
 */
function uneven(): string[] {
  const shown = (el: Element) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !el.closest('[inert], [aria-hidden="true"]');
  const scope = document.querySelector('dialog[open]') ?? document.body;
  const boxes = [
    ...scope.querySelectorAll(
      'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"]), select, textarea, [role="combobox"]',
    ),
  ].filter((el) => {
    const r = el.getBoundingClientRect();
    return shown(el) && r.width > 40 && r.height > 20;
  });
  /** What someone sees as the box: its own line, or the one around it. */
  const frame = (el: Element): Element => {
    let at: Element | null = el;
    for (let n = 0; at && n < 4; n++, at = at.parentElement) {
      const s = getComputedStyle(at);
      if (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none') {
        return at;
      }
    }
    return el;
  };
  /** Laid out next to each other: the nearest thing around both is a row. */
  const together = (a: Element, b: Element): boolean => {
    let up = a.parentElement;
    for (let n = 0; up && n < 5; n++, up = up.parentElement) {
      if (up.contains(b)) return /grid|flex/.test(getComputedStyle(up).display);
    }
    return false;
  };
  const called = (el: Element) =>
    el.id || el.getAttribute('name') || el.getAttribute('aria-label') || '?';
  const out: string[] = [];
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1)) {
      const [one, two] = [frame(a), frame(b)];
      if (one === two) continue;
      const p = one.getBoundingClientRect();
      const q = two.getBoundingClientRect();
      const beside = p.right <= q.left + 1 || q.right <= p.left + 1;
      const shared = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (!beside || shared < Math.min(p.height, q.height) * 0.3) continue;
      if (!together(a, b)) continue;
      const lower = Math.abs(p.top - q.top);
      const taller = a.matches('textarea') || b.matches('textarea');
      const higher = taller ? 0 : Math.abs(p.height - q.height);
      if (lower > 1.5 || higher > 1.5) {
        out.push(
          `${called(a)} / ${called(b)}: ${lower.toFixed(1)} px lower, ${higher.toFixed(1)} px taller`,
        );
      }
    }
  });
  for (const f of scope.querySelectorAll(
    '.ah-field-row > .field, .ah-field-row > .ah-field-host > .field, .ah-field-row > ah-number-field',
  )) {
    // A box wider than its column runs into the next one.
    const column = f.getBoundingClientRect();
    for (const part of [...f.children].filter(shown)) {
      const r = part.getBoundingClientRect();
      const past = Math.max(r.right - column.right, column.left - r.left);
      if (past > 1)
        out.push(`${called(part)} is ${past.toFixed(0)} px too wide`);
    }
    // A row's fields share six lines: a seventh would fall on the last one.
    const lines = [...f.children].filter(shown).length;
    if (lines > 6) out.push(`${lines} lines in a field of a row`);
  }
  return out;
}

/**
 * Every box on the page lines up with those beside it: as it opens, with all
 * that folds open, then with each form sent empty and saying what is missing.
 */
async function checkFields(page: Page) {
  const look = async (when: string) =>
    expect
      .soft(await page.evaluate(uneven), `boxes ${when} on ${page.url()}`)
      .toEqual([]);
  await look('as it opens');
  await page.evaluate(async () => {
    // What a fold holds may fold too.
    for (let i = 0; i < 3; i++) {
      document
        .querySelectorAll('details:not([open])')
        .forEach((d) => d.setAttribute('open', ''));
      document
        .querySelectorAll<HTMLElement>('.ah-fold-toggle[aria-expanded="false"]')
        .forEach((b) => b.click());
      await new Promise((done) => setTimeout(done, 80));
    }
  });
  await look('with everything open');
  const sent = await page.evaluate(async () => {
    const forms = [
      ...document.querySelectorAll<HTMLFormElement>('main form, dialog form'),
    ].filter((f) => f.checkVisibility() && f.getAttribute('role') !== 'search');
    for (const f of forms) {
      f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }
    await new Promise((done) => setTimeout(done, 150));
    return forms.length;
  });
  if (sent) await look('with what is missing said');
}

/**
 * The app's frame around a page: nothing against the screen's edge and, from
 * a tablet up, the side menu's line down to the bottom of the window and the
 * menu right under the header, never behind it, however far down the page is.
 */
async function checkFrame(page: Page, info: TestInfo) {
  const on = `on ${page.url()}`;
  // The title on screen now: a page that reads something may replace it.
  await expect
    .configure({ soft: true })
    .poll(
      () =>
        page.evaluate(() => {
          const r = document.querySelector('h1')?.getBoundingClientRect();
          return r
            ? Math.min(r.left, document.documentElement.clientWidth - r.right)
            : 0;
        }),
      { message: `the title against the edge ${on}` },
    )
    .toBeGreaterThan(7);
  if (info.project.name === 'phone') return;

  const at = () =>
    page.evaluate(() => {
      const box = (s: string) =>
        document.querySelector(s)?.getBoundingClientRect();
      return {
        under: (box('nav.rail')?.top ?? -1) - (box('header')?.bottom ?? 0),
        left: window.innerHeight - (box('.frame')?.bottom ?? 0),
        down: window.scrollY,
      };
    });
  const top = await at();
  expect.soft(top.left, `room under the menu's line ${on}`).toBeLessThan(1);
  await page.evaluate(() => window.scrollTo(0, 400));
  const scrolled = await at();
  expect
    .soft(scrolled.under, `the menu behind the header ${on}`)
    .toBeGreaterThan(-1);
  // Past the demo's banner, it sticks right under the header.
  if (scrolled.down > 100) {
    expect.soft(scrolled.under, `a gap over the menu ${on}`).toBeLessThan(1);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

/** A page, and how to reach it from the address it starts at. */
interface Visit {
  readonly path: string;
  /** Make one first (the demo starts with none): its form, or a tap. */
  readonly make?: 'tap' | 'form';
  /** Tapped once the page is open: what opens a form in it. */
  readonly tap?: string;
  /** Tapped in that form after its first glance: what adds a row to it. */
  readonly also?: string;
  /** Then follow the first link like each of these, in turn. */
  readonly pick?: readonly RegExp[];
}

async function open(page: Page, base: string, visit: Visit) {
  await page.goto(`${base}${visit.path}`);
  const h1 = page.locator('h1').first();
  await expect(h1).toBeVisible();
  if (visit.make) {
    const before = page.url();
    await page.locator('main button.ah-button--primary').first().click();
    if (visit.make === 'form') {
      const form = page.locator('form:visible').first();
      await form.locator('input[type="text"]').first().fill('T1');
      await form.locator('button[type="submit"]').click();
      await expect(form).toBeHidden();
    }
    // Made: its page opens.
    if (!visit.pick) await expect(page).not.toHaveURL(before);
    await expect(h1).toBeVisible();
  }
  if (visit.tap) {
    await page.locator(visit.tap).first().click();
    await expect(
      page.locator('main form, dialog[open] :is(form, .kinds)').first(),
    ).toBeVisible();
  }
  for (const pick of visit.pick ?? []) {
    // There already (a new one opens by itself), or a link to it shows.
    let href: string | undefined;
    await expect
      .poll(
        async () => {
          if (pick.test(new URL(page.url()).pathname)) return 'here';
          const hrefs = await page
            .locator('a[href]')
            .evaluateAll((all) => all.map((a) => a.getAttribute('href') ?? ''));
          href = hrefs.find((h) => pick.test(h));
          return href ? 'link' : 'none';
        },
        { message: `a link like ${pick} on ${page.url()}` },
      )
      .not.toBe('none');
    if (href && !pick.test(new URL(page.url()).pathname)) {
      await page.goto(new URL(href, page.url()).href);
    }
    await expect(h1).toBeVisible();
  }
}

async function check(page: Page, info: TestInfo, slug: string) {
  const touch = info.project.name !== 'desktop';
  // Entrance animations run to their end, as a visitor sees the page.
  await page.evaluate(async () => {
    for (const a of document.getAnimations()) {
      if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish();
    }
    await document.fonts.ready;
  });
  const measured = await page.evaluate(measure, touch);
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = axe.violations.map(
    (v) =>
      `${v.id}: ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(' | ')}`,
  );
  const why = axe.violations.map(
    (v) => `${v.id}: ${v.nodes[0]?.failureSummary ?? ''}`,
  );

  const out = process.env['GABES_PAGES_OUT'];
  if (out) {
    const file = `${out}/${info.project.name}/${slug}`;
    mkdirSync(dirname(file), { recursive: true });
    await page.screenshot({ path: `${file}.png`, fullPage: true });
    writeFileSync(
      `${file}.json`,
      JSON.stringify(
        { url: page.url(), ...measured, violations, why },
        null,
        2,
      ),
    );
  }

  for (const kind of ['wide', 'cut', 'spills', 'small', 'unstyled'] as const) {
    expect
      .soft(
        measured.findings.filter((f) => f.kind === kind).map((f) => f.what),
        `${kind} on ${page.url()}`,
      )
      .toEqual([]);
  }
  expect.soft(violations, `axe on ${page.url()}`).toEqual([]);
}

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = watchErrors(page);
});
test.afterEach(() => {
  expect(errors, 'errors in the browser').toEqual([]);
});

/** The team app's pages (docs/gabes-adventure/pages-map.md). */
const TEAM: readonly Visit[] = [
  { path: '/today' },
  { path: '/visitors' },
  { path: '/today/tasks' },
  {
    path: '/today/tasks',
    tap: 'main button.ah-button--primary',
    also: '#task-add-need',
  },
  { path: '/today/teammates' },
  { path: '/today/teammates', tap: 'main .people .ah-button--secondary' },
  { path: '/today/diary' },
  { path: '/tour' },
  { path: '/site' },
  { path: '/site/plan' },
  { path: '/site/park-3d' },
  { path: '/site/elements' },
  {
    path: '/site/elements',
    make: 'form',
    pick: [/^\/site\/elements\/[^/]+\/file/],
  },
  { path: '/site/palms' },
  { path: '/site/palms', make: 'form' },
  { path: '/site/tests' },
  { path: '/site/walls' },
  { path: '/site/walls', make: 'tap' },
  { path: '/site/paintball' },
  { path: '/site/paintball', make: 'tap' },
  { path: '/site/houses' },
  { path: '/site/houses', make: 'tap' },
  { path: '/site/signs' },
  { path: '/site/signs', pick: [/^\/site\/signs\/new\//] },
  { path: '/site/signs', pick: [/^\/site\/signs\/sets\//] },
  { path: '/guides' },
  { path: '/guides/build' },
  { path: '/guides/howto' },
  { path: '/guides/howto?tab=build' },
  { path: '/guides/howto/movie-night' },
  { path: '/guides/safety' },
  { path: '/guides/safety', pick: [/^\/guides\/safety\/[^/?]+$/] },
  {
    path: '/guides/safety',
    pick: [/^\/guides\/safety\/[^/?]+$/, /^\/guides\/do\//],
  },
  { path: '/guides/knots' },
  { path: '/guides/knots', pick: [/^\/guides\/knots\/[^/?]+$/] },
  { path: '/guides/library' },
  { path: '/guides/library', tap: 'main button.ah-button--primary' },
  { path: '/guides/library', pick: [/^\/guides\/library\/[^/?]+$/] },
  { path: '/tools' },
  { path: '/tools/calc' },
  { path: '/tools/measure' },
  { path: '/tools/stock' },
  { path: '/tools/weather' },
  { path: '/website' },
  { path: '/website?tab=theme' },
  { path: '/website?tab=layout' },
  { path: '/website?tab=texts' },
  { path: '/website?tab=activities' },
  { path: '/website?tab=offers' },
  { path: '/website?tab=events' },
  { path: '/website?tab=faq' },
  { path: '/website?tab=contact' },
  { path: '/website?tab=cinema' },
  { path: '/website?tab=tickets' },
  { path: '/requests' },
  { path: '/requests?view=bookings&find=DEMG7TQ2' },
  { path: '/screenings' },
  { path: '/screenings?new=2027-01-10' },
  { path: '/screenings/demo-screening-1' },
  { path: '/screenings/demo-screening-2?edit=1' },
  { path: '/gate' },
  { path: '/gate/demo-screening-1' },
  { path: '/camps' },
  { path: '/camps?tab=site' },
  { path: '/camps?new=2027-01-10' },
  { path: '/camps/demo-camp-1' },
  { path: '/camps/demo-camp-2' },
  { path: '/courses' },
  { path: '/courses?new=2027-06-01' },
  { path: '/courses?tab=courses' },
  { path: '/courses/course/new' },
  { path: '/courses/course/demo-course-1' },
  { path: '/courses/demo-session-0' },
  { path: '/courses/demo-session-1' },
  { path: '/courses/demo-session-4' },
  { path: '/calendar' },
  { path: '/calendar?view=week' },
  { path: '/calendar?view=list' },
  { path: '/calendar?open=add' },
  { path: '/calendar?open=visit' },
  { path: '/calendar?open=event' },
  { path: '/calendar?open=film:demo-screening-1' },
  { path: '/notifications' },
  { path: '/team' },
  { path: '/team', tap: 'main button.ah-button--primary' },
  { path: '/team/log' },
  { path: '/team/resources' },
  { path: '/account/password' },
];

/** A file name for a visit: its address, and where it went from there. */
const slugOf = (v: Visit) =>
  [
    v.path,
    v.make ? 'new' : '',
    v.tap ? 'open' : '',
    ...(v.pick ?? []).map((r) => r.source.replace(/\W+/g, '')),
  ]
    .filter(Boolean)
    .join('-')
    .replace(/^\//, '')
    .replace(/[^\w-]+/g, '_') || 'home';

const titleOf = (v: Visit) =>
  [
    v.path,
    v.make && `(${v.make} a new one)`,
    v.tap && '(its form open)',
    ...(v.pick ?? []).map((r) => `→ ${r.source}`),
  ]
    .filter(Boolean)
    .join(' ');

for (const lang of ['fr', 'ar'] as const) {
  test.describe(`the team app, page by page (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await drawTilesHere(page);
      await page.addInitScript((l) => {
        localStorage.setItem('preferred_language', l);
        // The tour's invitation answered: each page as it is used after.
        localStorage.setItem(
          'gabes.wizard',
          JSON.stringify({ version: 1, done: [], answered: true }),
        );
      }, lang);
    });
    for (const visit of TEAM) {
      test(`${titleOf(visit)}`, async ({ page }, info) => {
        await open(page, OPS, visit);
        await checkFirst(page, info);
        await checkFrame(page, info);
        if (visit.also) await page.locator(visit.also).first().click();
        await check(page, info, `team-${lang}/${slugOf(visit)}`);
        await checkFields(page);
      });
    }
  });
}

/** The open day's sign-up, which the demo has only once one is published. */
for (const lang of ['fr', 'ar'] as const) {
  test(`the open day's sign-up form (${lang})`, async ({ page }, info) => {
    await publishOpenDay(page);
    await open(page, SITE, { path: `/${lang}/portes-ouvertes` });
    await expect(page.locator('main form')).toBeVisible();
    await check(page, info, `site-${lang}/open-day-form`);
    await checkFields(page);
    // What is missing is said in red, not in the grey of a note.
    const colour = (q: string) =>
      page
        .locator(q)
        .first()
        .evaluate((e) => getComputedStyle(e).color);
    expect(await colour('.field .error-text')).not.toBe(
      await colour('.field small:not(.error-text)'),
    );
  });
}

/** The side menu folded to its icons, on the shortest page there is. */
test('the side menu, folded to its icons', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'a phone has the bottom bar');
  await page.addInitScript(() => {
    localStorage.setItem('preferred_language', 'ar');
    localStorage.setItem('gabes-menu-narrow', '1');
    localStorage.setItem(
      'gabes.wizard',
      JSON.stringify({ version: 1, done: [], answered: true }),
    );
  });
  await open(page, OPS, { path: '/notifications' });
  await expect(page.locator('nav.rail.narrow')).toBeVisible();
  await checkFrame(page, info);
  await check(page, info, 'team-ar/notifications-folded');
});

/** What opens over a page: the search, and the page's help. */
for (const lang of ['fr', 'ar'] as const) {
  test(`the search and the help, over a page (${lang})`, async ({
    page,
  }, info) => {
    await page.addInitScript((l) => {
      localStorage.setItem('preferred_language', l);
      localStorage.setItem(
        'gabes.wizard',
        JSON.stringify({ version: 1, done: [], answered: true }),
      );
    }, lang);
    await open(page, OPS, { path: '/today' });
    await page.locator('[data-tour="shell-search"]').click();
    const box = page.locator('#quick-search');
    await expect(box).toBeFocused();
    await expect(page.locator('a.hit').first()).toBeVisible();
    await check(page, info, `team-${lang}/search`);
    await box.fill('dem');
    await expect(page.locator('a.hit .code').first()).toBeVisible();
    await check(page, info, `team-${lang}/search-found`);
    // Once empties the box, as in any search box; again closes it.
    await page.keyboard.press('Escape');
    await expect(box).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(box).toBeHidden();

    await page.locator('[data-tour="shell-help"]').click();
    await expect(page.locator('ga-page-help ol li')).toHaveCount(3);
    await check(page, info, `team-${lang}/help`);
  });
}

/** The website's pages, in each of its languages. */
const SITE_PAGES: Readonly<Record<'fr' | 'ar' | 'en', readonly string[]>> = {
  fr: [
    '',
    '/activites',
    '/activites/escalade',
    '/activites/camping',
    '/cinema',
    '/cinema/places?s=demo-night-1',
    '/reserver',
    '/infos-pratiques',
    '/suivi',
    '/billet',
    '/portes-ouvertes',
    '/team-building',
    '/formations',
    '/formations?c=demo-premiers-secours',
    '/formations?c=demo-travail-en-hauteur',
    '/nulle-part',
  ],
  ar: [
    '',
    '/activites',
    '/activites/escalade',
    '/activites/camping',
    '/cinema',
    '/cinema/places?s=demo-night-1',
    '/reserver',
    '/infos-pratiques',
    '/suivi',
    '/portes-ouvertes',
    '/formations',
    '/formations?c=demo-premiers-secours',
  ],
  en: [
    '',
    '/activities',
    '/cinema',
    '/book',
    '/visit',
    '/check',
    '/open-day',
    '/courses',
    '/courses?c=demo-premiers-secours',
  ],
};

for (const lang of ['fr', 'ar', 'en'] as const) {
  test.describe(`the website, page by page (${lang})`, () => {
    for (const path of SITE_PAGES[lang]) {
      test(`/${lang}${path}`, async ({ page }, info) => {
        // The page for an address that doesn't exist answers 404, and the
        // browser logs that: it is what the page is for.
        await open(page, SITE, { path: `/${lang}${path}` });
        if (path === '/nulle-part') errors.length = 0;
        await check(page, info, `site-${lang}/${slugOf({ path })}`);
        await checkFields(page);
      });
    }
  });
}
