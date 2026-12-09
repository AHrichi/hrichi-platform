import { computed, Injectable, signal } from '@angular/core';
import {
  findMatches,
  findPattern,
  snippet,
} from '@ah/products/studytrack/domain';
import { type PdfDocument, textOf } from './pdf';

/** A search match: its page, its place among the page's matches, its words. */
export interface SearchHit {
  readonly page: number;
  /** Which match it is on its page, from 0. */
  readonly index: number;
  readonly before: string;
  readonly match: string;
  readonly after: string;
}

/** A search stops listing matches here. */
export const MAX_HITS = 500;

/**
 * Search across the open book (ADR-0036). It reads each page's text once
 * and keeps it for the visit, lists every match with the words around it,
 * and steps through them; the pages draw the matches from `pattern`.
 */
@Injectable()
export class ReaderSearch {
  private doc: PdfDocument | null = null;
  private texts: (string | undefined)[] = [];
  private runs = 0;

  readonly query = signal('');
  readonly matchCase = signal(false);
  readonly wholeWord = signal(false);
  /** The pattern of the last search, which the pages highlight. */
  readonly pattern = signal<RegExp | null>(null);
  readonly hits = signal<readonly SearchHit[]>([]);
  readonly running = signal(false);
  readonly scanned = signal(0);
  /** The selected match, in `hits`; -1 for none. */
  readonly at = signal(-1);
  readonly pages = computed(() => new Set(this.hits().map((h) => h.page)).size);
  readonly selected = computed(() => this.hits()[this.at()] ?? null);
  readonly full = computed(() => this.hits().length >= MAX_HITS);

  /** A new book: what was read of the last one is dropped. */
  use(doc: PdfDocument | null): void {
    this.doc = doc;
    this.texts = [];
    this.clear();
  }

  clear(): void {
    this.runs++;
    this.pattern.set(null);
    this.hits.set([]);
    this.at.set(-1);
    this.running.set(false);
    this.scanned.set(0);
  }

  /**
   * Searches the whole book, starting the list's selection at the first
   * match on or after `from`.
   */
  async run(from = 1): Promise<void> {
    const doc = this.doc;
    const pattern = findPattern(this.query(), {
      matchCase: this.matchCase(),
      wholeWord: this.wholeWord(),
    });
    this.clear();
    if (!doc || !pattern) return;
    const run = this.runs;
    this.pattern.set(pattern);
    this.running.set(true);
    const found: SearchHit[] = [];
    try {
      for (let n = 1; n <= doc.numPages && found.length < MAX_HITS; n++) {
        const text = await this.text(doc, n);
        if (run !== this.runs) return;
        findMatches(text, pattern, MAX_HITS - found.length).forEach(
          (range, index) =>
            found.push({ page: n, index, ...snippet(text, range) }),
        );
        if (n % 10 === 0 || n === doc.numPages) {
          this.hits.set([...found]);
          this.scanned.set(n);
          if (this.at() < 0) this.pick(from);
        }
      }
      this.hits.set(found);
      this.scanned.set(doc.numPages);
      if (this.at() < 0) this.pick(from);
    } catch {
      // The book closed mid-search.
    } finally {
      if (run === this.runs) this.running.set(false);
    }
  }

  /** Selects the first match on or after a page, else the first. */
  private pick(from: number): void {
    const hits = this.hits();
    if (!hits.length) return;
    const at = hits.findIndex((h) => h.page >= from);
    this.at.set(at >= 0 ? at : 0);
  }

  /** The next or previous match, round the book. */
  step(by: 1 | -1): SearchHit | null {
    const hits = this.hits();
    if (!hits.length) return null;
    this.at.update((at) => (at + by + hits.length) % hits.length);
    return this.selected();
  }

  select(hit: SearchHit): void {
    this.at.set(this.hits().indexOf(hit));
  }

  /** Which match on `page` is selected, for that page to mark; else -1. */
  currentOn(page: number): number {
    const hit = this.selected();
    return hit?.page === page ? hit.index : -1;
  }

  /** A page's text, read once. */
  async text(doc: PdfDocument, n: number): Promise<string> {
    const cached = this.texts[n];
    if (cached !== undefined) return cached;
    const page = await doc.getPage(n);
    const { text } = textOf((await page.getTextContent()).items);
    this.texts[n] = text;
    return text;
  }
}
