import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AhButton } from '@ah/ui';

/** The Shape Detection API, where the browser has it (Chrome on Android). */
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type BarcodeDetectorCtor = new (options: {
  formats: string[];
}) => BarcodeDetectorLike;

function detectorClass(): BarcodeDetectorCtor | null {
  const ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor })
    .BarcodeDetector;
  return typeof ctor === 'function' ? ctor : null;
}

/** Whether this browser reads QR codes with the camera. */
export function canScanQr(): boolean {
  return (
    detectorClass() !== null &&
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

const SCAN_EVERY_MS = 200;
/** The same code held in front of the camera is read once. */
const SAME_CODE_MS = 4000;

/**
 * Reads tickets' QR codes with the back camera, one after the other
 * (ADR-0045): the camera stays on between tickets so the queue moves.
 * Like the greenhouse badge scanner, but it doesn't stop at the first code.
 */
@Component({
  selector: 'ga-ticket-scanner',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ticket-scanner.html',
  styleUrl: './ticket-scanner.scss',
})
export class TicketScanner {
  readonly scanLabel = input.required<string>();
  readonly stopLabel = input.required<string>();
  readonly hint = input.required<string>();
  readonly scanned = output<string>();
  /** The camera was refused, or there is none. */
  readonly refused = output<void>();

  protected readonly active = signal(false);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private last = { code: '', at: 0 };

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected async start(): Promise<void> {
    const Detector = detectorClass();
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      this.refused.emit();
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
    } catch {
      this.refused.emit();
      return;
    }
    this.active.set(true);
    // The <video> renders once `active` is true.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const video = this.video()?.nativeElement;
    if (!video) {
      this.stop();
      return;
    }
    video.srcObject = this.stream;
    await video.play().catch(() => undefined);
    const detector = new Detector({ formats: ['qr_code'] });
    const tick = async () => {
      if (!this.active()) return;
      try {
        const [found] = await detector.detect(video);
        const now = Date.now();
        if (
          found?.rawValue &&
          (found.rawValue !== this.last.code ||
            now - this.last.at > SAME_CODE_MS)
        ) {
          this.last = { code: found.rawValue, at: now };
          this.scanned.emit(found.rawValue);
        } else if (found?.rawValue) {
          this.last = { ...this.last, at: now };
        }
      } catch {
        // A frame that couldn't be read; try the next one.
      }
      this.timer = setTimeout(tick, SCAN_EVERY_MS);
    };
    void tick();
  }

  protected stop(): void {
    this.active.set(false);
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
  }
}
