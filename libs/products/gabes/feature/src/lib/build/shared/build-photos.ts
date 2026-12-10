import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildIcon } from './build-icon';
import { CameraView } from './camera-view';

/**
 * Photos kept on this phone (shrunk, without their location). Take one with
 * the camera inside the app, or pick one already on the phone; where the
 * browser gives no camera, the phone's own camera app opens instead.
 * Photos taken on another phone show once they're on this one.
 */
@Component({
  selector: 'ga-build-photos',
  imports: [BuildIcon, CameraView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = i18n.t().common;
    <div class="photos">
      @for (p of urls(); track p.id) {
        <img [src]="p.url" alt="" width="96" height="96" />
      }
      @if (editable()) {
        <button type="button" class="pick" (click)="openCamera()">
          <ga-icon name="camera" />
          <span>{{ c.takePhoto }}</span>
        </button>
        <label class="pick">
          <input type="file" accept="image/*" (change)="pick($event)" />
          <span>{{ c.choosePhoto }}</span>
        </label>
        <!-- Where the in-app camera can't open: the phone's camera app. -->
        <input
          #appCamera
          class="hidden"
          type="file"
          accept="image/*"
          capture="environment"
          tabindex="-1"
          aria-hidden="true"
          (change)="pick($event)"
        />
      }
    </div>
    @if (failed()) {
      <p class="problem" role="alert">{{ c.photoFailed }}</p>
    }

    <dialog
      #dialog
      class="camera"
      [attr.aria-label]="c.camera.title"
      (close)="cameraOpen.set(false)"
    >
      @if (cameraOpen()) {
        <ga-camera-view #view class="live" />
        @switch (view.state()) {
          @case ('denied') {
            <div class="note" role="alert">
              <p>{{ c.camera.denied }}</p>
              <button type="button" class="text" (click)="useAppCamera()">
                {{ c.camera.useApp }}
              </button>
            </div>
          }
          @case ('missing') {
            <div class="note" role="alert">
              <p>{{ c.camera.missing }}</p>
              <button type="button" class="text" (click)="useAppCamera()">
                {{ c.camera.useApp }}
              </button>
            </div>
          }
        }
        <p class="taken" role="status">
          {{ taken() > 0 ? c.camera.taken(i18n.n(taken(), 0)) : '' }}
        </p>
        <div class="bar">
          <button
            type="button"
            class="round"
            [attr.aria-label]="c.camera.close"
            (click)="closeCamera()"
          >
            <ga-icon name="close" />
          </button>
          <button
            type="button"
            class="shutter"
            [attr.aria-label]="c.camera.take"
            [disabled]="view.state() !== 'on' || busy()"
            (click)="shoot(view)"
          ></button>
          <button
            type="button"
            class="round"
            [attr.aria-label]="c.camera.flip"
            [disabled]="view.state() !== 'on'"
            (click)="view.flip()"
          >
            <ga-icon name="flip" />
          </button>
        </div>
      }
    </dialog>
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
      gap: var(--space-2);
      align-items: center;
      min-block-size: var(--space-8);
      padding-inline: var(--space-3);
      border: 1px dashed var(--color-border-control);
      border-radius: var(--radius-sm);
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .pick:focus-within,
    .pick:focus-visible {
      outline: 2px solid var(--color-focus-ring, currentColor);
      outline-offset: 2px;
    }
    .pick input,
    .hidden {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      opacity: 0;
      pointer-events: none;
    }
    .problem {
      margin: var(--space-2) 0 0;
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-sm);
      background: var(--color-danger-subtle);
    }

    .camera {
      inline-size: 100vw;
      max-inline-size: 100vw;
      block-size: 100dvh;
      max-block-size: 100dvh;
      margin: 0;
      padding: 0;
      border: 0;
      background: var(--color-neutral-950);
      color: var(--color-neutral-0);
    }
    .camera::backdrop {
      background: var(--color-neutral-950);
    }
    .live {
      position: absolute;
      inset: 0;
    }
    .note {
      position: absolute;
      inset-inline: var(--space-4);
      inset-block-start: 30%;
      padding: var(--space-4);
      border-radius: var(--radius-md);
      background: rgb(15 15 18 / 0.75);
      text-align: center;
    }
    .text {
      min-block-size: 2.75rem;
      padding-inline: var(--space-4);
      border: 1px solid var(--color-neutral-0);
      border-radius: var(--radius-pill);
      background: none;
      color: var(--color-neutral-0);
      font: inherit;
    }
    .taken {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 7.5rem;
      margin: 0;
      text-align: center;
      text-shadow: 0 1px 3px var(--color-neutral-950);
    }
    .bar {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 0;
      display: flex;
      justify-content: space-around;
      align-items: center;
      padding: var(--space-4) var(--space-4)
        calc(var(--space-5) + env(safe-area-inset-bottom));
      background: linear-gradient(transparent, rgb(15 15 18 / 0.6));
    }
    .round {
      display: grid;
      place-items: center;
      inline-size: 3rem;
      block-size: 3rem;
      border: 0;
      border-radius: 50%;
      background: rgb(255 255 255 / 0.2);
      color: var(--color-neutral-0);
      font-size: 1rem;
    }
    .shutter {
      inline-size: 4.5rem;
      block-size: 4.5rem;
      border: 4px solid var(--color-neutral-0);
      border-radius: 50%;
      background: rgb(255 255 255 / 0.85);
      box-shadow: 0 0 0 3px rgb(15 15 18 / 0.3);
    }
    .shutter:active:not(:disabled) {
      transform: scale(0.92);
    }
    .round:disabled,
    .shutter:disabled {
      opacity: 0.4;
    }
    button:focus-visible {
      outline: 3px solid var(--color-neutral-0);
      outline-offset: 3px;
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
  protected readonly cameraOpen = signal(false);
  protected readonly busy = signal(false);
  /** Photos taken since the camera opened. */
  protected readonly taken = signal(0);

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly appCamera =
    viewChild<ElementRef<HTMLInputElement>>('appCamera');

  constructor() {
    effect(() => {
      const ids = this.ids();
      void Promise.all(
        ids.map(async (id) => ({
          id,
          url: await this.store.photoUrl(id).catch(() => null),
        })),
      ).then((list) =>
        this.urls.set(
          list.filter((p): p is { id: string; url: string } => p.url !== null),
        ),
      );
    });
  }

  protected openCamera(): void {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.useAppCamera();
      return;
    }
    this.failed.set(false);
    this.taken.set(0);
    this.cameraOpen.set(true);
    this.dialog()?.nativeElement.showModal();
  }

  protected closeCamera(): void {
    this.dialog()?.nativeElement.close();
  }

  protected useAppCamera(): void {
    this.closeCamera();
    this.appCamera()?.nativeElement.click();
  }

  /** Takes a photo and keeps the camera open for the next one. */
  protected async shoot(view: CameraView): Promise<void> {
    this.busy.set(true);
    try {
      const blob = await view.snapshot();
      if (!blob) return;
      await this.keep(blob);
      this.taken.update((n) => n + 1);
    } finally {
      this.busy.set(false);
    }
  }

  protected async pick(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (file) await this.keep(file);
  }

  private async keep(photo: Blob): Promise<void> {
    this.failed.set(false);
    try {
      this.added.emit(await this.store.addPhoto(photo));
    } catch {
      this.failed.set(true);
    }
  }
}
