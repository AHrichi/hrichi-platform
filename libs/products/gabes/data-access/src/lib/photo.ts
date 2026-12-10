/**
 * A photo made ready on the phone before it's kept or sent (review §3.3):
 * shrunk so its longer side is at most 1600 px, re-encoded as JPEG. The
 * re-encoding drops all EXIF metadata, GPS position included. JPEG
 * because every browser can encode it (Safari may not encode WebP).
 */
export const PHOTO_MAX_EDGE = 1600;
export const PHOTO_QUALITY = 0.8;

export interface PreparedPhoto {
  readonly bytes: ArrayBuffer;
  readonly type: 'image/jpeg';
  readonly width: number;
  readonly height: number;
}

/** The size that fits within `max` on both sides, never larger. */
export function fitWithin(
  width: number,
  height: number,
  max = PHOTO_MAX_EDGE,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The browser pieces used, swappable in tests. */
export interface PhotoTools {
  decode(file: Blob): Promise<{
    width: number;
    height: number;
    draw: (ctx: CanvasDrawingContext, w: number, h: number) => void;
    close(): void;
  }>;
  encode(
    width: number,
    height: number,
    draw: (ctx: CanvasDrawingContext) => void,
  ): Promise<Blob>;
}

export type CanvasDrawingContext = Pick<
  CanvasRenderingContext2D,
  'drawImage' | 'imageSmoothingQuality'
>;

/** The real browser: createImageBitmap and a canvas. */
export const BROWSER_PHOTO_TOOLS: PhotoTools = {
  async decode(file) {
    // `from-image`: a phone photo shot upright stays upright.
    const bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    });
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      close: () => bitmap.close(),
    };
  },
  async encode(width, height, draw) {
    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No 2D canvas');
      draw(ctx as unknown as CanvasDrawingContext);
      return canvas.convertToBlob({
        type: 'image/jpeg',
        quality: PHOTO_QUALITY,
      });
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No 2D canvas');
    draw(ctx);
    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('No JPEG'))),
        'image/jpeg',
        PHOTO_QUALITY,
      ),
    );
  },
};

export async function preparePhoto(
  file: Blob,
  tools: PhotoTools = BROWSER_PHOTO_TOOLS,
): Promise<PreparedPhoto> {
  const image = await tools.decode(file);
  try {
    const size = fitWithin(image.width, image.height);
    const blob = await tools.encode(size.width, size.height, (ctx) => {
      ctx.imageSmoothingQuality = 'high';
      image.draw(ctx, size.width, size.height);
    });
    if (blob.type !== 'image/jpeg') {
      throw new Error(`The browser made ${blob.type || 'nothing'}, not a JPEG`);
    }
    return {
      bytes: await blob.arrayBuffer(),
      type: 'image/jpeg',
      width: size.width,
      height: size.height,
    };
  } finally {
    image.close();
  }
}
