import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  type ExceptionProblem,
  exceptionProblems,
  type HoursProblem,
  type Lang,
  type Localized,
  MAX_PARK_TEXT,
  MAX_PERIODS_PER_DAY,
  type OpeningException,
  type OpeningPeriod,
  PARK_TEXT_KEYS,
  parkDay,
  type PriceDraft,
  priceDraftOf,
  type PriceProblem,
  priceProblems,
  pricesFromDrafts,
  type ParkTextKey,
  textProblems,
  tidyException,
  tidyTexts,
  type Weekday,
  WEEKDAYS,
  weekProblems,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkInfoStore } from '../park-info/park-info-store';
import { PARK_REMOTE } from '../park/park-remote.token';

const EMPTY: Localized = { ar: '', fr: '', en: '' };

const FIELDS: readonly { readonly lang: Lang; readonly dir: 'rtl' | 'ltr' }[] =
  [
    { lang: 'ar', dir: 'rtl' },
    { lang: 'fr', dir: 'ltr' },
    { lang: 'en', dir: 'ltr' },
  ];

type Section = 'prices' | 'hours' | 'texts';
type Texts = Record<ParkTextKey, Localized>;

const NO_TEXTS: Texts = {
  notice: EMPTY,
  about: EMPTY,
  rules: EMPTY,
  directions: EMPTY,
};

/**
 * Feature 6, the owner's side: prices, opening hours and the park's
 * texts, each saved on its own (`activities.manage`). The app suggests no
 * price, hour or rule: the venue writes them.
 */
@Component({
  selector: 'ga-park-editor',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './park-editor.html',
  styleUrls: ['../inputs/inputs.scss', './park-editor.scss'],
})
export class ParkEditor {
  protected readonly i18n = inject(GabesI18n);
  protected readonly board = inject(ParkBoard);
  private readonly store = inject(ParkInfoStore);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly fields = FIELDS;
  protected readonly weekdays = WEEKDAYS;
  protected readonly textKeys = PARK_TEXT_KEYS;
  protected readonly maxPeriods = MAX_PERIODS_PER_DAY;

  protected readonly prices = signal<PriceDraft[]>([]);
  protected readonly week = signal<OpeningPeriod[]>([]);
  protected readonly exceptions = signal<OpeningException[]>([]);
  protected readonly texts = signal<Texts>(NO_TEXTS);

  protected readonly priceIssues = signal<readonly PriceProblem[]>([]);
  protected readonly weekIssues = signal<readonly HoursProblem[]>([]);
  protected readonly exceptionIssues = signal<readonly ExceptionProblem[]>([]);
  protected readonly textIssues = signal<readonly ParkTextKey[]>([]);
  protected readonly message = signal<Record<Section, string>>({
    prices: '',
    hours: '',
    texts: '',
  });
  protected readonly failure = signal<Record<Section, string>>({
    prices: '',
    hours: '',
    texts: '',
  });
  protected readonly saving = signal<Section | null>(null);
  private filled = false;

  constructor() {
    void this.store.load();
    if (!this.board.loaded()) void this.board.load();
    // What is saved, once it arrives; edits after that are kept.
    effect(() => {
      const info = this.store.info();
      if (!info || this.filled) return;
      untracked(() => {
        this.filled = true;
        const today = parkDay(new Date());
        this.prices.set(info.prices.map(priceDraftOf));
        this.week.set(info.week.map((p) => ({ ...p })));
        this.exceptions.set(
          info.exceptions
            .filter((x) => x.day >= today)
            .map((x) => ({ ...x, note: x.note ?? EMPTY })),
        );
        this.texts.set({ ...NO_TEXTS, ...info.texts });
      });
    });
  }

  protected n(i: number): string {
    return this.i18n.num(i + 1);
  }

