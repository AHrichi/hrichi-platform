import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';

export type CameraState = 'starting' | 'on' | 'denied' | 'missing';
export type Facing = 'environment' | 'user';

/**
 * The phone's camera, live, in the page: the back camera first. What goes
 * inside the element (a cross to aim with) is drawn over the picture.
 * The camera stops when the view goes.
 */
@Component({
  selector: 'ga-camera-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <video
      #video
      autoplay
      muted
      playsinline
      [class.mirror]="facing() === 'user'"
    ></video>
    <ng-content />
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      overflow: hidden;
      background: var(--color-neutral-950);
    }
    video {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .mirror {
      transform: scaleX(-1);
    }
  `,
})
export class CameraView {
  readonly state = signal<CameraState>('starting');
  readonly facing = signal<Facing>('environment');

  private readonly video =
    viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private stream: MediaStream | null = null;
  private gone = false;

  constructor() {
    afterNextRender(() => void this.start());
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      this.stop();
    });
  }

  /** Switches between the back and the front camera. */
  flip(): void {
    this.facing.update((f) => (f === 'environment' ? 'user' : 'environment'));
    void this.start();
  }

  private async start(): Promise<void> {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      this.state.set('missing');
      return;
    }
    this.state.set('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: this.facing() },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      if (this.gone) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const video = this.video().nativeElement;
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      this.state.set('on');
    } catch (error) {
      const name = (error as DOMException | null)?.name;
      this.state.set(
        name === 'NotFoundError' || name === 'OverconstrainedError'
          ? 'missing'
          : 'denied',
      );
    }
  }

  private stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  /** The picture now, as a JPEG; null before the camera shows anything. */
  snapshot(): Promise<Blob | null> {
    const video = this.video().nativeElement;
    if (!video.videoWidth || !video.videoHeight) return Promise.resolve(null);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const g = canvas.getContext('2d');
    if (!g) return Promise.resolve(null);
    if (this.facing() === 'user') {
      g.translate(canvas.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(video, 0, 0);
    return new Promise((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9),
    );
  }
}
