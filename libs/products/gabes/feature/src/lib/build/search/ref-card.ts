import {
  afterRenderEffect,
  computed,
  Directive,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AH_REVEAL } from '@ah/ui';
import { map } from 'rxjs';

/**
 * A booking's card, by its code. When the search (or a link) asks for it
 * with `?find=CODE`, what folds it away opens, and it is brought in view,
 * glowing, with the focus on it.
 */
@Directive({
  selector: '[gaRef]',
  host: {
    '[class.ah-fix-on]': 'wanted()',
    '[attr.tabindex]': 'wanted() ? -1 : null',
  },
})
export class RefCard {
  readonly gaRef = input.required<string>();

  private readonly find = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('find'))),
  );
  protected readonly wanted = computed(
    () => !!this.find() && this.find() === this.gaRef(),
  );

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (!this.wanted()) return;
      el.dispatchEvent(new CustomEvent(AH_REVEAL, { bubbles: true }));
      for (
        let d = el.parentElement?.closest('details');
        d;
        d = d.parentElement?.closest('details')
      ) {
        d.open = true;
      }
      // What folds it opens at the next render.
      setTimeout(() => {
        el.scrollIntoView?.({ block: 'center' });
        el.focus({ preventScroll: true });
      });
    });
  }
}
