import { ticketCodeFrom } from '@ah/products/gabes/domain';
import { encode } from 'uqr';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsqrOf, qrEngine, readQrPixels } from './ticket-scanner';

const TICKET =
  'https://gabes-adventure.ahmed-hrichi.workers.dev/fr/billet?code=DEMG7TQ2';

/** A ticket's QR code as a camera frame: RGBA, with a quiet zone. */
function frameOf(text: string, opts: { scale?: number; light?: boolean } = {}) {
  const { data } = encode(text, { border: 0 });
  const scale = opts.scale ?? 6;
  const quiet = 4;
  const n = data.length + quiet * 2;
  const size = n * scale;
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const row = Math.floor(y / scale) - quiet;
      const col = Math.floor(x / scale) - quiet;
      const dark = !!data[row]?.[col];
      // `light`: a light code on a dark ground, as a dark ticket design prints it.
      const ink = dark !== !!opts.light ? 20 : 235;
      const i = (y * size + x) * 4;
      pixels.set([ink, ink, ink, 255], i);
    }
  }
  return { pixels, size };
}

async function jsqr() {
  return jsqrOf(await import('jsqr'));
}

afterEach(() => vi.unstubAllGlobals());

describe('reading a ticket with jsQR (iPhones, ADR-0045)', () => {
  it('reads the ticket page’s address, and the gate finds the code in it', async () => {
    const { pixels, size } = frameOf(TICKET);
    const text = readQrPixels(await jsqr(), pixels, size, size);
    expect(text).toBe(TICKET);
    expect(ticketCodeFrom(text ?? '')).toBe('DEMG7TQ2');
  });

  it('reads a light code on a dark ticket too', async () => {
    const { pixels, size } = frameOf(TICKET, { light: true });
    expect(readQrPixels(await jsqr(), pixels, size, size)).toBe(TICKET);
  });

  it('finds nothing in a frame with no code', async () => {
    const size = 120;
    const blank = new Uint8ClampedArray(size * size * 4).fill(200);
    expect(readQrPixels(await jsqr(), blank, size, size)).toBeNull();
  });

  it('takes jsQR however the bundler wraps it', () => {
    const fn = () => null;
    expect(jsqrOf({ default: fn })).toBe(fn);
    expect(jsqrOf({ default: { default: fn } })).toBe(fn);
    expect(() => jsqrOf({})).toThrow('jsQR did not load');
  });
});

describe('which reader the gate uses', () => {
  it('needs a camera', () => {
    vi.stubGlobal('navigator', {});
    expect(qrEngine()).toBeNull();
  });

  it('uses the browser’s own reader where there is one, jsQR otherwise', () => {
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: () => Promise.resolve() },
    });
    vi.stubGlobal('BarcodeDetector', undefined);
    expect(qrEngine()).toBe('js');
    vi.stubGlobal('BarcodeDetector', class {});
    expect(qrEngine()).toBe('native');
  });
});
