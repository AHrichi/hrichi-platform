import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { type FaqItem, type Lang, text } from '@ah/products/gabes/domain/site';

/** Questions as native disclosure widgets: work without JavaScript. */
@Component({
  selector: 'gs-faq-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="faq">
      @for (f of items(); track $index) {
        <details [attr.name]="'faq'">
          <summary>
            <span>{{ f.q }}</span>
            <span class="plus" aria-hidden="true"></span>
          </summary>
          <p>{{ f.a }}</p>
        </details>
      }
    </div>
  `,
  styles: `
    .faq {
      display: grid;
      gap: 0.6rem;
    }
    details {
      background: #fff;
      border-radius: var(--gs-radius-sm);
      box-shadow: var(--gs-shadow);
    }
    summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      padding: 1.05rem 1.25rem;
      cursor: pointer;
      font-weight: 700;
      list-style: none;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    .plus {
      position: relative;
      inline-size: 1.1rem;
      block-size: 1.1rem;
      flex: none;
    }
    .plus::before,
    .plus::after {
      content: '';
      position: absolute;
      inset: 50% 0 auto;
      block-size: 2px;
      background: var(--accent);
      border-radius: 2px;
      transition: transform 200ms var(--ease);
    }
    .plus::after {
      transform: rotate(90deg);
    }
    details[open] .plus::after {
      transform: rotate(0);
    }
    p {
      margin: 0;
      padding: 0 1.25rem 1.15rem;
      color: rgb(36 21 44 / 78%);
    }
  `,
})
export class FaqList {
  readonly lang = input.required<Lang>();
  readonly faq = input.required<readonly FaqItem[]>();
  protected readonly items = computed(() =>
    this.faq()
      .map((f) => ({ q: text(f.q, this.lang()), a: text(f.a, this.lang()) }))
      .filter((f) => f.q && f.a),
  );
}
