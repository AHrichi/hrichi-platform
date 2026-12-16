import {
  normalizeDesign,
  type SignDesign,
  SIGN_TYPES,
} from '@ah/products/gabes/domain/signs';

/**
 * A design file: the design and its images, to move a sign to another
 * phone (designs live on the phone; nothing goes through the server).
 */
export interface SignFile {
  readonly kind: 'gabes-sign';
  readonly v: 1;
  readonly design: SignDesign;
  /** Image id to data URL. */
  readonly images: Readonly<Record<string, string>>;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isLocalized = (v: unknown) =>
  isObject(v) && ['ar', 'fr', 'en'].every((l) => typeof v[l] === 'string');

/** The design in a file the owner opened, or null if it isn't one. */
export function readSignFile(text: string): SignFile | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(data) || data['kind'] !== 'gabes-sign' || data['v'] !== 1)
    return null;
  const d = data['design'];
  if (
    !isObject(d) ||
    d['v'] !== 1 ||
    typeof d['id'] !== 'string' ||
    typeof d['name'] !== 'string' ||
    !SIGN_TYPES.includes(d['type'] as SignDesign['type']) ||
    typeof d['widthMm'] !== 'number' ||
    typeof d['heightMm'] !== 'number' ||
    !Array.isArray(d['langs']) ||
    !Array.isArray(d['symbols']) ||
    !Array.isArray(d['steps']) ||
    !isLocalized(d['title']) ||
    !isLocalized(d['body']) ||
    !isLocalized(d['footer']) ||
    !(d['steps'] as unknown[]).every(
      (s) => isObject(s) && isLocalized(s['text']),
    )
  ) {
    return null;
  }
  const images: Record<string, string> = {};
  const raw = data['images'];
  if (isObject(raw)) {
    for (const [id, url] of Object.entries(raw)) {
      if (
        typeof url === 'string' &&
        /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/.test(url)
      ) {
        images[id] = url;
      }
    }
  }
  return {
    kind: 'gabes-sign',
    v: 1,
    design: normalizeDesign(d as unknown as SignDesign),
    images,
  };
}

export function writeSignFile(
  design: SignDesign,
  images: Readonly<Record<string, string>>,
): string {
  const file: SignFile = { kind: 'gabes-sign', v: 1, design, images };
  return JSON.stringify(file);
}

/** A base64 data URL back to a Blob (no fetch: the CSP keeps connect-src tight). */
export function dataUrlBlob(url: string): Blob {
  const [head, body = ''] = url.split(',', 2);
  const type =
    /^data:([^;]+)/.exec(head ?? '')?.[1] ?? 'application/octet-stream';
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}
