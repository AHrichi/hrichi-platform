import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { MonthGrid, type MonthMove } from './month-grid';
import {
  dayGap,
  layoutWeek,
  monthDays,
  type MonthItem,
  shiftDay,
  shiftMonth,
  weekStart,
} from './month-layout';

const item = (
  id: string,
  start: string,
  end = start,
  over: Partial<MonthItem> = {},
): MonthItem => ({ id, start, end, label: id, tone: 'info', ...over });

describe('days', () => {
  it('crosses months, years and leap days without losing one', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29');
    expect(dayGap('2026-12-30', '2027-01-02')).toBe(3);
    expect(dayGap('2027-01-02', '2026-12-30')).toBe(-3);
  });

  it('keeps to a shorter month’s last day', () => {
    expect(shiftMonth('2027-01-31', 1)).toBe('2027-02-28');
    expect(shiftMonth('2028-02-29', 12)).toBe('2029-02-28');
    expect(shiftMonth('2027-01-15', -1)).toBe('2026-12-15');
  });

  it('draws whole weeks: four, five or six of them', () => {
    // February 2027 starts on a Monday and has 28 days.
    expect(monthDays('2027-02')).toHaveLength(4);
    expect(monthDays('2026-12')).toHaveLength(5);
    expect(monthDays('2027-05')).toHaveLength(6);
    expect(monthDays('2026-12')[0]).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    // Weeks from Sunday, where they start then.
    expect(weekStart('2026-12-01', 0)).toBe('2026-11-29');
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
  });
});

describe('a week’s bars', () => {
  const week = monthDays('2026-12')[4] as string[]; // 28 Dec to 3 Jan
  const lanes = (items: MonthItem[], n = 3) =>
    layoutWeek(items, week, n).bars.map((b) => [
      b.item.id,
      b.lane,
      b.from,
      b.span,
    ]);

  it('lays the long ones first, the rest by the hour', () => {
    expect(
      lanes([
        item('late', '2026-12-29', '2026-12-29', { time: '20:30' }),
        item('early', '2026-12-29', '2026-12-29', { time: '09:00' }),
        item('camp', '2026-12-28', '2026-12-30'),
      ]),
    ).toEqual([
      ['camp', 0, 0, 3],
      ['early', 1, 1, 1],
      ['late', 2, 1, 1],
    ]);
  });

  it('reuses a lane once it is free, and never overlaps two', () => {
    expect(
      lanes([
        item('a', '2026-12-28', '2026-12-29'),
        item('b', '2026-12-30', '2026-12-31'),
        item('c', '2026-12-29', '2026-12-30'),
      ]),
    ).toEqual([
      ['a', 0, 0, 2],
      ['c', 1, 1, 2],
      ['b', 0, 2, 2],
    ]);
  });

  it('cuts at the week’s ends, and says which ends are open', () => {
    const [bar] = layoutWeek(
      [item('long', '2026-12-20', '2027-01-20')],
      week,
      3,
    ).bars;
    expect(bar).toMatchObject({
      from: 0,
      span: 7,
      begins: false,
      finishes: false,
    });
  });

  it('counts what has no room, on every day it covers', () => {
    const items = [
      item('a', '2026-12-28', '2026-12-29'),
      item('b', '2026-12-28', '2026-12-29'),
      item('c', '2026-12-28', '2026-12-29'),
      item('d', '2026-12-29'),
    ];
    const laid = layoutWeek(items, week, 2);
    expect(laid.counts).toEqual([3, 4, 0, 0, 0, 0, 0]);
    expect(laid.hidden).toEqual([1, 2, 0, 0, 0, 0, 0]);
    expect(laid.bars).toHaveLength(2);
  });

  it('leaves out what is elsewhere, or ends before it begins', () => {
    expect(
      lanes([
        item('before', '2026-12-20', '2026-12-27'),
        item('after', '2027-01-04'),
        item('backwards', '2026-12-30', '2026-12-29'),
      ]),
    ).toEqual([]);
  });
});

@Component({
  imports: [MonthGrid],
  template: `
    <div>
      <ah-month-grid
        [style.direction]="dir()"
        label="December 2026"
        [(month)]="month"
        [(selected)]="selected"
        today="2026-12-23"
        [items]="items"
        [shaded]="closed"
        [lanes]="2"
        [dayLabel]="name()"
        (itemChosen)="chosen.push($event)"
        (moved)="moves.push($event)"
      />
    </div>
  `,
})
class Host {
  readonly dir = signal<'ltr' | 'rtl'>('ltr');
  readonly month = signal('2026-12');
  readonly selected = signal<string | null>(null);
  readonly items = [
    item('camp', '2026-12-26', '2026-12-28', { movable: true }),
    item('film', '2026-12-26', '2026-12-26', { time: '20:30' }),
    item('visit', '2026-12-26', '2026-12-26', { time: '10:00' }),
  ];
  readonly closed = new Set(['2026-12-25']);
  readonly chosen: string[] = [];
  readonly moves: MonthMove[] = [];
  readonly name = signal<
    ((day: string, items: readonly MonthItem[]) => string) | null
  >(
    (day, items) =>
      `${day}: ${items.map((i) => i.label).join(', ') || 'nothing'}`,
  );
}

let fixture: ComponentFixture<Host>;
async function render(): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  return root;
}
afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

