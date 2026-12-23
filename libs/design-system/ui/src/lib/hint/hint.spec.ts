import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Hint } from './hint';
import { Tips } from './tips';

@Component({
  imports: [Hint, Tips],
  template: `
    <ah-hint label="Licence" heading="Licence" text="A paper you need." />
    <ah-hint label="Capacity" text="How many may come in." />
    <button type="button" class="icon" aria-label="Next month">›</button>
    <button type="button" class="words" aria-label="Next month">Next</button>
    <ah-tips />
  `,
})
class Host {}

async function render() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const settle = () => fixture.whenStable();
  const hints = [...root.querySelectorAll<HTMLElement>('ah-hint button')];
  return { root, hints, settle };
}
const mouse = (type: string) =>
  Object.assign(new Event(type, { bubbles: true }), { pointerType: 'mouse' });
const shown = (root: HTMLElement) =>
  [...root.querySelectorAll('.bubble')].map((b) =>
    b.textContent?.replace(/\s+/g, ' ').trim(),
  );

describe('Hint', () => {
  it('opens and closes with a tap, one at a time, read out when open', async () => {
    const { root, hints, settle } = await render();
    expect(shown(root)).toEqual([]);
    hints[0].click();
    await settle();
    expect(shown(root)).toEqual(['Licence A paper you need.']);
    expect(hints[0].getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('[role=status] .bubble')).not.toBeNull();
    hints[1].click();
    await settle();
    expect(shown(root)).toEqual(['How many may come in.']);
    hints[1].click();
    await settle();
    expect(shown(root)).toEqual([]);
  });

  it('follows its word as things scroll, and goes with it', async () => {
    const { root, hints, settle } = await render();
    const at = (top: number) =>
      vi
        .spyOn(hints[0], 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(40, top, 24, 24));
    at(300);
    hints[0].click();
    await settle();
    const bubble = root.querySelector<HTMLElement>('.bubble');
    const before = bubble?.style.insetBlockStart;
    at(200);
    // The end of a scroll, in whatever scrolls: the page or a dialog.
    root.dispatchEvent(new Event('scroll'));
    await settle();
    expect(shown(root)).toHaveLength(1);
    expect(bubble?.style.insetBlockStart).not.toBe(before);
    at(-80);
    document.dispatchEvent(new Event('scroll'));
    await settle();
    expect(shown(root)).toEqual([]);
  });

  it('opens under the mouse, and stays once clicked', async () => {
    const { root, hints, settle } = await render();
    hints[0].dispatchEvent(mouse('pointerenter'));
    await settle();
    expect(shown(root)).toHaveLength(1);
    hints[0].dispatchEvent(mouse('pointerleave'));
    await settle();
    expect(shown(root)).toHaveLength(0);
    hints[0].dispatchEvent(mouse('pointerenter'));
    hints[0].click();
    hints[0].dispatchEvent(mouse('pointerleave'));
    await settle();
    expect(shown(root)).toHaveLength(1);
  });

  it('closes on Escape without closing what it is in, and on a tap outside', async () => {
    const { root, hints, settle } = await render();
    const outer = vi.fn();
    root.addEventListener('keydown', outer);
    hints[0].click();
    await settle();
    const esc = () =>
      hints[0].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    esc();
    await settle();
    expect(shown(root)).toEqual([]);
    expect(outer).not.toHaveBeenCalled();
    esc();
    expect(outer).toHaveBeenCalledTimes(1);
    hints[0].click();
    await settle();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await settle();
    expect(shown(root)).toEqual([]);
  });
});

describe('Tips', () => {
  const tip = (root: HTMLElement) =>
    root.querySelector('.tip')?.textContent?.trim() ?? null;

  it('shows the name of a button that is only an icon', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { root, settle } = await render();
    const icon = root.querySelector('.icon') as HTMLElement;
    icon.dispatchEvent(mouse('pointerover'));
    vi.advanceTimersByTime(200);
    await settle();
    expect(tip(root)).toBeNull();
    vi.advanceTimersByTime(400);
    await settle();
    expect(tip(root)).toBe('Next month');
    expect(root.querySelector('.tip')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    // On to one that says its name itself.
    root.querySelector('.words')?.dispatchEvent(mouse('pointerover'));
    vi.advanceTimersByTime(600);
    await settle();
    expect(tip(root)).toBeNull();
    vi.useRealTimers();
  });
});
