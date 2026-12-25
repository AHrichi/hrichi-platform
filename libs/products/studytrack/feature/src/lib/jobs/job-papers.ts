import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  model,
  signal,
} from '@angular/core';
import { jobTextKey } from '@ah/products/studytrack/domain';
import { AhButton, AhModal, AhSegmentedControl } from '@ah/ui';
import { StudyStore } from '../state/study-store';
import { CV_ZOOMS, CvPages } from './cv-pages';
import { jobName } from './job-copy';
import { JobFiles } from './job-files';

/** What the viewer shows of an application. */
export type Paper = 'cv' | 'letter';

/** The application whose papers are open, and the one shown first. */
export interface OpenPaper {
  readonly id: string;
  readonly show: Paper;
}

const PAPERS: readonly { readonly value: Paper; readonly label: string }[] = [
  { value: 'cv', label: 'CV' },
  { value: 'letter', label: 'Cover letter' },
];

/**
 * The CV and the cover letter of an application, to read as the company
 * does, without leaving the app (ADR-0063).
 */
@Component({
  selector: 'st-job-papers',
  imports: [AhButton, AhModal, AhSegmentedControl, CvPages],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      size="lg"
      eyebrow="Your application"
      closeLabel="Close"
      [title]="view()?.title ?? ''"
      [open]="!!view()"
      (openChange)="$event || paper.set(null)"
    >
      @if (view(); as v) {
        @if (v.papers.length > 1 || (v.show === 'cv' && cv()?.pdf)) {
          <div class="bar">
            @if (v.papers.length > 1) {
              <ah-segmented-control
                label="What to read"
                [options]="v.papers"
                [value]="v.show"
                (valueChange)="paper.set({ id: v.id, show: $event })"
              />
            }
            @if (v.show === 'cv' && cv()?.pdf) {
              <div class="zoom">
                <button
                  ahButton="secondary"
                  size="sm"
                  type="button"
                  aria-label="Smaller"
                  [disabled]="zoom() === 0"
                  (click)="zoom.set(zoom() - 1)"
                >
                  −
                </button>
                <button
                  ahButton="secondary"
                  size="sm"
                  type="button"
                  aria-label="Larger"
                  [disabled]="zoom() === largest"
                  (click)="zoom.set(zoom() + 1)"
                >
                  +
                </button>
              </div>
            }
          </div>
        }
        @if (v.show === 'letter') {
          <div
            class="sheet letter"
            role="region"
            aria-label="Cover letter"
            tabindex="0"
          >
            <p dir="auto">{{ v.letter }}</p>
          </div>
        } @else if (cv(); as file) {
          @if (file.pdf) {
            <st-cv-pages class="sheet" [file]="file.blob" [zoom]="zoom()" />
          } @else {
            <p class="st-empty">
              {{ file.name }} is a Word document, which can't be shown here.
              Download it to open it in Word. A CV kept as a PDF opens here.
            </p>
          }
        } @else if (cv() === null) {
          <p class="st-empty">
            {{ v.cvName }} is on the device where you added it. Open Study Track
            there to read it, or add the file here too, on the application's
            page.
          </p>
        }
      }
      <div modal-actions class="st-row">
        @if (view(); as v) {
          @if (v.show === 'letter') {
            <button ahButton="secondary" type="button" (click)="copy(v.letter)">
              Copy the letter
            </button>
          } @else if (cv(); as file) {
            <a
              ahButton="secondary"
              [href]="file.url"
              [attr.download]="file.name"
              >Download</a
            >
          }
        }
        <button ahButton type="button" (click)="paper.set(null)">Done</button>
      </div>
    </ah-modal>
  `,
  styles: `
    .bar,
    .zoom {
      display: flex;
      gap: var(--space-2);
      align-items: center;
    }

    .zoom {
      margin-inline-start: auto;
    }

    // As tall as the dialog lets it, whichever paper it holds.
    .sheet {
      flex: 1 1 44rem;
      min-block-size: 0;
    }

    .letter {
      overflow: auto;
      padding: var(--space-5);
      border: var(--border-width-hairline) solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);

      &:focus-visible {
        outline: var(--focus-ring-width) solid var(--color-focus-ring);
      }

      p {
        max-inline-size: 65ch;
        margin: 0 auto;
        line-height: var(--font-line-height-normal);
        white-space: pre-line;
        overflow-wrap: anywhere;
      }
    }

    .st-empty {
      overflow-wrap: anywhere;
    }
  `,
})
export class JobPapers {
  private readonly store = inject(StudyStore);
  private readonly files = inject(JobFiles);
  /** What is open; null for nothing. */
  readonly paper = model<OpenPaper | null>(null);

  protected readonly largest = CV_ZOOMS.length - 1;
  protected readonly zoom = signal(0);
  private readonly id = computed(() => this.paper()?.id ?? null);
  /** The CV's file; null when it isn't here, undefined while it's read. */
  protected readonly cv = signal<
    | {
        readonly name: string;
        readonly blob: Blob;
        readonly url: string;
        readonly pdf: boolean;
      }
    | null
    | undefined
  >(undefined);

  protected readonly view = computed(() => {
    const paper = this.paper();
    const { apps, jobs, jt } = this.store.state();
    const app = apps.find((a) => a.id === paper?.id);
    if (!paper || !app) return null;
    const cvName = jobs[app.id]?.cv ?? '';
    const letter = jt[jobTextKey(app.id, 'letter')]?.trim() ?? '';
    const papers = PAPERS.filter((p) => (p.value === 'cv' ? cvName : letter));
    // One that went away while it was open gives way to the other.
    const show = papers.find((p) => p.value === paper.show) ?? papers[0];
    if (!show) return null;
    return {
      id: app.id,
      title: jobName(app),
      papers,
      show: show.value,
      cvName,
      letter,
    };
  });

  constructor() {
    effect((onCleanup) => {
      const id = this.id();
      this.cv.set(undefined);
      this.zoom.set(0);
      if (!id) return;
      let current = true;
      let url = '';
      onCleanup(() => {
        current = false;
        if (url) URL.revokeObjectURL(url);
      });
      void this.files.get(id).then((file) => {
        if (!current) return;
        url = file ? URL.createObjectURL(file.blob) : '';
        this.cv.set(
          file && {
            name: file.name,
            blob: file.blob,
            url,
            pdf: file.blob.type === 'application/pdf',
          },
        );
      });
    });
  }

  protected async copy(words: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(words);
      this.store.say('Cover letter: copied');
    } catch {
      this.store.say('Copy was blocked: select the text and copy it');
    }
  }
}
