import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  allMaterials,
  isPage,
  MATERIAL_TYPES,
  studyLmLink,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import {
  loadPdfJs,
  openPdf,
  type PdfDocument,
  type PdfLib,
  type PdfLoading,
  studyLmBase,
} from './pdf';
import { PdfPick } from './pdf-pick';
import { StudyFiles } from './study-files';
import { StudyTimer } from './study-timer';

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;
/** Wait this long on a page before remembering it, so flicking through doesn't sync each one. */
const SAVE_MS = 1200;

type Phase = 'loading' | 'none' | 'open' | 'error';

/**
 * A book's PDF, read inside Study Track (ADR-0036): pdf.js draws each page
 * on a canvas with its text layer on top, so text can be selected and read
 * aloud. The page you're on syncs; the timer logs the reading.
 */
@Component({
  selector: 'st-read',
  imports: [AhButton, PdfPick, RouterLink, StudyTimer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './read-screen.html',
  styleUrl: './read-screen.scss',
  encapsulation: ViewEncapsulation.None,
  host: { '(document:keydown)': 'key($event)' },
})
export class ReadScreen {
  protected readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  protected readonly files = inject(StudyFiles);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly f = F;
  protected readonly types = MATERIAL_TYPES;
  /** The material's id, from the route. */
  readonly id = input.required<string>();

  protected readonly material = computed(
    () =>
      allMaterials(this.store.state()).find((m) => m.id === this.id()) ?? null,
  );
  protected readonly skill = computed(() => this.material()?.skills[0] ?? 1);
  protected readonly studyLm = computed(() => {
    const m = this.material();
    return m
      ? studyLmLink(
          studyLmBase(this.document.defaultView?.location),
          m.skills[0],
          [m.title],
        )
      : '';
  });

  protected readonly phase = signal<Phase>('loading');
  protected readonly fileName = signal('');
  protected readonly pages = signal(0);
  protected readonly page = signal(1);
  private readonly zoomAt = signal(ZOOMS.indexOf(1));
  protected readonly zoom = computed(() => ZOOMS[this.zoomAt()]);
  protected readonly canZoomOut = computed(() => this.zoomAt() > 0);
  protected readonly canZoomIn = computed(
    () => this.zoomAt() < ZOOMS.length - 1,
  );
  private readonly width = signal(0);

  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly text = viewChild<ElementRef<HTMLElement>>('text');

  private lib: PdfLib | null = null;
  private doc: PdfDocument | null = null;
  private opening: PdfLoading | null = null;
  private loads = 0;
  private renders = 0;
  private cancelRender: (() => void) | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  /** The page the current reading session started on, for the log's note. */
  private from = 1;

  /** The note Log writes: the book and the pages read. */
  protected readonly note = () => {
    const to = this.page();
    const pages = to === this.from ? `p. ${to}` : `pp. ${this.from}–${to}`;
    const note = `Read ${this.material()?.title ?? 'a PDF'}, ${pages}`;
    this.from = to;
    return note;
  };

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
    effect(() => {
      if (this.phase() !== 'open') return;
      const page = this.page();
      const zoom = this.zoom();
      const width = this.width();
      if (!this.canvas()) return;
      untracked(() => void this.render(page, zoom, width));
    });
    effect(() => {
      if (this.phase() !== 'open') return;
      const page = this.page();
      const id = untracked(this.id);
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(
        () => this.actions.setPage(id, page),
        SAVE_MS,
      );
    });
    // The page fits the stage's width, and follows it when it changes.
    let observer: ResizeObserver | null = null;
    effect(() => {
      const stage = this.stage()?.nativeElement;
      observer?.disconnect();
      if (!stage) return;
      const view = this.document.defaultView;
      if (!view?.ResizeObserver) {
        this.width.set(stage.clientWidth || 800);
        return;
      }
      observer ??= new view.ResizeObserver(() => this.measure());
      observer.observe(stage);
    });
    this.destroyRef.onDestroy(() => {
      observer?.disconnect();
      clearTimeout(this.saveTimer);
      if (this.phase() === 'open') this.actions.setPage(this.id(), this.page());
      this.cancelRender?.();
      void this.close();
    });
  }

  /** Closes the open PDF, or the one still opening. */
  private close(): Promise<void> {
    const opening = this.opening;
    this.opening = null;
    this.doc = null;
    return opening
      ? opening.destroy().catch(() => undefined)
      : Promise.resolve();
  }

  private measure(): void {
    const stage = this.stage()?.nativeElement;
    if (stage?.clientWidth) this.width.set(stage.clientWidth);
  }

  private async load(id: string): Promise<void> {
    const load = ++this.loads;
    this.phase.set('loading');
    void this.close();
    try {
      const stored = await this.files.get(id);
      if (load !== this.loads) return;
      if (!stored) {
        this.phase.set('none');
        return;
      }
      this.fileName.set(stored.name);
      const base = this.document.baseURI;
      this.lib ??= await loadPdfJs(base);
      const data = await stored.blob.arrayBuffer();
      if (load !== this.loads) return;
      const opening = openPdf(this.lib, base, data);
      this.opening = opening;
      const doc = await opening.promise;
      if (load !== this.loads) return;
      this.doc = doc;
      this.pages.set(doc.numPages);
      const saved = this.store.state().pl[id];
      const page = isPage(saved) && saved <= doc.numPages ? saved : 1;
      this.page.set(page);
      this.from = page;
      this.phase.set('open');
    } catch {
      if (load === this.loads) this.phase.set('error');
    }
  }

  private async render(n: number, zoom: number, width: number): Promise<void> {
    const doc = this.doc;
    const lib = this.lib;
    const canvas = this.canvas()?.nativeElement;
    const text = this.text()?.nativeElement;
    const sheet = this.sheet()?.nativeElement;
    if (!doc || !lib || !canvas || !text || !sheet) return;
    const render = ++this.renders;
    this.cancelRender?.();
    this.cancelRender = null;
    try {
      const page = await doc.getPage(n);
      if (render !== this.renders) return;
      const natural = page.getViewport({ scale: 1 });
      const fit = (width || 800) / natural.width;
      const scale = fit * zoom;
      const viewport = page.getViewport({ scale });
      const ratio = this.document.defaultView?.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      sheet.style.setProperty('--page-inline', `${viewport.width}px`);
      sheet.style.setProperty('--page-block', `${viewport.height}px`);
      sheet.style.setProperty('--total-scale-factor', String(scale));
      const task = page.render({
        canvas,
        viewport,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      text.replaceChildren();
      const layer = new lib.TextLayer({
        textContentSource: page.streamTextContent(),
        container: text,
        viewport,
      });
      // A newer render stops both, so their spans never land twice.
      this.cancelRender = () => {
        task.cancel();
        layer.cancel();
      };
      await Promise.all([task.promise, layer.render()]);
    } catch {
      // A newer render cancelled this one, or the page failed: the next
      // turn draws again.
    }
  }

  protected go(page: number): void {
    const pages = this.pages();
    if (!pages) return;
    this.page.set(Math.min(pages, Math.max(1, Math.round(page))));
    this.stage()?.nativeElement.scrollTo({ top: 0 });
  }

  protected goTo(event: Event): void {
    const field = event.target as HTMLInputElement;
    const page = Number(field.value);
    if (Number.isFinite(page) && page >= 1) this.go(page);
    field.value = String(this.page());
  }

  protected zoomBy(step: number): void {
    this.zoomAt.update((at) =>
      Math.min(ZOOMS.length - 1, Math.max(0, at + step)),
    );
  }

  protected fit(): void {
    this.zoomAt.set(ZOOMS.indexOf(1));
  }

  /** Arrow keys and Page Up / Down turn pages, outside form fields. */
  protected key(event: KeyboardEvent): void {
    if (this.phase() !== 'open') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('input, select, textarea, [contenteditable]')
    ) {
      return;
    }
    // Zoomed in past the width, the arrows scroll the page sideways instead.
    const stage = this.stage()?.nativeElement;
    if (
      stage &&
      target instanceof Node &&
      stage.contains(target) &&
      stage.scrollWidth > stage.clientWidth
    ) {
      return;
    }
    const step =
      event.key === 'ArrowRight' || event.key === 'PageDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'PageUp'
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    this.go(this.page() + step);
  }

  protected async removePdf(): Promise<void> {
    const m = this.material();
    if (!m) return;
    await this.files.remove(m.id);
    this.store.say(`Removed the PDF of ${m.title} from this device`);
    void this.load(m.id);
  }

  protected reload(): void {
    void this.load(this.id());
  }
}
