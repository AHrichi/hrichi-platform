import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { preparePhoto } from '@ah/products/gabes/data-access';
import type { Localized } from '@ah/products/gabes/domain';
import type { SiteImage } from '@ah/products/gabes/domain/site';
import { LocField } from './loc-field';
import { SITE_ADMIN } from './site-admin.token';
import { WebsiteI18n } from './website-i18n';

const NO_ALT: Localized = { ar: '', fr: '', en: '' };
let next = 0;

/**
 * A photo for the website: picked on the phone, shrunk and stripped of
 * its GPS position there (preparePhoto), sent to the public `site-media`
 * bucket, then shown here with what it shows in the three languages.
 */
@Component({
  selector: 'ga-image-field',
  imports: [LocField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = copy.t().image;
    <div class="image">
      <p class="label" [id]="id">{{ label() }}</p>
      <div class="pick">
        @if (image(); as img) {
          <img [src]="img.url" alt="" width="160" height="100" loading="lazy" />
        } @else {
          <p class="none">{{ t.none }}</p>
        }
        <div class="buttons">
          <label class="button" [attr.aria-describedby]="id">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              (change)="pick($event)"
              [disabled]="busy()"
            />
            {{ busy() ? t.uploading : image() ? t.replace : t.choose }}
          </label>
          @if (image() && removable()) {
            <button type="button" class="link" (click)="changed.emit(null)">
              {{ t.remove }}
            </button>
          }
        </div>
      </div>
      @if (problem()) {
        <p class="problem" role="alert">{{ problem() }}</p>
      }
      @if (withAlt() && image(); as img) {
        <ga-loc-field
          [label]="t.alt"
          [hint]="t.altHint"
          [value]="img.alt"
          [max]="160"
          (changed)="changed.emit({ url: img.url, alt: $event })"
        />
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .label {
      margin: 0 0 var(--space-1);
      font-weight: var(--font-weight-semibold);
    }
    .pick {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: center;
      margin-block-end: var(--space-2);
    }
    img {
      inline-size: 10rem;
      block-size: 6.25rem;
      object-fit: cover;
      border-radius: var(--radius-sm);
      border: 1px solid var(--color-border-default);
      background: var(--color-bg-raised);
    }
    .none {
      margin: 0;
      inline-size: 10rem;
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }
    .button {
      position: relative;
      display: inline-flex;
      align-items: center;
      min-block-size: var(--space-8);
      padding-inline: var(--space-4);
      border: 1px solid var(--color-border-control);
      border-radius: var(--radius-sm);
      background: var(--color-bg-surface);
      font-weight: var(--font-weight-medium);
      cursor: pointer;
    }
    .button:focus-within {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .button input {
      position: absolute;
      inset: 0;
      opacity: 0;
      cursor: pointer;
    }
    .link {
      min-block-size: var(--space-8);
      border: 0;
      background: none;
      color: var(--color-danger-default);
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }
    .problem {
      margin: 0 0 var(--space-2);
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-sm);
      background: var(--color-danger-subtle);
    }
  `,
})
export class ImageField {
  protected readonly copy = inject(WebsiteI18n);
  private readonly remote = inject(SITE_ADMIN);

  readonly label = input.required<string>();
  readonly image = input<SiteImage | null>(null);
  readonly withAlt = input(true);
  readonly removable = input(true);
  readonly changed = output<SiteImage | null>();

  protected readonly id = `img-${++next}`;
  protected readonly busy = signal(false);
  protected readonly problem = signal('');

  protected async pick(event: Event): Promise<void> {
    const box = event.target as HTMLInputElement;
    const file = box.files?.[0];
    box.value = '';
    if (!file) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      const photo = await preparePhoto(file);
      const url = await this.remote.uploadImage(photo.bytes, file.name);
      this.changed.emit({ url, alt: this.image()?.alt ?? NO_ALT });
    } catch (error) {
      this.problem.set(
        error instanceof Error && error.name === 'RemoteError'
          ? this.copy.failure(error)
          : this.copy.t().image.failed,
      );
    } finally {
      this.busy.set(false);
    }
  }
}
