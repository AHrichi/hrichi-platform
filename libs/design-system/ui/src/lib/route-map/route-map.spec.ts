import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';
import { RouteMap, type RouteLine } from './route-map';

const LINES: readonly RouteLine[] = [
  {
    id: 'shore',
    label: 'On the shore',
    mark: '1',
    note: 'April',
    color: 'var(--color-data-1)',
    stops: [
      { id: 'knots', label: 'Knots', mark: '1', state: 'done' },
      {
        id: 'wind',
        label: 'Reading the wind',
        mark: '2',
        note: '4 h',
        state: 'current',
        progress: 0.5,
        needs: ['knots', 'nowhere'],
      },
      { id: 'test', label: 'Test', mark: '★', state: 'waiting', kind: 'gate' },
    ],
  },
  {
    id: 'water',
    label: 'On the water',
    mark: '2',
    color: 'var(--color-data-2)',
    stops: [
      {
        id: 'tack',
        label: 'Tacking',
        mark: '3',
        state: 'waiting',
        needs: ['wind', 'knots'],
      },
    ],
  },
];

@Component({
  imports: [RouteMap],
  template: `<ah-route-map
    label="Learning to sail"
    [lines]="lines()"
    [start]="start()"
    [(selected)]="selected"
  >
    <ng-template let-id
      ><p class="about">All about {{ id }}</p></ng-template
    >
  </ah-route-map>`,
})
class Host {
  readonly lines = signal(LINES);
  readonly start = signal<string | null>('wind');
  readonly selected = signal<string | null>(null);
}

@Component({
  imports: [RouteMap],
  template: `<ah-route-map label="Learning to sail" [lines]="lines" />`,
})
class Picture {
  readonly lines = LINES;
}

async function setup() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const button = (name: string) => {
    const found = [...root.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(name),
    );
    if (!found) throw new Error(`No stop called ${name}`);
    return found;
  };
  const about = () =>
    [...root.querySelectorAll('.about')].map((p) => p.textContent);
  return { fixture, host: fixture.componentInstance, root, button, about };
}

