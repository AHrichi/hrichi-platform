/** The folder is beside the app's own files, wherever they are served. */
export const drawingUrl = (name: string): string =>
  new URL(`drawings/${name}.svg`, import.meta.url).href;
