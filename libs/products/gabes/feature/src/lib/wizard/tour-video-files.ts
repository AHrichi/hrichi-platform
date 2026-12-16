import { Injectable } from '@angular/core';

/**
 * The tour's videos, fetched whole and played from memory. Cloudflare's
 * static assets answer a range request with the whole file (200, no
 * Accept-Ranges), and a video served that way can't be seeked, even once
 * it has all arrived: the floating player would always show a chapter from
 * its first second instead of the step on screen. A blob URL is seekable
 * wherever it came from. Each video is fetched once per visit (about
 * 400–800 KB), and the service worker keeps a copy for offline use.
 */
@Injectable({ providedIn: 'root' })
export class TourVideoFiles {
  private readonly files = new Map<string, Promise<string>>();

  /** A seekable URL for `src`; rejects if it can't be fetched. */
  url(src: string): Promise<string> {
    let file = this.files.get(src);
    if (!file) {
      file = fetch(src)
        .then((response) => {
          if (!response.ok) throw new Error(`${src}: ${response.status}`);
          return response.blob();
        })
        .then((blob) => URL.createObjectURL(blob));
      // A failed fetch is tried again next time (the signal may be back).
      file.catch(() => this.files.delete(src));
      this.files.set(src, file);
    }
    return file;
  }
}
