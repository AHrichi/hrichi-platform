import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type Event as RouterEvent,
  NavigationEnd,
  NavigationStart,
  Router,
  Scroll,
} from '@angular/router';
import { Subject } from 'rxjs';
import { KeepPlace } from './keep-place';

@Component({
  imports: [KeepPlace],
  template: `<main ltKeepPlace></main>`,
})
class Frame {}

const opened = new NavigationEnd(2, '/', '/');
const back = (top: number) => new Scroll(opened, [0, top], null);
const section = (id: string) => new Scroll(opened, null, id);

describe('KeepPlace', () => {
  let events: Subject<RouterEvent>;
  /** What the page's size is watched for, while it is. */
  let watched: (() => void) | null;
  let moved: unknown[];
  const grow = () => watched?.();

  beforeEach(() => {
    events = new Subject();
    watched = null;
    moved = [];
    vi.useFakeTimers();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly changed: () => void) {}
        observe() {
          watched = this.changed;
          this.changed();
        }
        disconnect() {
          watched = null;
        }
      },
    );
    vi.spyOn(window, 'scrollTo').mockImplementation(((to: ScrollToOptions) =>
      moved.push(to.top)) as typeof window.scrollTo);
    HTMLElement.prototype.scrollIntoView = function () {
      moved.push(this.id);
    };
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { events } }],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });

  it('returns to where one was, again each time the page grows', () => {
    TestBed.createComponent(Frame);
    events.next(back(700));
    expect(moved).toEqual([700]);
    grow();
    expect(moved).toEqual([700, 700]);
  });

  it('shows the section a link names, once it is there', () => {
    const page = TestBed.createComponent(Frame).nativeElement as HTMLElement;
    document.body.append(page);
    events.next(section('kits'));
    expect(moved).toEqual([]);
    const kits = document.createElement('section');
    kits.id = 'kits';
    page.append(kits);
    grow();
    expect(moved).toEqual(['kits']);
    page.remove();
  });

  it('leaves a new page alone', () => {
    TestBed.createComponent(Frame);
    events.next(new Scroll(opened, null, null));
    expect(watched).toBeNull();
    expect(moved).toEqual([]);
  });

  it.each([
    ['turns the wheel', () => window.dispatchEvent(new Event('wheel'))],
    ['presses', () => window.dispatchEvent(new Event('pointerdown'))],
    ['uses the keyboard', () => window.dispatchEvent(new Event('keydown'))],
    ['goes elsewhere', () => events.next(new NavigationStart(3, '/events'))],
    ['has waited long enough', () => vi.advanceTimersByTime(5000)],
  ])('lets go once the reader %s', (_, act) => {
    TestBed.createComponent(Frame);
    events.next(back(700));
    expect(watched).not.toBeNull();
    act();
    expect(watched).toBeNull();
    grow();
    expect(moved).toEqual([700]);
  });

  it('leaves nothing behind when the app closes', () => {
    const frame = TestBed.createComponent(Frame);
    const timers = vi.getTimerCount();
    events.next(back(700));
    expect(vi.getTimerCount()).toBe(timers + 1);
    frame.destroy();
    expect(vi.getTimerCount()).toBe(timers);
    expect(watched).toBeNull();
  });
});
