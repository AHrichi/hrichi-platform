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

/** jsQR's decoder: RGBA pixels in, the code's text out. */
export type QrDecode = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { inversionAttempts?: 'dontInvert' | 'attemptBoth' },
) => { data: string } | null;

/**
 * How this browser reads QR codes: its own reader (`native`), or jsQR in
 * the page (`js`, iPhones and desktops); null with no camera at all.
 */
export function qrEngine(): 'native' | 'js' | null {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia)
    return null;
  return detectorClass() ? 'native' : 'js';
}

/** Whether this browser can read QR codes with the camera. */
export function canScanQr(): boolean {
  return qrEngine() !== null;
}

/** The text of the QR code in a frame's pixels, or null. */
export function readQrPixels(
  decode: QrDecode,
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  // Both ways round: a ticket design may print a light code on a dark ground.
  return (
    decode(pixels, width, height, { inversionAttempts: 'attemptBoth' })?.data ||
    null
  );
}

/** jsQR is CommonJS: its default export, however the bundler wraps it. */
export function jsqrOf(mod: unknown): QrDecode {
  const m = mod as { default?: unknown };
  const fn =
    typeof m.default === 'function'
      ? m.default
      : (m.default as { default?: unknown } | undefined)?.default;
  if (typeof fn !== 'function') throw new Error('jsQR did not load');
  return fn as QrDecode;
}

/** A frame's longest side for jsQR: enough for a ticket held at the camera. */
const JS_FRAME_PX = 640;
const SCAN_EVERY_MS = 200;
/** The same code held in front of the camera is read once. */
const SAME_CODE_MS = 4000;

type FrameReader = (video: HTMLVideoElement) => Promise<string | null>;

async function frameReader(): Promise<FrameReader | null> {
  const Detector = detectorClass();
  if (Detector) {
    const detector = new Detector({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  // Only phones without a reader load it (46 kB compressed); the service
  // worker keeps it with the other files, so it works with no signal.
  const decode = jsqrOf(await import('jsqr'));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  return async (video) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    const scale = Math.min(1, JS_FRAME_PX / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return readQrPixels(decode, frame.data, frame.width, frame.height);
  };
}

/**
 * Reads tickets' QR codes with the back camera, one after the other
 * (ADR-0045): the camera stays on between tickets so the queue moves.
 * Like the greenhouse badge scanner, but it doesn't stop at the first code,
 * and where the browser has no reader of its own (iPhone), jsQR reads.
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
    if (!canScanQr()) {
      this.refused.emit();
      return;
    }
    let read: FrameReader | null;
    try {
      read = await frameReader();
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
    } catch {
      // Refused, no camera, or the reader didn't load.
      this.stop();
      this.refused.emit();
      return;
    }
    if (!read) {
      this.stop();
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
    const reader = read;
    const tick = async () => {
      if (!this.active()) return;
      try {
        const code = await reader(video);
        const now = Date.now();
        if (
          code &&
          (code !== this.last.code || now - this.last.at > SAME_CODE_MS)
        ) {
          this.last = { code, at: now };
          this.scanned.emit(code);
        } else if (code) {
          this.last = { ...this.last, at: now };
        }
      } catch {
        // A frame that couldn't be read; try the next one.
      }
      if (this.active()) this.timer = setTimeout(tick, SCAN_EVERY_MS);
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
