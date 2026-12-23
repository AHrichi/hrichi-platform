import {
  Component,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FoldSection } from '../fold-section/fold-section';
import { FixAt } from './fix-at';
import { FixList } from './fix-list';
import { type AhFixItem, bestFixPath, FixLocator } from './fix-locator';

/** The element, or a failed test saying which was missing. */
function el<T extends HTMLElement = HTMLElement>(
  root: HTMLElement,
  css: string,
): T {
  const found = root.querySelector<T>(css);
  if (!found) throw new Error(`Nothing matches ${css}`);
  return found;
}

describe('bestFixPath', () => {
  const fields = [
    'texts.title',
    'faq.2',
    'faq.2.q',
    'openDay.day',
    'openDay.to',
  ];

  it('takes the field of that very place', () => {
    expect(bestFixPath('faq.2.q', fields)).toBe('faq.2.q');
  });

  it('else the deepest field the place is inside', () => {
    expect(bestFixPath('faq.2.q.ar', fields)).toBe('faq.2.q');
    expect(bestFixPath('faq.2.a', fields)).toBe('faq.2');
    expect(bestFixPath('texts.title.en', fields)).toBe('texts.title');
  });

  it('else the first field inside the place', () => {
    expect(bestFixPath('openDay', fields)).toBe('openDay.day');
  });

  it('never a field whose name only starts the same', () => {
    expect(bestFixPath('faq.21', fields)).toBeNull();
    expect(bestFixPath('texts.titleLong', fields)).toBeNull();
  });
});

@Component({
  imports: [FixAt, FixList, FoldSection],
  providers: [FixLocator],
  template: `
    <ah-fix-list heading="To fix" [items]="items" [max]="2" />
    @if (tab() === 'one') {
      <label>Name <input id="name" ahFixAt="name" /></label>
    } @else {
      <ah-fold-section heading="Open day" [open]="false">
        <div class="field" ahFixAt="openDay.to">
          <label for="to">Ends</label>
          <input id="to" />
          <input id="bad" aria-invalid="true" />
        </div>
      </ah-fold-section>
    }
  `,
})
class Page {
  readonly tab = signal<'one' | 'two'>('one');
  readonly items: AhFixItem[] = [
    { path: 'name', where: 'Name', what: 'Write the park’s name.' },
    { path: 'openDay.to', where: 'Open day · Times', what: 'End after start.' },
    { path: 'gone', where: 'Nowhere', what: 'Not on this page.' },
  ];
}

async function render() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const fixture = TestBed.createComponent(Page);
  await fixture.whenStable();
  const locator = fixture.debugElement.injector.get(FixLocator);
  return { fixture, root: fixture.nativeElement as HTMLElement, locator };
}

describe('Show me the fix', () => {
  afterEach(() => localStorage.clear());

  it('lists the first few, each saying where and what', async () => {
    const { fixture, root } = await render();
    const lines = root.querySelectorAll('.ah-fix-list__item');
    expect(lines).toHaveLength(2);
    expect(lines[1]?.textContent).toContain('Open day · Times');
    expect(lines[1]?.textContent).toContain('End after start.');
    expect(root.querySelector('.ah-fix-list__count')?.textContent).toBe('3');
    el<HTMLButtonElement>(root, '.ah-fix-list__more').click();
    await fixture.whenStable();
    expect(root.querySelectorAll('.ah-fix-list__item')).toHaveLength(3);
  });

  it('takes the person to the field: focused, glowing, saying what to add', async () => {
    const { fixture, root } = await render();
    el<HTMLButtonElement>(root, '.ah-fix-list__item').click();
    // Said last, a few frames later: more of them on a busy machine.
    await vi.waitFor(() =>
      expect(root.querySelector('[aria-live]')?.textContent).toContain(
        'Write the park’s name.',
      ),
    );
    await fixture.whenStable();
    const input = el<HTMLInputElement>(root, '#name');
    expect(document.activeElement).toBe(input);
    expect(input.classList).toContain('ah-fix-on');
    expect(input.nextElementSibling?.textContent).toBe(
      'Write the park’s name.',
    );

    // Typing in it: the glow and the note go.
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(input.classList).not.toContain('ah-fix-on');
    expect(root.querySelector('.ah-fix-note')).toBeNull();
  });

  it('shows the page part first, opens the fold, and focuses what is wrong', async () => {
    const { fixture, root, locator } = await render();
    locator.setResolver((path) => {
      if (path.startsWith('openDay')) fixture.componentInstance.tab.set('two');
    });
    const found = await locator.go('openDay.to', 'End after start.');
    await fixture.whenStable();
    expect(found).toBe(true);
    const field = el(root, '[ahFixAt="openDay.to"]');
    expect(field.closest('.ah-fold-body')?.hasAttribute('hidden')).toBe(false);
    expect(document.activeElement?.id).toBe('bad');
    expect(field.classList).toContain('ah-fix-on');
    // Inside a block, the note leads it.
    expect(field.firstElementChild?.className).toBe('ah-fix-note');
  });

  it('says false for a place no field holds', async () => {
    const { locator } = await render();
    expect(await locator.go('gone')).toBe(false);
    expect(locator.shown()).toBeNull();
  });
});
