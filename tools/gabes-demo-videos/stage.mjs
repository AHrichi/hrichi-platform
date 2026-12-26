// Films the two demo apps: moves the pointer, clicks and types as a person
// would, keeps every picture the browser draws, and writes down when each
// thing happened. compose.mjs turns that into the finished video.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** What each kind of screen is, in CSS pixels. Filmed at twice that. */
export const SCREENS = {
  desktop: { width: 1280, height: 720, isMobile: false },
  phone: { width: 390, height: 844, isMobile: true },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Moves the browser's clock, so "tonight" and the season are the script's. */
function shiftClock(offset) {
  const Real = Date;
  class Shifted extends Real {
    constructor(...a) {
      if (a.length === 0) super(Real.now() + offset);
      else super(...a);
    }
    static now() {
      return Real.now() + offset;
    }
  }
  globalThis.Date = Shifted;
}

/**
 * The next references the page makes, in order (`DEMG7TQ2`…): a booking made
 * on the site then carries the code the team app's demo park already has.
 */
function nextCodes({ codes, alphabet }) {
  const real = crypto.getRandomValues.bind(crypto);
  const left = [...codes];
  crypto.getRandomValues = (a) => {
    if (a instanceof Uint8Array && a.length === 8 && left.length) {
      a.set([...left.shift()].map((c) => alphabet.indexOf(c)));
      return a;
    }
    return real(a);
  };
}

export class Stage {
  /**
   * @param browser Chromium started with --force-device-scale-factor=2
   * @param dir where the pictures go
   * @param clips the narration: id → { seconds }
   * @param dry no waiting and no film: a picture after each line instead
   */
  constructor({ browser, dir, clips, dry }) {
    Object.assign(this, { browser, dir, clips, dry });
    this.pages = new Map();
    this.on = null;
    this.errors = [];
    this.shots = 0;
    this.film = {
      cards: [],
      scenes: [],
      pages: {},
      captions: [],
      audio: [],
    };
    // Wall clock → the video's own time: cuts stop it, skips jump it.
    // It only starts with the first card: opening the apps isn't filmed.
    this.anchors = [{ wall: Date.now() / 1000, out: 0, rate: 0 }];
  }

  // ------------------------------------------------------------ time
  outAt(wall) {
    let a = this.anchors[0];
    for (const x of this.anchors) {
      if (x.wall > wall) break;
      a = x;
    }
    return a.out + Math.max(0, wall - a.wall) * a.rate;
  }
  now() {
    return this.outAt(Date.now() / 1000);
  }
  /** What happens in here is not in the video: loading, setting up. */
  async cut(fn) {
    const wall = Date.now() / 1000;
    const outer = this.anchors.at(-1).rate;
    this.anchors.push({ wall, out: this.outAt(wall), rate: 0 });
    try {
      return await fn();
    } finally {
      const end = Date.now() / 1000;
      this.anchors.push({ wall: end, out: this.outAt(end), rate: outer });
    }
  }
  /** Lets the video run on without waiting: nothing moves on screen. */
  skip(seconds) {
    const wall = Date.now() / 1000;
    this.anchors.push({ wall, out: this.outAt(wall) + seconds, rate: 1 });
  }
  async hold(seconds) {
    if (this.dry) return;
    const live = this.on?.live ?? false;
    if (live) return void (await sleep(seconds * 1000));
    const settle = Math.min(seconds, 0.35);
    await sleep(settle * 1000);
    if (seconds > settle) this.skip(seconds - settle);
  }

  // ----------------------------------------------------------- pages
  /** Opens an app out of sight. `show` puts it on screen. */
  open(name, o) {
    return this.cut(() => this.ready(name, o));
  }
  async ready(name, o) {
    const { width, height, isMobile } = SCREENS[o.screen];
    const context = await this.browser.newContext({
      viewport: { width, height },
      isMobile,
      hasTouch: isMobile,
      locale: o.locale ?? 'en-GB',
      timezoneId: 'Africa/Tunis',
      serviceWorkers: 'block',
      reducedMotion: 'no-preference',
    });
    if (o.clock) {
      await context.addInitScript(shiftClock, o.clock - Date.now());
    }
    if (o.codes) {
      await context.addInitScript(nextCodes, {
        codes: o.codes,
        alphabet: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
      });
    }
    await context.addInitScript((kept) => {
      // Only the first page of a visit: what the visitor does is kept.
      if (sessionStorage.getItem('demo-video')) return;
      sessionStorage.setItem('demo-video', '1');
      for (const [k, v] of Object.entries(kept)) localStorage.setItem(k, v);
    }, o.storage ?? {});
    if (o.script) await context.addInitScript(o.script, o.scriptArg);
    if (o.css) {
      await context.addInitScript((css) => {
        addEventListener('DOMContentLoaded', () => {
          const s = document.createElement('style');
          s.textContent = css;
          document.head.append(s);
        });
      }, o.css);
    }
    const page = await context.newPage();
    page.setDefaultTimeout(this.dry ? 5000 : 15_000);
    page.on('pageerror', (e) => this.errors.push(`${name}: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') this.errors.push(`${name}: ${m.text()}`);
    });
    const cdp = await context.newCDPSession(page);
    const dir = join(this.dir, 'frames', name);
    mkdirSync(dir, { recursive: true });
    const p = {
      name,
      page,
      cdp,
      // Something always moves on the site (its sky): it is filmed as it is.
      live: o.live ?? false,
      at: { x: width * 0.62, y: height * 0.55 },
      cam: { x: 0, y: 0, w: width, h: height },
      film: {
        screen: o.screen,
        width,
        height,
        tag: o.tag,
        frames: [],
        moves: [],
        taps: [],
        cams: [],
        marks: [],
      },
    };
    this.film.pages[name] = p.film;
    let last = 0;
    cdp.on('Page.screencastFrame', (e) => {
      cdp
        .send('Page.screencastFrameAck', { sessionId: e.sessionId })
        .catch(() => undefined);
      const wall = e.metadata.timestamp;
      // Thirty pictures a second at most: that is what the video has.
      if (wall - last < 1 / 40) p.late = { wall, data: e.data };
      else {
        this.keep(p, wall, e.data);
        last = wall;
        p.late = null;
      }
    });
    this.pages.set(name, p);
    if (o.url) await this.load(name, o.url);
    return page;
  }
  keep(p, wall, data) {
    const file = `${p.film.frames.length}.jpg`;
    writeFileSync(
      join(this.dir, 'frames', p.name, file),
      Buffer.from(data, 'base64'),
    );
    p.film.frames.push({ wall, file });
  }
  goto(name, url) {
    return this.cut(() => this.load(name, url));
  }
  async load(name, url) {
    const { page } = this.pages.get(name);
    await page.goto(url);
    await page.locator('h1').first().waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await sleep(500);
  }
  /** Changes what is on screen, with a short fade. */
  async show(name) {
    if (this.on?.name === name) return;
    await this.cut(async () => {
      await this.stopFilm();
      this.on = this.pages.get(name);
      if (this.dry) return;
      const { width, height } = this.on.film;
      const before = this.on.film.frames.length;
      await this.on.cdp.send('Page.startScreencast', {
        format: 'jpeg',
        quality: 90,
        maxWidth: width * 2,
        maxHeight: height * 2,
        everyNthFrame: 1,
      });
      for (let i = 0; i < 60 && this.on.film.frames.length === before; i++)
        await sleep(25);
    });
    this.film.scenes.push({ t: this.now(), page: name });
  }
  async stopFilm() {
    const p = this.on;
    if (!p || this.dry) return;
    await p.cdp.send('Page.stopScreencast');
    if (p.late) this.keep(p, p.late.wall, p.late.data);
    p.late = null;
  }
  get page() {
    return this.on.page;
  }

  // ----------------------------------------------------------- words
  /** A full-screen card (the title, the end), read aloud. */
  card(card, id, extra = 0.9) {
    const t0 = this.now();
    const seconds = (this.clips[id]?.seconds ?? 2) + extra;
    if (this.clips[id]) this.film.audio.push({ t: t0 + 0.45, id });
    this.film.cards.push({ ...card, t0, t1: t0 + seconds });
    this.skip(seconds);
  }
  /** One line: shown and read aloud while `act` happens on screen. */
  async say(id, act) {
    const t0 = this.now();
    const clip = this.clips[id];
    if (!clip) throw new Error(`No words for "${id}"`);
    const caption = { t0, t1: t0, id };
    this.film.captions.push(caption);
    this.film.audio.push({ t: t0 + 0.2, id });
    if (act) await act();
    await this.hold(Math.max(0.25, t0 + 0.2 + clip.seconds + 0.4 - this.now()));
    this.unmark();
    caption.t1 = this.now();
    if (this.dry) {
      const n = String(++this.shots).padStart(2, '0');
      await this.page.screenshot({
        path: join(this.dir, `${n}-${id.split('.').pop()}.png`),
        scale: 'css',
      });
    }
  }

  // --------------------------------------------------------- actions
  /** Brings a thing into view, as a hand on the wheel would. */
  async see(target, { block = 'center', force = false } = {}) {
    const loc = this.of(target);
    await loc.waitFor({ state: 'visible' });
    const { height } = this.on.film;
    const box = await loc.boundingBox();
    const top = this.on.film.screen === 'phone' ? 80 : 90;
    const inView = box && box.y >= top && box.y + box.height <= height - 60;
    if (inView && !force) return loc;
    await loc.evaluate(
      (el, { block, dry }) =>
        el.scrollIntoView({ behavior: dry ? 'instant' : 'smooth', block }),
      { block, dry: this.dry },
    );
    await this.still(loc);
    return loc;
  }
  /** Back to the top of the page. */
  async top() {
    await this.page.evaluate(
      (dry) => scrollTo({ top: 0, behavior: dry ? 'instant' : 'smooth' }),
      this.dry,
    );
    await this.still(this.page.locator('h1').first());
  }
  /** Waits until a thing has stopped moving. */
  async still(loc) {
    let before = null;
    for (let i = 0, same = 0; i < 80 && same < 3; i++) {
      const b = await loc.boundingBox();
      // A bar that sticks doesn't move while the page still does.
      if (b) b.scrolled = await loc.evaluate(() => scrollY);
      same =
        b &&
        before &&
        Math.abs(b.y - before.y) < 0.5 &&
        b.x === before.x &&
        b.scrolled === before.scrolled
          ? same + 1
          : 0;
      before = b;
      await sleep(35);
    }
  }
  of(target) {
    return typeof target === 'string'
      ? this.page.locator(target).first()
      : target.first();
  }
  async point(target, { seconds, at } = {}) {
    const loc = await this.see(target);
    const b = await loc.boundingBox();
    // Wide things are pointed at where their words start.
    const inset = at?.x ?? Math.min(b.width / 2, 160);
    const rtl = await loc.evaluate(
      (el) => getComputedStyle(el).direction === 'rtl',
    );
    const to = {
      x: rtl ? b.x + b.width - inset : b.x + inset,
      y: b.y + (at?.y ?? b.height / 2),
    };
    const p = this.on;
    const far = Math.hypot(to.x - p.at.x, to.y - p.at.y);
    const time = this.dry
      ? 0
      : (seconds ?? Math.min(0.95, Math.max(0.35, far / 900)));
    const t = this.now();
    p.film.moves.push({ t0: t, t1: t + time, from: p.at, to });
    await sleep(time * 1000);
    if (p.film.screen === 'desktop') await p.page.mouse.move(to.x, to.y);
    p.at = to;
    return { loc, to };
  }
  async click(target, o = {}) {
    const { to, loc } = await this.point(target, o);
    if (!this.dry) await sleep(140);
    this.on.film.taps.push({ t: this.now(), ...to });
    if (this.on.film.screen === 'phone')
      await this.page.touchscreen.tap(to.x, to.y);
    else await this.page.mouse.click(to.x, to.y);
    await sleep(this.dry ? 250 : (o.after ?? 380));
    return loc;
  }
  /** Clicks a field, empties it, and types. */
  async type(target, text, { delay = 38, clear = true } = {}) {
    const loc = await this.click(target, { after: 120 });
    if (clear) await loc.fill('');
    if (this.dry) await loc.fill(text);
    else await loc.pressSequentially(text, { delay });
    await sleep(120);
    return loc;
  }
  /** A date, a time or a native list: set at once, as a picker does. */
  async set(target, value) {
    const { loc, to } = await this.point(target);
    this.on.film.taps.push({ t: this.now(), ...to });
    if ((await loc.evaluate((e) => e.tagName)) === 'SELECT')
      await loc.selectOption(value);
    else await loc.fill(value);
    await loc.blur();
    await sleep(this.dry ? 60 : 350);
    return loc;
  }
  /** Rings a thing until the line ends. */
  async mark(target, pad = 6) {
    const loc = await this.see(target);
    const b = await loc.boundingBox();
    this.unmark();
    const t = this.now();
    this.on.film.marks.push({
      t0: t,
      t1: null,
      x: b.x - pad,
      y: b.y - pad,
      w: b.width + pad * 2,
      h: b.height + pad * 2,
    });
  }
  unmark() {
    for (const p of this.pages.values()) {
      const m = p.film.marks.at(-1);
      if (m && m.t1 === null) m.t1 = this.now();
    }
  }
  /** Moves the camera closer to a thing (a desktop's text is small). */
  async zoom(target, { max = 1.55, pad = 60 } = {}) {
    const { width, height } = this.on.film;
    const loc = await this.see(target);
    const b = await loc.boundingBox();
    const k = Math.max(
      1,
      Math.min(max, width / (b.width + pad * 2), height / (b.height + pad * 2)),
    );
    const w = width / k;
    const h = height / k;
    const clamp = (v, hi) => Math.min(Math.max(0, v), hi);
    this.camera({
      x: clamp(b.x + b.width / 2 - w / 2, width - w),
      y: clamp(b.y + b.height / 2 - h / 2, height - h),
      w,
      h,
    });
  }
  wide() {
    const { width, height } = this.on.film;
    this.camera({ x: 0, y: 0, w: width, h: height });
  }
  camera(to) {
    const p = this.on;
    const t = this.now();
    p.film.cams.push({ t0: t, t1: t + 0.8, from: p.cam, to });
    p.cam = to;
  }

  // ------------------------------------------------------------- end
  /** The whole film as data: what compose.mjs needs, in the video's time. */
  async finish() {
    await this.stopFilm();
    this.unmark();
    for (const p of Object.values(this.film.pages)) {
      p.frames = p.frames.map((f) => ({ t: this.outAt(f.wall), file: f.file }));
    }
    this.film.seconds = this.now();
    for (const p of this.pages.values()) await p.page.context().close();
    return this.film;
  }
}
