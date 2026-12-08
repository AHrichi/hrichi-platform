import type * as PdfJs from 'pdfjs-dist';
import { STUDYLM_URLS } from '@ah/products/studytrack/domain';

export type PdfLib = typeof PdfJs;
export type PdfDocument = PdfJs.PDFDocumentProxy;
export type PdfLoading = PdfJs.PDFDocumentLoadingTask;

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
