import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  SIGN_DRAWINGS,
  type SignCode,
  type SignPlacement,
  signShapes,
} from '@ah/products/code-route/domain';

const place = (at?: SignPlacement): string | null =>
  at
    ? `translate(${at.x} ${at.y}) rotate(${at.turn}) scale(${at.scaleX} ${at.scaleY})`
    : null;

/** A road sign, drawn from its description. Its name is said beside it. */
@Component({
  selector: 'cr-sign',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 100 100"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() || null"
      [attr.aria-hidden]="label() ? null : 'true'"
      focusable="false"
    >
      @for (shape of shapes(); track $index) {
        @if (shape.kind === 'path') {
          <path
            [attr.d]="shape.d"
            [attr.transform]="shape.place"
            [attr.class]="shape.paint"
            [attr.stroke-width]="shape.width ?? null"
          />
        } @else {
          <text
            text-anchor="middle"
            dominant-baseline="central"
            [attr.transform]="shape.place"
            [attr.font-size]="shape.size"
            [attr.class]="shape.paint"
          >
            {{ shape.words }}
          </text>
        }
      }
    </svg>
  `,
  styleUrl: './sign-picture.scss',
})
export class SignPicture {
  readonly code = input.required<SignCode>();
  /** Its name, where nothing else on the page says it. */
  readonly label = input<string>('');

  protected readonly shapes = computed(() =>
    signShapes(SIGN_DRAWINGS[this.code()]).map((shape) => ({
      ...shape,
      place: place(shape.at),
      paint:
        shape.kind === 'words'
          ? `fill-${shape.ink}`
          : `fill-${shape.fill ?? 'none'} stroke-${shape.stroke ?? 'none'}`,
    })),
  );
}