const day = (root: HTMLElement, d: string) => {
  const found = root.querySelector<HTMLButtonElement>(`[data-day="${d}"]`);
  if (!found) throw new Error(`No day ${d}`);
  return found;
};
const key = async (name: string, init: KeyboardEventInit = {}) => {
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, ...init }),
  );
  await fixture.whenStable();
  return (document.activeElement as HTMLElement).dataset['day'];
};

describe('MonthGrid', () => {
  it('names each day with what is on it, in the order of the day', async () => {
    const root = await render();
    expect(day(root, '2026-12-26').getAttribute('aria-label')).toBe(
      '2026-12-26: camp, visit, film',
    );
    expect(day(root, '2026-12-27').getAttribute('aria-label')).toBe(
      '2026-12-27: camp',
    );
    expect(day(root, '2026-12-23').getAttribute('aria-current')).toBe('date');
    // Drawn beside the button: its name already says all that is there.
    expect(day(root, '2026-12-26').nextElementSibling?.textContent).toBe('+1');
    expect(day(root, '2026-12-26').textContent?.trim()).toBe('26');
    expect(day(root, '2026-12-25').classList).toContain('is-shaded');
    expect(root.querySelector('[role="columnheader"] .full')?.textContent).toBe(
      'Monday',
    );
  });

  it('says the date in words when the page gives no name', async () => {
    const root = await render();
    fixture.componentInstance.name.set(null);
    await fixture.whenStable();
    // The number seen is in the name, or "click 1" finds nothing by voice.
    const name = (d: string) => day(root, d).getAttribute('aria-label') ?? '';
    expect(name('2026-12-01')).toMatch(/^Tuesday,? 1 December 2026$/);
    expect(name('2026-12-26')).toMatch(
      /^Saturday,? 26 December 2026: camp, visit, film$/,
    );
  });

  it('has one day in the tab order: today, then the one chosen', async () => {
    const root = await render();
    const stops = () =>
      Array.from(root.querySelectorAll<HTMLElement>('.day[tabindex="0"]')).map(
        (d) => d.dataset['day'],
      );
    expect(stops()).toEqual(['2026-12-23']);
    day(root, '2026-12-10').click();
    await fixture.whenStable();
    expect(stops()).toEqual(['2026-12-10']);
    expect(fixture.componentInstance.selected()).toBe('2026-12-10');
  });

  it('moves by day, week, and to the week’s ends', async () => {
    const root = await render();
    day(root, '2026-12-23').focus();
    expect(await key('ArrowRight')).toBe('2026-12-24');
    expect(await key('ArrowDown')).toBe('2026-12-31');
    expect(await key('ArrowUp')).toBe('2026-12-24');
    expect(await key('Home')).toBe('2026-12-21');
    expect(await key('End')).toBe('2026-12-27');
    // Moving isn't choosing.
    expect(fixture.componentInstance.selected()).toBeNull();
  });

  it('mirrors left and right in Arabic', async () => {
    const root = await render();
    fixture.componentInstance.dir.set('rtl');
    await fixture.whenStable();
    day(root, '2026-12-23').focus();
    expect(await key('ArrowLeft')).toBe('2026-12-24');
    expect(await key('ArrowRight')).toBe('2026-12-23');
  });

  it('turns to the next month and keeps the focus on the day', async () => {
    const root = await render();
    day(root, '2026-12-31').focus();
    expect(await key('ArrowRight')).toBe('2027-01-01');
    expect(fixture.componentInstance.month()).toBe('2027-01');
    expect(await key('PageUp')).toBe('2026-12-01');
    expect(await key('PageDown', { shiftKey: true })).toBe('2027-12-01');
    // The browser's own shortcuts stay its own.
    expect(await key('ArrowRight', { altKey: true })).toBe('2027-12-01');
  });

  it('a day of the month beside it takes you there', async () => {
    const root = await render();
    day(root, '2027-01-02').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.month()).toBe('2027-01');
    expect(fixture.componentInstance.selected()).toBe('2027-01-02');
  });

  it('gives the item a click lands on, not its day', async () => {
    const root = await render();
    root.querySelector<HTMLElement>('[data-item="camp"] .text')?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.chosen).toEqual(['camp']);
    expect(fixture.componentInstance.selected()).toBeNull();
  });

  it('asks to move what is dragged, by the day it was held', async () => {
    const root = await render();
    const drag = async (id: string, x: number, to: string) => {
      const bar = root.querySelector<HTMLElement>(`[data-item="${id}"]`);
      if (!bar) throw new Error(`No bar ${id}`);
      bar.getBoundingClientRect = () => new DOMRect(0, 0, 200, 20);
      const send = (on: HTMLElement, name: string, clientX = 0) => {
        const event = new Event(name, { bubbles: true, cancelable: true });
        Object.assign(event, { clientX, dataTransfer: null });
        on.dispatchEvent(event);
        return event.defaultPrevented;
      };
      const refused = send(bar, 'dragstart', x);
      await new Promise((r) => setTimeout(r));
      send(day(root, to), 'dragover');
      send(day(root, to), 'drop');
      await fixture.whenStable();
      return refused;
    };
    const { moves } = fixture.componentInstance;
    // This week it shows Saturday and Sunday: held by Sunday, half along.
    await drag('camp', 150, '2026-12-20');
    expect(moves).toEqual([{ id: 'camp', day: '2026-12-19' }]);
    // Let go where it was: nothing to ask.
    await drag('camp', 10, '2026-12-26');
    expect(moves).toHaveLength(1);
    // One that may not move can't be picked up.
    expect(await drag('visit', 10, '2026-12-20')).toBe(true);
    expect(moves).toHaveLength(1);
  });
});
