import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { BarqSession } from '../../state/barq-session';
import { BOOTSTRAP, setupBarq } from '../../testing/fake-backend';
import { ArenaDesk } from './arena-desk';

const root = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const text = (h: RouterTestingHarness) =>
  (root(h).textContent ?? '').replace(/\s+/g, ' ');
const buttons = (h: RouterTestingHarness, name: string) =>
  [...root(h).querySelectorAll('button')].filter(
    (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name,
  );
function press(h: RouterTestingHarness, name: string) {
  const [found] = buttons(h, name);
  if (!found) throw new Error(`No button ${name}`);
  found.click();
  h.detectChanges();
}

/** Presses a button once it can be: a page may still be loading. */
async function pressWhenReady(h: RouterTestingHarness, name: string) {
  await vi.waitFor(() => {
    h.detectChanges();
    expect(buttons(h, name)[0]?.disabled).toBe(false);
  });
  press(h, name);
}

async function shows(h: RouterTestingHarness, words: string) {
  await vi.waitFor(
    () => {
      h.detectChanges();
      expect(text(h)).toContain(words);
    },
    { timeout: 10_000 },
  );
}

async function asManager() {
  const backend = setupBarq();
  const session = TestBed.inject(BarqSession);
  await session.signUp({
    handle: 'boss_1',
    displayName: 'Boss',
    birthYear: 1990,
    language: 'en',
    country: 'TN',
  });
  const token = session.session()?.token ?? '';
  await backend.service.staffClaim(token, FIRST_VENUE_SLUG, {
    code: BOOTSTRAP,
  });
  await session.refresh();
  return { ...backend, token };
}

beforeEach(() => localStorage.clear());

describe('drawing the arena', () => {
  it('puts, turns, moves and removes a wall with the buttons alone', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/arena/plan');
    await shows(h, 'All good for these players.');
    const desk = TestBed.inject(ArenaDesk);
    press(h, 'Empty the floor');
    expect(desk.plan().pieces).toHaveLength(0);
    // The checks follow at once.
    expect(text(h)).toContain('Things to hide behind');

    press(h, 'Wall');
    press(h, 'Put one near the middle');
    expect(desk.plan().pieces).toHaveLength(2);
    expect(text(h)).toContain('Picked: Wall (along)');
    press(h, 'Turn');
    expect(text(h)).toContain('Picked: Wall (across)');
    const before = desk.picked();
    press(h, 'Move left');
    expect(desk.picked()).not.toEqual(before);
    press(h, 'Remove');
    expect(desk.plan().pieces).toHaveLength(0);
    press(h, 'Undo');
    expect(desk.plan().pieces).toHaveLength(2);
    // A visitor has nowhere to save it but here.
    expect(buttons(h, 'Save')).toHaveLength(0);
    expect(text(h)).toContain('Your drawing stays on this device.');
  }, 20_000);

  it('follows a finger: tap to put, drag to move, and says when it can’t', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/arena/plan');
    await shows(h, 'All good for these players.');
    const desk = TestBed.inject(ArenaDesk);
    press(h, 'Empty the floor');
    const svg = root(h).querySelector<SVGSVGElement>('lt-arena-canvas svg');
    if (!svg) throw new Error('No drawing');
    // Twenty pixels a metre, the corner of the floor at the origin.
    svg.getScreenCTM = () => ({ a: 20, d: 20, e: 0, f: 0 }) as DOMMatrix;
    const finger = (type: string, x: number, y: number) => {
      svg.dispatchEvent(
        new MouseEvent(type, { clientX: x * 20, clientY: y * 20, button: 0 }),
      );
      h.detectChanges();
    };
    press(h, 'Low cover');
    finger('pointerdown', 4.5, 1.5);
    finger('pointerup', 4.5, 1.5);
    expect(desk.plan().pieces).toContainEqual(
      expect.objectContaining({ kind: 'low', x: 4, y: 1 }),
    );
    // Drag it two metres to the right, whatever the tool.
    finger('pointerdown', 4.5, 1.5);
    finger('pointermove', 6.4, 1.6);
    expect(root(h).querySelector('.ghost')).not.toBeNull();
    finger('pointerup', 6.4, 1.6);
    expect(root(h).querySelector('.ghost')).toBeNull();
    expect(desk.picked()).toMatchObject({ kind: 'low', x: 6, y: 1 });
    // Into red's base: there is no room.
    finger('pointerdown', 6.5, 1.5);
    finger('pointermove', 0.5, 0.5);
    expect(root(h).querySelector('.ghost.no')).not.toBeNull();
    finger('pointerup', 0.5, 0.5);
    expect(text(h)).toContain('No room there.');
    expect(desk.picked()).toMatchObject({ x: 6, y: 1 });
    // A tap on the edge opens a way out, for both sides.
    const doors = desk.plan().doors.length;
    press(h, 'Way out');
    finger('pointerdown', 10.2, 2);
    finger('pointerup', 10.2, 2);
    expect(desk.plan().doors).toHaveLength(doors + 2);
  }, 20_000);

  it('saves for the team, and sets the venue up like it', async () => {
    const { service, token } = await asManager();
    const h = await RouterTestingHarness.create('/staff/arena/plan');
    await shows(h, 'All good for these players.');
    const name = root(h).querySelector<HTMLInputElement>('#arena-name');
    if (!name) throw new Error('No name');
    name.value = 'Demo night';
    name.dispatchEvent(new Event('input'));
    h.detectChanges();
    await pressWhenReady(h, 'Save');
    await shows(h, 'Saved.');
    await pressWhenReady(h, 'Set the arena up like this');
    await shows(h, 'The arena is set up like this.');
    const venue = await service.venue(token, FIRST_VENUE_SLUG);
    expect(venue.maps[0].plan?.name).toBe('Demo night');

    await h.navigateByUrl('/staff/arena');
    await shows(h, 'Set up as “Demo night”.');
    await shows(h, 'In use');
    press(h, 'Delete Demo night');
    expect(text(h)).toContain('Delete “Demo night” for everyone?');
    await pressWhenReady(h, 'Delete');
    await shows(h, 'Nothing saved yet.');
  }, 20_000);
});

