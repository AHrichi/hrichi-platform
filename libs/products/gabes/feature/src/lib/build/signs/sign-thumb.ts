import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { layoutSign, type SignDesign } from '@ah/products/gabes/domain/signs';
import { SignDrawing } from './sign-drawing';
import { SignI18n } from './sign-i18n';
import { SignMeasure } from './sign-measure';
import { SignStore } from './sign-store';

/** A small, true drawing of a design: for the gallery and the list. */
@Component({
  selector: 'ga-sign-thumb',
  imports: [SignDrawing],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ga-sign-drawing
    [layout]="layout()"
    [images]="store.imageUrls()"
    [logoId]="design().logo?.imageId ?? null"
    [photoId]="design().photo?.imageId ?? null"
    [label]="''"
    [outline]="true"
    class="fit"
    aria-hidden="true"
  />`,
  styles: `
    :host {
      display: grid;
      place-items: center;
      aspect-ratio: 4 / 3;
      padding: var(--space-2);
      border-radius: var(--radius-sm);
      background: var(--color-bg-canvas);
    }
    ga-sign-drawing {
      inline-size: 100%;
      block-size: 100%;
      color: var(--color-text-muted);
    }
  `,
})
export class SignThumb {
  readonly design = input.required<SignDesign>();
  protected readonly store = inject(SignStore);
  private readonly i18n = inject(SignI18n);
  private readonly measure = inject(SignMeasure);

  protected readonly layout = computed(() => {
    const d = this.design();
    return layoutSign(
      d,
      { signal: this.i18n.signalWords(d.signalWord) },
      this.measure.fn,
    );
  });
}
