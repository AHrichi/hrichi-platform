import {
  computed,
  Directive,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { FixLocator } from './fix-locator';

/** Elements that can't hold the note: it goes just after them. */
const NO_CHILDREN = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'IMG', 'BUTTON']);

/**
 * Says which place of the page's data this field holds, so "Show me" can
 * find it (ADR-0047): `<ga-loc-field [ahFixAt]="'faq.' + i + '.q'">`.
 * While shown it glows and carries the note of what to add; typing in it
 * ends both. Without a FixLocator on the page it does nothing.
 */
@Directive({
  selector: '[ahFixAt]',
  host: {
    '[class.ah-fix-on]': 'on()',
    '(input)': 'fixing()',
    '(change)': 'fixing()',
  },
})
export class FixAt {
  /** The place, as a dot path: `openDay.to`. Empty: not a fix target. */
  readonly ahFixAt = input.required<string | null | undefined>();

  private readonly locator = inject(FixLocator, { optional: true });
  private readonly el =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);

  protected readonly on = computed(() => {
    const path = this.ahFixAt();
    return !!path && this.locator?.shown()?.path === path;
  });

  constructor() {
    effect((onCleanup) => {
      const path = this.ahFixAt();
      if (!this.locator || !path) return;
      onCleanup(this.locator.register(path, this.el));
    });

    // The note of what to add, next to the field: built here so it works
    // beside any element, an input too.
    effect((onCleanup) => {
      const message = this.on() ? this.locator?.shown()?.message : '';
      if (!message) return;
      const note = this.doc.createElement('p');
      note.className = 'ah-fix-note';
      note.textContent = message;
      if (NO_CHILDREN.has(this.el.tagName)) {
        this.el.insertAdjacentElement('afterend', note);
      } else {
        this.el.insertAdjacentElement('afterbegin', note);
      }
      onCleanup(() => note.remove());
    });
  }

  protected fixing(): void {
    if (this.on()) this.locator?.clear(this.ahFixAt() ?? undefined);
  }
}
