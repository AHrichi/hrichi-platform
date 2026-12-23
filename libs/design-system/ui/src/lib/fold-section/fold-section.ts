import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  model,
  untracked,
} from '@angular/core';

let nextFoldId = 0;

/** Where a fold's state is kept, so a page opens the way it was left. */
const STORE = 'ah-fold:';

function read(key: string): boolean | null {
  try {
    const v = globalThis.localStorage?.getItem(STORE + key);
    return v === null || v === undefined ? null : v === 'open';
  } catch {
    return null;
  }
}

function write(key: string, open: boolean): void {
  try {
    globalThis.localStorage?.setItem(STORE + key, open ? 'open' : 'closed');
  } catch {
    // Private mode or storage full: the fold still works, it just forgets.
  }
}

/**
 * A page section whose heading folds it away and opens it again: a real
 * h2 or h3 (the page keeps its outline) holding the disclosure button.
 * With a `key`, the section remembers whether it was open on this device.
 * What is folded stays in the page, hidden, so nothing typed in it is lost.
 * It opens by itself when "Show me" leads to a field inside (`ah-reveal`),
 * without remembering that as the person's choice.
 */
@Component({
  selector: 'ah-fold-section',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ah-fold-section',
    '[class.ah-fold-section--closed]': '!open()',
    // "Show me the fix" (ADR-0047): a field inside is being shown.
    '(ah-reveal)': 'open.set(true)',
  },
  templateUrl: './fold-section.html',
  styleUrl: './fold-section.scss',
})
export class FoldSection {
  readonly heading = input.required<string>();
  readonly level = input<2 | 3>(2);
  /** Remembers open or folded on this device under this name. */
  readonly key = input<string>();
  readonly open = model(true);
  /**
   * What is in it, in a few words, shown while it is folded: "32 people,
   * 17:00 to 11:00". Someone reads a setting without opening it.
   */
  readonly summary = input<string>();
  /** Lets a <section aria-labelledby> point at the heading. */
  readonly headingId = input<string>();

  protected readonly bodyId = `ah-fold-${++nextFoldId}`;

  constructor() {
    // Take the remembered state once the key is known.
    effect(() => {
      const key = this.key();
      if (!key) return;
      const saved = read(key);
      if (saved !== null) untracked(() => this.open.set(saved));
    });
  }

  toggle(): void {
    const open = !this.open();
    this.open.set(open);
    const key = this.key();
    if (key) write(key, open);
  }
}