// jsdom lays nothing out, so the map stays the list it is on a phone; the
// columns, the panel and the drawing are tested in Storybook, and the
// geometry in route-paths.spec.ts.
describe('RouteMap', () => {
  it('lists the lines with their stops, in order', async () => {
    const { root } = await setup();
    const map = root.querySelector('ol');
    expect(map?.getAttribute('aria-label')).toBe('Learning to sail');
    expect([...root.querySelectorAll('h3')].map((h) => h.textContent)).toEqual([
      'On the shore',
      'On the water',
    ]);
    expect(
      [...root.querySelectorAll('button .name')].map((n) => n.textContent),
    ).toEqual(['Knots', 'Reading the wind', 'Test', 'Tacking']);
  });

  it('says where each stop stands, and which one is current', async () => {
    const { button } = await setup();
    expect(button('Knots').textContent).toContain('Done');
    expect(button('Tacking').textContent).toContain('Not started');
    const here = button('Reading the wind');
    expect(here.textContent).toContain('You are here');
    expect(here.getAttribute('aria-current')).toBe('step');
    expect(button('Knots').hasAttribute('aria-current')).toBe(false);
  });

  it('puts the connections into words', async () => {
    const { root, button } = await setup();
    const words = (name: string) => {
      const id = button(name).getAttribute('aria-describedby');
      return id ? root.querySelector(`[id="${id}"]`)?.textContent : null;
    };
    // A stop that isn't on the map is left out.
    expect(words('Reading the wind')).toBe('Builds on: Knots. Opens: Tacking.');
    expect(words('Knots')).toBe('Opens: Reading the wind, Tacking.');
    expect(words('Test')).toBeNull();
  });

  it('opens the details under the stop, and closes them again', async () => {
    const { fixture, host, button, about } = await setup();
    // Where the reader is shows on the map, but nothing opens by itself.
    expect(about()).toEqual([]);
    const stop = button('Tacking');
    expect(stop.getAttribute('aria-expanded')).toBe('false');
    stop.click();
    await fixture.whenStable();
    expect(host.selected()).toBe('tack');
    expect(about()).toEqual(['All about tack']);
    expect(stop.getAttribute('aria-expanded')).toBe('true');
    const detail = stop.parentElement?.querySelector('.detail');
    expect(stop.getAttribute('aria-controls')).toBe(detail?.id);

    button('Knots').click();
    await fixture.whenStable();
    expect(about()).toEqual(['All about knots']);
    button('Knots').click();
    await fixture.whenStable();
    expect(host.selected()).toBeNull();
    expect(about()).toEqual([]);
  });

  it('marks what the shown stop builds on and opens', async () => {
    const { fixture, host, button } = await setup();
    const tie = (name: string) => button(name).getAttribute('data-tie');
    // Nothing chosen yet: the start stands out.
    expect(tie('Knots')).toBe('needs');
    expect(tie('Tacking')).toBe('opens');
    host.selected.set('tack');
    await fixture.whenStable();
    expect([tie('Knots'), tie('Reading the wind')]).toEqual(['needs', 'needs']);
    expect(tie('Tacking')).toBeNull();
  });

  it('follows the mouse, but not a tap', async () => {
    const { fixture, button } = await setup();
    const move = async (type: string, pointerType: string) => {
      button('Knots').dispatchEvent(new PointerEvent(type, { pointerType }));
      await fixture.whenStable();
    };
    const lit = () => button('Tacking').classList.contains('is-shown');
    const knots = () => button('Knots').classList.contains('is-shown');
    await move('pointerenter', 'touch');
    expect([knots(), lit()]).toEqual([false, false]);
    await move('pointerenter', 'mouse');
    expect(knots()).toBe(true);
    await move('pointerleave', 'mouse');
    expect(knots()).toBe(false);
    expect(button('Reading the wind').classList).toContain('is-shown');
  });

  it('ignores a stop that is not on the map', async () => {
    const { fixture, host, about, button } = await setup();
    host.selected.set('nowhere');
    await fixture.whenStable();
    expect(about()).toEqual([]);
    expect(button('Reading the wind').classList).toContain('is-shown');
  });

  describe('when the web font arrives after the map is drawn', () => {
    let letter = 0;
    let watched = new Map<Element, () => void>();

    /** Two columns of stops, their names as wide as the font makes them. */
    function place(this: Element): DOMRect {
      const stations = [...document.querySelectorAll('.mark, .badge')];
      const box = (x: number, y: number, width: number, height: number) =>
        new DOMRect(x, y, width, height);
      const words = this.classList.contains('words');
      const mark = words ? this.previousElementSibling : this;
      const i = mark ? stations.indexOf(mark) : -1;
      if (i < 0) return box(0, 0, 1000, 400);
      const line = i < 4 ? 0 : 1;
      const x = line * 500;
      const y = (i - line * 4) * 90;
      const name = this.querySelector('.name')?.textContent ?? '';
      return words
        ? box(x + 48, y, name.length * letter, 36)
        : box(x, y, 36, 36);
    }

    beforeEach(() => {
      letter = 8;
      watched = new Map();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private readonly changed: () => void) {}
          observe(element: Element) {
            watched.set(element, this.changed);
          }
          unobserve(element: Element) {
            watched.delete(element);
          }
          disconnect() {
            watched.clear();
          }
        },
      );
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        place,
      );
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('moves the lines to where the words now end', async () => {
      const { fixture, root } = await setup();
      const lines = () =>
        [...root.querySelectorAll('.link')].map((p) => p.getAttribute('d'));
      const before = lines();
      expect(before.length).toBeGreaterThan(0);

      // Only the words change: the map keeps its size.
      letter = 9;
      const changed = [...root.querySelectorAll('.words')].map((words) =>
        watched.get(words),
      );
      for (const tell of new Set(changed)) tell?.();
      await fixture.whenStable();
      expect(lines()).not.toEqual(before);
    });
  });

  it('is only a picture when there are no details to open', async () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    const fixture = TestBed.createComponent(Picture);
    await fixture.whenStable();
    const stop: HTMLElement = fixture.nativeElement.querySelector('button');
    expect(stop.hasAttribute('aria-expanded')).toBe(false);
    stop.click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.detail')).toBeNull();
  });
});
