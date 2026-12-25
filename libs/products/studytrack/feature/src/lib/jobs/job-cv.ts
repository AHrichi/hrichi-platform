import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { type CvResult, JobFiles, type StoredCv } from './job-files';

const SAID: Record<Exclude<CvResult, 'saved'>, string> = {
  'wrong-kind': 'Pick a PDF or a Word document (.docx)',
  'too-big': 'That file is over 10 MB',
  'no-storage': 'This browser has no room to keep it',
};

/** `84 kB`, `1.2 MB`. */
function size(bytes: number): string {
  return bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} kB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/**
 * The CV sent with an application: its file, kept on this device only, and
 * its name, which every device knows.
 */
@Component({
  selector: 'st-job-cv',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cv(); as file) {
      <p class="file">
        <b>{{ file.name }}</b>
        <span class="st-small st-muted st-num">{{ file.size }}</span>
      </p>
    } @else if (elsewhere(); as name) {
      <p class="file">
        <b>{{ name }}</b>
      </p>
      <p class="st-small st-muted">
        The file is on the device where you added it.
      </p>
    } @else {
      <p class="st-small st-muted">
        Keep the CV you made for this job, so you know what they read.
      </p>
    }
    <div class="st-row">
      @if (cv(); as file) {
        <button
          ahButton="secondary"
          size="sm"
          type="button"
          (click)="view.emit()"
        >
          View<span class="ah-visually-hidden"> the CV</span>
        </button>
        <a
          ahButton="secondary"
          size="sm"
          [href]="file.url"
          [attr.download]="file.name"
          >Download</a
        >
      }
      <label class="pick" [class.busy]="busy()">
        <input
          class="ah-visually-hidden"
          type="file"
          accept="application/pdf,.pdf,.docx"
          [disabled]="busy()"
          (change)="take($event)"
        />
        {{ busy() ? 'Saving…' : cv() ? 'Replace it' : 'Add the CV' }}
      </label>
      @if (cv() || elsewhere()) {
        <button ahButton="ghost" size="sm" type="button" (click)="remove()">
          Remove<span class="ah-visually-hidden"> the CV</span>
        </button>
      }
    </div>
    <p class="st-small st-muted note">
      PDF or Word. The file stays on this device: it isn't synced, and it isn't
      in the backup.
    </p>
  `,
  styles: `
    p {
      margin: 0 0 var(--space-3);
    }

    .file {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-2);
      align-items: baseline;
      overflow-wrap: anywhere;
    }

    .note {
      margin: var(--space-3) 0 0;
    }

    .pick {
      display: inline-flex;
      align-items: center;
      min-block-size: var(--control-height-sm);
      padding-inline: var(--space-3);
      border: var(--border-width-hairline) solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
      font-size: var(--font-size-200);
      font-weight: var(--font-weight-semibold);
      cursor: pointer;

      &:hover {
        border-color: var(--color-text-default);
      }

      &:focus-within {
        outline: var(--focus-ring-width) solid var(--color-focus-ring);
        outline-offset: var(--focus-ring-offset);
      }

      &.busy {
        cursor: progress;
      }
    }
  `,
})
export class JobCv {
  private readonly files = inject(JobFiles);
  private readonly actions = inject(StudyActions);
  private readonly store = inject(StudyStore);
  /** The application's id. */
  readonly id = input.required<string>();
  /** Asked to read it. */
  readonly view = output<void>();

  /** The file here, with an address to download it from while it's shown. */
  protected readonly cv = signal<{
    readonly name: string;
    readonly size: string;
    readonly url: string;
  } | null>(null);
  protected readonly busy = signal(false);
  /** The CV's name, when its file isn't here. */
  protected readonly elsewhere = computed(() =>
    this.cv() ? null : (this.store.state().jobs[this.id()]?.cv ?? null),
  );
  private url: string | null = null;

  constructor() {
    effect((onCleanup) => {
      const id = this.id();
      let current = true;
      onCleanup(() => (current = false));
      void this.files.get(id).then((file) => {
        if (current) this.show(file);
      });
    });
    inject(DestroyRef).onDestroy(() => this.release());
  }

  private release(): void {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }

  private show(file: StoredCv | null): void {
    this.release();
    this.url = file ? URL.createObjectURL(file.blob) : null;
    this.cv.set(
      file && this.url
        ? { name: file.name, size: size(file.size), url: this.url }
        : null,
    );
  }

  protected async take(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    const id = this.id();
    this.busy.set(true);
    try {
      const result = await this.files.put(id, file);
      if (result !== 'saved') {
        this.store.say(SAID[result]);
        return;
      }
      this.actions.setJobCv(id, file.name);
      this.store.say('CV kept on this device');
      if (id === this.id()) this.show(await this.files.get(id));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const id = this.id();
    try {
      if (this.cv()) await this.files.remove(id);
    } catch {
      this.store.say("The file couldn't be removed. Try again.");
      return;
    }
    this.actions.setJobCv(id, null);
    if (id === this.id()) this.show(null);
  }
}
