import {
  rasterFor,
  roughMeasure,
  SIGN_FONT,
  type TextMeasure,
} from '@ah/products/gabes/domain/signs';

/**
 * Measuring and exporting signs in the browser. The SVG drawn on screen is
 * the source of every file: SVG as it is (millimetre sized), PNG drawn from
 * it at the sign's size, PDF one page of that size holding the PNG.
 */

/** A text measurer backed by a canvas in the sign's font; cached. */
export function canvasMeasure(): TextMeasure {
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = globalThis.document?.createElement('canvas').getContext('2d') ?? null;
  } catch {
    ctx = null;
  }
  if (!ctx) return roughMeasure;
  const cache = new Map<string, number>();
  const context = ctx;
  return (text, sizeMm, bold) => {
    const key = `${bold ? 'b' : 'r'}|${text}`;
    let em = cache.get(key);
    if (em === undefined) {
      context.font = `${bold ? 700 : 400} 100px ${SIGN_FONT}`;
      em = context.measureText(text).width / 100;
      cache.set(key, em);
    }
    return em * sizeMm;
  };
}

/**
 * The drawing as a standalone SVG file: editor-only marks removed, images
 * carried inside as data URLs (`images` maps each on-screen URL to its data
 * URL), Angular's attributes gone.
 */
export function svgFile(
  svg: SVGSVGElement,
  images: Readonly<Record<string, string>>,
): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  for (const el of Array.from(copy.querySelectorAll('[data-edit-only]')))
    el.remove();
  const walker = copy.ownerDocument.createTreeWalker(
    copy,
    NodeFilter.SHOW_COMMENT,
  );
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  for (const c of comments) c.parentNode?.removeChild(c);
  for (const el of [copy, ...Array.from(copy.querySelectorAll('*'))]) {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('_ng') || attr.name.startsWith('ng-')) {
        el.removeAttribute(attr.name);
      }
    }
  }
  copy.removeAttribute('role');
  copy.removeAttribute('aria-label');
  for (const img of Array.from(copy.querySelectorAll('image'))) {
    const href = img.getAttribute('href') ?? '';
    const data = images[href];
    if (data) img.setAttribute('href', data);
  }
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const xml = new XMLSerializer().serializeToString(copy);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${xml}\n`;
}

/** The SVG file drawn onto a canvas of `widthPx` × `heightPx`. */
export async function rasterize(
  svg: string,
  widthPx: number,
  heightPx: number,
): Promise<HTMLCanvasElement> {
  // A data URL, not a blob one: the app's CSP allows `data:` images only.
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  {
    const img = new Image();
    img.width = widthPx;
    img.height = heightPx;
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no-canvas');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);
    return canvas;
  }
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('no-blob'))),
      'image/png',
    ),
  );
}

/** Hands a file to the browser to save. */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A file name from the sign's name, safe on every system. */
export function fileName(name: string, ext: string): string {
  const base =
    name
      .normalize('NFKD')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'sign';
  return `${base}.${ext}`;
}

/** The PNG's resolution for a sign of this size. */
export function pngSize(widthMm: number, heightMm: number) {
  return rasterFor(widthMm, heightMm, 300);
}

/** A PDF of one page at the sign's size, holding the drawing. jsPDF loads only now. */
export async function pdfFile(
  canvas: HTMLCanvasElement,
  widthMm: number,
  heightMm: number,
  title: string,
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    unit: 'mm',
    format: [widthMm, heightMm],
    orientation: widthMm > heightMm ? 'landscape' : 'portrait',
    compress: true,
  });
  doc.setProperties({ title, creator: 'Gabes Adventure ops: sign designer' });
  doc.addImage(canvas, 'PNG', 0, 0, widthMm, heightMm, undefined, 'FAST');
  return doc.output('blob');
}
