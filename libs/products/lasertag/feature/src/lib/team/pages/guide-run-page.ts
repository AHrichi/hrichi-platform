import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  type GuideId,
  GUIDES,
  nextStage,
  previousStage,
  runProgress,
  type RunStage,
} from '@ah/products/lasertag/domain/gear';
import { AhAlert, AhButton, AhCheckItem, AhProgressBar } from '@ah/ui';
import { map } from 'rxjs';
import { BarqI18n } from '../../i18n/barq-i18n';
import { GuideMemory } from '../guide-memory';
import { GuideBook } from '../guide-words';

/** The page a guide is about, if the app has one. */
const PAGE_OF: Partial<Record<GuideId, string>> = {
  'open-day': '/workshop/test',
  'run-match': '/counter',
  'close-day': '/counter',
  'build-blaster': '/workshop/wiring',
  'build-vest': '/workshop/wiring',
  'connect-gateway': '/workshop/test',
  'print-shell': '/workshop/shell',
  'blender-claude': '/workshop/shell',
  'range-test': '/workshop/test',
  'broken-kit': '/venue',
};

/**
 * One guide, one step at a time (as ADR-0040 does for Gabes): tick what is
 * needed, do each step, tick the checks. It keeps the screen on, and the
 * step for whoever comes back.
 */
@Component({
  selector: 'lt-guide-run-page',
  imports: [AhAlert, AhButton, AhCheckItem, AhProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-run-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss', './guide-run.scss'],
  // English inside a page in another language, until someone translates it.
  host: { '[attr.lang]': 'voice.lang()', '[attr.dir]': 'voice.dir()' },
})
export class GuideRunPage {
  protected readonly i18n = inject(BarqI18n);
  private readonly memory = inject(GuideMemory);
  private readonly injector = inject(Injector);
  private readonly book = inject(GuideBook);
  protected readonly voice = this.book.voice;
  protected readonly labels = this.book.labels;

  private readonly param = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id'))),
  );
  protected readonly id = computed<GuideId | null>(
    () => GUIDES.find((g) => g.id === this.param())?.id ?? null,
  );
  protected readonly guide = computed(() => {
    const id = this.id();
    return id ? this.book.guides()[id] : null;
  });
  protected readonly page = computed(() => {
    const id = this.id();
    return id ? (PAGE_OF[id] ?? null) : null;
  });
  protected readonly stage = linkedSignal<GuideId | null, RunStage>({
    source: this.id,
    computation: () => ({ at: 'ready' }),
  });
  /** The ticks of the list on screen. */
  protected readonly ticked = signal<ReadonlySet<number>>(new Set());
  /** Where someone stopped last time. */
  protected readonly resume = computed(() => {
    const id = this.id();
    const at = id ? this.memory.steps()[id] : undefined;
    const count = this.guide()?.steps.length ?? 0;
    return at !== undefined && at > 0 && at < count ? at : null;
  });
  protected readonly progress = computed(() => {
    const guide = this.guide();
    return guide ? Math.round(runProgress(guide, this.stage()) * 100) : 0;
  });

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private lock: WakeLockSentinel | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.lock?.release());
  }

  protected start(at = 0): void {
    void this.keepScreenOn();
    this.go({ at: 'step', index: at });
  }

  protected next(): void {
    const guide = this.guide();
    if (guide) this.go(nextStage(guide, this.stage()));
  }

  protected back(): void {
    const guide = this.guide();
    if (guide) this.go(previousStage(guide, this.stage()));
  }

  protected again(): void {
    this.go({ at: 'ready' });
  }

  private go(stage: RunStage): void {
    const id = this.id();
    if (!id) return;
    this.stage.set(stage);
    this.ticked.set(new Set());
    if (stage.at === 'step') this.memory.remember(id, stage.index);
    if (stage.at === 'done') {
      this.memory.forget(id);
      void this.lock?.release();
      this.lock = null;
    }
    // The new step is read out, and the keyboard starts from it.
    afterNextRender(() => this.heading()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected tick(index: number, on: boolean): void {
    this.ticked.update((all) => {
      const next = new Set(all);
      if (on) next.add(index);
      else next.delete(index);
      return next;
    });
  }

  private async keepScreenOn(): Promise<void> {
    try {
      this.lock ??= await globalThis.navigator.wakeLock.request('screen');
    } catch {
      // Not on this device, or low battery: the guide works without it.
    }
  }
}
