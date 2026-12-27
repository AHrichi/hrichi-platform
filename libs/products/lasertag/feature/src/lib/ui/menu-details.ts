import { Directive, ElementRef, inject } from '@angular/core';

/**
 * A `<details>` used as a menu: Escape closes it and gives the focus back to
 * its button, and so does pressing anywhere else.
 */
@Directive({
  selector: 'details[ltMenu]',
  host: {
    '(keydown.escape)': 'escape()',
    '(document:pointerdown)': 'outside($event)',
  },
})
export class MenuDetails {
  private readonly details: HTMLDetailsElement =
    inject(ElementRef).nativeElement;

  close(): void {
    this.details.open = false;
  }

  protected escape(): void {
    if (!this.details.open) return;
    this.close();
    this.details.querySelector('summary')?.focus();
  }

  protected outside(event: Event): void {
    if (this.details.open && !this.details.contains(event.target as Node)) {
      this.close();
    }
  }
}