describe('the game simulator', () => {
  it('watches one game, then plays twenty and says what they show', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/arena/simulator');
    await shows(h, 'Watch a game');
    press(h, 'Watch a game');
    await shows(h, 'Red 0, Blue 0');
    expect(root(h).querySelectorAll('.dot')).toHaveLength(6);
    press(h, 'Pause');
    expect(buttons(h, 'Resume')).toHaveLength(1);

    press(h, 'Play 20 games at once');
    await shows(h, 'What 20 games say');
    expect(text(h)).toMatch(/Red won \d+, blue won \d+/);
    expect(text(h)).toContain('Equal: each side makes about half of the tags.');
    expect(root(h).querySelectorAll('.heat').length).toBeGreaterThan(10);

    // Other teams: what was on screen is about the old ones.
    press(h, 'Free-for-all');
    expect(text(h)).not.toContain('What 20 games say');
    expect(buttons(h, 'Play 20 games at once')[0].disabled).toBe(true);
  }, 60_000);
});

describe('the light, the materials and the themes', () => {
  it('say what is enough for this arena at each hour', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/arena/light');
    await shows(h, 'Full sun: “Shade net, 80 %” is enough.');
    const range = root(h).querySelector<HTMLInputElement>('input');
    if (!range) throw new Error('No range');
    range.value = '12';
    range.dispatchEvent(new Event('input'));
    range.dispatchEvent(new Event('change'));
    range.dispatchEvent(new Event('blur'));
    h.detectChanges();
    expect(text(h)).not.toContain('Full sun: “Shade net, 80 %” is enough.');
    expect(localStorage.getItem('barq.team.light.v1')).toBe('12');
  }, 20_000);

  it('list what to buy, and what holds it in a stronger wind', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/arena/materials');
    await shows(h, 'For “Starter”, 10 × 10 m');
    const bags = () => Number(/brace: (\d+) bags/.exec(text(h))?.[1]);
    const calm = bags();
    const wind = root(h).querySelector<HTMLInputElement>('#wind');
    if (!wind) throw new Error('No wind');
    wind.value = '60';
    wind.dispatchEvent(new Event('input'));
    h.detectChanges();
    expect(bags()).toBeGreaterThan(calm);

    const price = root(h).querySelector<HTMLInputElement>('#price-post');
    if (!price) throw new Error('No price');
    price.value = '10';
    price.dispatchEvent(new Event('change'));
    h.detectChanges();
    // Sixteen posts round ten metres by ten.
    expect(text(h)).toContain('160.0');
  }, 20_000);

  it('dress the players’ app in a theme, and take it off again', async () => {
    const { service, token } = await asManager();
    const h = await RouterTestingHarness.create('/staff/arena/themes');
    await shows(h, 'Put it on the app');
    press(h, 'Put it on the app');
    await shows(h, 'The app wears “Circus” now.');
    const theme = async () =>
      (await service.venue(token, FIRST_VENUE_SLUG)).theme;
    expect(await theme()).toBe('circus');
    press(h, 'Take it off');
    await vi.waitFor(async () => expect(await theme()).toBeNull());
  }, 20_000);
});
