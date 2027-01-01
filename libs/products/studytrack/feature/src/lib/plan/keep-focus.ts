import { afterNextRender, type Injector } from '@angular/core';

/**
 * Saving a form can take away the button that opened it: a skill goes to
 * another phase, a card has nothing left to show. The browser then drops
 * the focus, and a keyboard starts again from the top of the page. Here it
 * goes on from the view instead, without moving what is on screen.
 */
export function keepFocus(document: Document, injector: Injector): void {
  // After the form closed, and gave the focus back where it could.
  afterNextRender(
    () => {
      const { activeElement, body } = document;
      if (activeElement && activeElement !== body) return;
      document.getElementById('st-main')?.focus({ preventScroll: true });
    },
    { injector },
  );
}
