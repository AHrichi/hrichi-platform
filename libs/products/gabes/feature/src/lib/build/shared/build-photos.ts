import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';

/**
 * Photos kept on this phone (shrunk, without their location), with a
 * button to take or pick another. Photos taken on another phone show once
 * they're on this one.
 */
@Component({
  selector: 'ga-build-photos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = i18n.t().common;
    <div class="photos">
      @for (p of urls(); track p.id) {
        <img [src]="p.url" alt="" width="96" height="96" />
      }
      @if (editable()) {
        <label class="pick">
          <input
            type="file"
            accept="image/*"
            capture="environment"
            (change)="pick($event)"
          />
          <span>{{ c.addPhoto }}</span>
        </label>
      }
    </div>
    @if (failed()) {
      <p class="problem" role="alert">{{ c.photoFailed }}</p>
    }
  `,
  styles: `
    .photos {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }
    img {
      inline-size: 6rem;
      block-size: 6rem;
      object-fit: cover;
      border-radius: var(--radius-sm);
      border: 1px solid var(--color-border-default);
    }
    .pick {
      display: inline-flex;
      align-items: center;
      min-block-size: var(--space-8);
      padding-inline: var(--space-3);
      border: 1px dashed var(--color-border-control);
      border-radius: var(--radius-sm);
      cursor: pointer;
    }
    .pick:focus-within {
      outline: 2px solid var(--color-focus-ring, currentColor);
      outline-offset: 2px;
    }
    .pick input {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      opacity: 0;
    }
    .problem {
      margin: var(--space-2) 0 0;
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-sm);
      background: var(--color-danger-subtle);
    }
  `,
})
export class BuildPhotos {
  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);

  readonly ids = input<readonly string[]>([]);
  readonly editable = input(true);
  readonly added = output<string>();

  protected readonly urls = signal<{ id: string; url: string }[]>([]);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      const ids = this.ids();
      void Promise.all(
        ids.map(async (id) => ({ id, url: await this.store.photoUrl(id) })),
      ).then((list) => {
        this.revoke();
        this.urls.set(
          list.filter((p): p is { id: string; url: string } => p.url !== null),
        );
      });
    });
    inject(DestroyRef).onDestroy(() => this.revoke());
  }

  protected async pick(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    this.failed.set(false);
    try {
      this.added.emit(await this.store.addPhoto(file));
    } catch {
      this.failed.set(true);
    }
  }

  private revoke(): void {
    for (const p of this.urls()) URL.revokeObjectURL(p.url);
  }
}
