import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FREE_LIMITS, usageLevel } from '@ah/products/gabes/domain';
import { MAX_TRAILER_BYTES, youtubeId } from '@ah/products/gabes/domain/site';
import { AhButton } from '@ah/ui';
import { SITE_ADMIN } from './site-admin.token';
import { WebsiteI18n } from './website-i18n';

export interface TrailerChange {
  readonly trailerYoutube: string | null;
  readonly trailerVideoUrl: string | null;
}

/**
 * A movie night's trailer (ADR-0041, 2026-12-22): a YouTube link, or an
 * MP4 of up to 50 MB uploaded to the site's storage, with how much of the
 * free plan's 1 GB is used so the owner can choose. One or the other.
 */
@Component({
  selector: 'ga-trailer-field',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let n = copy.t().nights;
    <fieldset class="trailer">
      <legend>{{ n.trailer }}</legend>
      <p class="hint">{{ n.trailerHint }}</p>

      @if (videoUrl(); as url) {
        <video class="preview" [src]="url" controls preload="metadata"></video>
        <p class="hint">{{ n.hasVideo }}</p>
      } @else {
        <label class="field">
          <span>{{ n.youtube }}</span>
          <input
            class="input"
            type="url"
            inputmode="url"
            dir="ltr"
            placeholder="https://youtu.be/…"
            [value]="typed()"
            [attr.aria-invalid]="bad() || null"
            (input)="type($any($event.target).value)"
          />
        </label>
        @if (bad()) {
          <p class="problem" role="alert">{{ n.youtubeBad }}</p>
        } @else if (youtube(); as id) {
          <p class="hint">
            <a
              [href]="'https://www.youtube.com/watch?v=' + id"
              target="_blank"
              rel="noopener"
              dir="ltr"
              >youtube.com/watch?v={{ id }}</a
            >
          </p>
        }
      }

      <div class="actions">
        @if (!youtube()) {
          <label class="upload" [class.busy]="uploading()">
            <input
              type="file"
              accept="video/mp4"
              [disabled]="uploading()"
              (change)="upload($event)"
            />
            <span>{{ uploading() ? n.uploading : n.upload }}</span>
          </label>
        }
        @if (youtube() || videoUrl()) {
          <button ahButton="ghost" type="button" (click)="remove()">
            {{ n.removeTrailer }}
          </button>
        }
      </div>

      @if (fileProblem()) {
        <p class="problem" role="alert">{{ fileProblem() }}</p>
      }
      @if (used() !== null) {
        <p class="storage" [attr.data-level]="level()">
          {{ storageLine() }}
          @if (level() !== 'ok') {
            <br />{{ n.storageHigh }}
          }
        </p>
      }
    </fieldset>
  `,
  styles: `
    .trailer {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: var(--space-3);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
    }
    legend {
      padding-inline: var(--space-1);
      font-weight: var(--font-weight-semibold);
    }
    .hint,
    .storage,
    .problem {
      margin: 0;
      font-size: var(--font-size-200);
    }
    .hint,
    .storage {
      color: var(--color-text-muted);
    }
    .problem,
    .storage[data-level='danger'] {
      color: var(--color-danger-default);
    }
    .storage[data-level='warning'] {
      color: var(--color-text-default);
      font-weight: var(--font-weight-semibold);
    }
    .field {
      display: grid;
      gap: var(--space-1);
    }
    .input {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: var(--control-height-md);
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border-control);
      border-radius: var(--radius-sm);
      background: var(--color-bg-canvas);
      color: var(--color-text-default);
      font: inherit;
    }
    .input[aria-invalid='true'] {
      border-color: var(--color-danger-default);
    }
    .preview {
      inline-size: 100%;
      max-inline-size: 28rem;
      border-radius: var(--radius-sm);
      background: black;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }
    .upload {
      position: relative;
      display: inline-flex;
      align-items: center;
      min-block-size: 2.5rem;
      padding-inline: var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-weight: var(--font-weight-semibold);
      cursor: pointer;
    }
    .upload:focus-within {
      outline: 2px solid var(--color-accent-default);
      outline-offset: 2px;
    }
    .upload.busy {
      cursor: progress;
      opacity: 0.7;
    }
    .upload input {
      position: absolute;
      inset: 0;
      opacity: 0;
      cursor: inherit;
    }
  `,
})
export class TrailerField {
  readonly youtube = input<string | null>(null);
  readonly videoUrl = input<string | null>(null);
  readonly changed = output<TrailerChange>();

  protected readonly copy = inject(WebsiteI18n);
  private readonly remote = inject(SITE_ADMIN);

  /** What the owner is typing, kept while it isn't a video link yet. */
  private readonly draft = signal<string | null>(null);
  protected readonly typed = computed(
    () =>
      this.draft() ??
      (this.youtube() ? `https://youtu.be/${this.youtube()}` : ''),
  );
  protected readonly bad = computed(() => {
    const d = this.draft();
    return !!d && d.trim() !== '' && youtubeId(d) === null;
  });
  protected readonly uploading = signal(false);
  protected readonly fileProblem = signal('');
  protected readonly used = signal<number | null>(null);
  protected readonly level = computed(() =>
    usageLevel(this.used() ?? 0, FREE_LIMITS.storageBytes),
  );
  protected readonly storageLine = computed(() => {
    const used = this.used() ?? 0;
    const limit = FREE_LIMITS.storageBytes;
    return this.copy
      .t()
      .nights.storage(
        this.size(used),
        this.size(limit),
        String(Math.round((used / limit) * 100)),
      );
  });

  constructor() {
    afterNextRender(() => void this.readStorage());
  }

  protected type(value: string): void {
    this.draft.set(value);
    this.fileProblem.set('');
    const id = youtubeId(value);
    if (id) {
      this.changed.emit({ trailerYoutube: id, trailerVideoUrl: null });
    } else if (value.trim() === '' && this.youtube()) {
      this.changed.emit({ trailerYoutube: null, trailerVideoUrl: null });
    }
  }

  protected remove(): void {
    this.draft.set(null);
    this.fileProblem.set('');
    this.changed.emit({ trailerYoutube: null, trailerVideoUrl: null });
  }

  protected async upload(event: Event): Promise<void> {
    const box = event.target as HTMLInputElement;
    const file = box.files?.[0];
    box.value = '';
    if (!file) return;
    const n = this.copy.t().nights;
    if (file.type !== 'video/mp4' && !/\.mp4$/i.test(file.name)) {
      this.fileProblem.set(n.notMp4);
      return;
    }
    if (file.size > MAX_TRAILER_BYTES) {
      this.fileProblem.set(n.tooBig);
      return;
    }
    this.uploading.set(true);
    this.fileProblem.set('');
    try {
      const url = await this.remote.uploadVideo(file, file.name);
      this.draft.set(null);
      this.changed.emit({ trailerYoutube: null, trailerVideoUrl: url });
      await this.readStorage();
    } catch (error) {
      this.fileProblem.set(this.copy.failure(error));
    } finally {
      this.uploading.set(false);
    }
  }

  private size(bytes: number): string {
    const lang = this.copy.lang() === 'ar' ? 'ar-TN' : this.copy.lang();
    const gb = bytes >= 1_000_000_000;
    return new Intl.NumberFormat(lang, {
      style: 'unit',
      unit: gb ? 'gigabyte' : 'megabyte',
      maximumFractionDigits: gb ? 1 : 0,
    }).format(gb ? bytes / 1_000_000_000 : bytes / 1_000_000);
  }

  private async readStorage(): Promise<void> {
    try {
      this.used.set(await this.remote.storageUsed());
    } catch {
      // Not shown: the upload still works, the server checks the size.
    }
  }
}