  protected fieldLabel(lang: Lang): string {
    const t = this.i18n.t().parkEditor;
    return lang === 'ar' ? t.arabic : lang === 'fr' ? t.french : t.english;
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  // ---------------------------------------------------------------- prices

  protected setPrice(i: number, change: Partial<PriceDraft>): void {
    this.prices.update((all) =>
      all.map((p, k) => (k === i ? { ...p, ...change } : p)),
    );
  }

  protected setPriceName(i: number, lang: Lang, text: string): void {
    this.prices.update((all) =>
      all.map((p, k) =>
        k === i ? { ...p, name: { ...p.name, [lang]: text } } : p,
      ),
    );
  }

  protected addPrice(): void {
    this.filled = true;
    this.prices.update((all) => [
      ...all,
      { id: crypto.randomUUID(), activityId: null, name: EMPTY, amount: '' },
    ]);
  }

  protected removePrice(i: number): void {
    this.prices.update((all) => all.filter((_, k) => k !== i));
  }

  protected movePrice(i: number, by: -1 | 1): void {
    this.prices.update((all) => {
      const next = [...all];
      const j = i + by;
      if (j < 0 || j >= next.length) return all;
      [next[i], next[j]] = [next[j] as PriceDraft, next[i] as PriceDraft];
      return next;
    });
  }

  protected priceHas(i: number, code: 'price-name' | 'price-amount') {
    return this.priceIssues().some(
      (p) => p.code === code && 'index' in p && p.index === i,
    );
  }

  protected priceProblemText(p: PriceProblem): string {
    const t = this.i18n.t().parkEditor;
    switch (p.code) {
      case 'price-name':
        return t.priceNameProblem(this.n(p.index));
      case 'price-amount':
        return t.priceAmountProblem(this.n(p.index));
      case 'too-many-prices':
        return t.tooManyPrices;
    }
  }

  protected async savePrices(event: Event): Promise<void> {
    event.preventDefault();
    const drafts = this.prices();
    const problems = priceProblems(drafts);
    this.priceIssues.set(problems);
    if (problems.length > 0) return this.clear('prices');
    await this.run('prices', () =>
      this.remote.savePrices(pricesFromDrafts(drafts)),
    );
  }

  // ----------------------------------------------------------------- hours

  protected periodsOf(weekday: Weekday): { p: OpeningPeriod; i: number }[] {
    return this.week()
      .map((p, i) => ({ p, i }))
      .filter((x) => x.p.weekday === weekday);
  }

  protected setPeriod(i: number, part: 'opens' | 'closes', v: string): void {
    this.week.update((all) =>
      all.map((p, k) => (k === i ? { ...p, [part]: v.trim() } : p)),
    );
  }

  protected addPeriod(weekday: Weekday): void {
    this.filled = true;
    this.week.update((all) => [...all, { weekday, opens: '', closes: '' }]);
  }

  protected removePeriod(i: number): void {
    this.week.update((all) => all.filter((_, k) => k !== i));
  }

  protected dayHas(weekday: Weekday): boolean {
    return this.weekIssues().some((p) => p.weekday === weekday);
  }

  protected weekProblemText(p: HoursProblem): string {
    return this.i18n
      .t()
      .parkEditor.weekProblems[p.code](this.i18n.weekday(p.weekday));
  }

  protected setException(i: number, change: Partial<OpeningException>): void {
    this.exceptions.update((all) =>
      all.map((x, k) => (k === i ? { ...x, ...change } : x)),
    );
  }

  protected setNote(i: number, lang: Lang, text: string): void {
    this.exceptions.update((all) =>
      all.map((x, k) =>
        k === i ? { ...x, note: { ...(x.note ?? EMPTY), [lang]: text } } : x,
      ),
    );
  }

  protected addException(): void {
    this.filled = true;
    this.exceptions.update((all) => [
      ...all,
      { day: '', closed: true, opens: null, closes: null, note: EMPTY },
    ]);
  }

  protected removeException(i: number): void {
    this.exceptions.update((all) => all.filter((_, k) => k !== i));
  }

  protected exceptionHas(i: number): boolean {
    return this.exceptionIssues().some((p) => p.index === i);
  }

  protected exceptionProblemText(p: ExceptionProblem): string {
    return this.i18n.t().parkEditor.exceptionProblems[p.code](this.n(p.index));
  }

  protected async saveHours(event: Event): Promise<void> {
    event.preventDefault();
    const week = this.week();
    const exceptions = this.exceptions();
    const today = parkDay(new Date());
    const w = weekProblems(week);
    const x = exceptionProblems(exceptions, today);
    this.weekIssues.set(w);
    this.exceptionIssues.set(x);
    if (w.length > 0 || x.length > 0) return this.clear('hours');
    await this.run('hours', () =>
      this.remote.saveOpeningHours(week, exceptions.map(tidyException)),
    );
  }

  // ----------------------------------------------------------------- texts

  protected setText(key: ParkTextKey, lang: Lang, text: string): void {
    this.filled = true;
    this.texts.update((all) => ({
      ...all,
      [key]: { ...all[key], [lang]: text },
    }));
  }

  protected textProblemText(key: ParkTextKey): string {
    const t = this.i18n.t().parkEditor;
    return t.textProblem(t.textNames[key], this.i18n.num(MAX_PARK_TEXT[key]));
  }

  protected maxText(key: ParkTextKey): number {
    return MAX_PARK_TEXT[key];
  }

  protected async saveTexts(event: Event): Promise<void> {
    event.preventDefault();
    const texts = this.texts();
    const problems = textProblems(texts);
    this.textIssues.set(problems);
    if (problems.length > 0) return this.clear('texts');
    await this.run('texts', () => this.remote.saveParkTexts(tidyTexts(texts)));
  }

  // ---------------------------------------------------------------- saving

  private clear(section: Section): void {
    this.message.update((m) => ({ ...m, [section]: '' }));
    this.failure.update((f) => ({ ...f, [section]: '' }));
  }

  private async run(section: Section, save: () => Promise<void>) {
    if (this.saving()) return;
    const t = this.i18n.t().parkEditor;
    const done = {
      prices: t.pricesSaved,
      hours: t.hoursSaved,
      texts: t.textsSaved,
    }[section];
    this.clear(section);
    this.saving.set(section);
    try {
      await save();
      await this.store.load();
      this.message.update((m) => ({ ...m, [section]: done }));
    } catch (error) {
      this.failure.update((f) => ({
        ...f,
        [section]: remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      }));
    } finally {
      this.saving.set(null);
    }
  }
}
