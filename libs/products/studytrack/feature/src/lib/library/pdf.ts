import type * as PdfJs from 'pdfjs-dist';
import { STUDYLM_URLS } from '@ah/products/studytrack/domain';

export type PdfLib = typeof PdfJs;
export type PdfDocument = PdfJs.PDFDocumentProxy;
export type PdfLoading = PdfJs.PDFDocumentLoadingTask;
export type PdfPageProxy = PdfJs.PDFPageProxy;
export type PdfViewport = PdfJs.PageViewport;
export type PdfTextLayer = PdfJs.TextLayer;

let loading: Promise<PdfLib> | null = null;

/**
 * pdf.js, loaded the first time a book opens (ADR-0036). It is served from
 * the app's own `pdfjs/` folder rather than bundled, so the service worker
 * caches it lazily and installing the app doesn't download it.
 */
export function loadPdfJs(base: string): Promise<PdfLib> {
  loading ??= (async () => {
    const url = new URL('pdfjs/pdf.min.mjs', base).href;
    const lib = (await import(/* @vite-ignore */ url)) as PdfLib;
    lib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs/pdf.worker.min.mjs',
      base,
    ).href;
    return lib;
  })().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/**
 * Opens a PDF's bytes, with fonts and maps from `pdfjs/`. No wasm, so the
 * CSP needs no `wasm-unsafe-eval`; pdf.js 6 has no eval path at all. The
 * task's `destroy()` closes the document.
 */
export function openPdf(
  lib: PdfLib,
  base: string,
  data: ArrayBuffer,
): PdfLoading {
  const at = (path: string) => new URL(`pdfjs/${path}`, base).href;
  return lib.getDocument({
    data,
    useWasm: false,
    wasmUrl: at('wasm/'),
    standardFontDataUrl: at('standard_fonts/'),
    cMapUrl: at('cmaps/'),
    cMapPacked: true,
    iccUrl: at('iccs/'),
  });
}

/** StudyLM's standalone app: the local one when Study Track runs locally. */
export function studyLmBase(location: Location | undefined): string {
  const host = location?.hostname ?? '';
  return host === 'localhost' || host === '127.0.0.1'
    ? STUDYLM_URLS.local
    : STUDYLM_URLS.production;
}

/** A text item of a page, as pdf.js gives it. */
export interface PdfTextItem {
  readonly str: string;
  readonly hasEOL?: boolean;
}

/**
 * A page's text for searching, and where each text item starts in it. The
 * text layer draws one span per item, in this order, so a match maps back
 * to the spans it covers. A line's end becomes a space.
 */
export function textOf(items: readonly unknown[]): {
  text: string;
  starts: number[];
} {
  let text = '';
  const starts: number[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || !('str' in item)) continue;
    const { str, hasEOL } = item as PdfTextItem;
    starts.push(text.length);
    text += str;
    if (hasEOL && !/\s$/.test(str)) text += ' ';
  }
  return { text, starts };
}
