import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AhButton,
  AhFoldSection,
  AhSegmentedControl,
  AhSelect,
  AhSwitch,
} from '@ah/ui';
import type { CourseElement, Lang } from '@ah/products/gabes/domain';
import {
  BADGE_MAX_MM,
  BADGE_MIN_MM,
  badgeDataUrl,
  badgeSvg,
  clampDiameter,
  defaultBadgeSet,
  duplicateNumbers,
  MAX_BADGES,
  moveItem,
  newBadge,
  nextNumber,
  normalizeBadgeSet,
  SCENE_FOR_KIND,
  STATION_SCENES,
  type StationBadge,
  type StationBadgeSet,
  type StationScene,
} from '@ah/products/gabes/domain/signs';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { BuildStore } from '../build-store';
import { STATION_AR } from './i18n/station-copy.ar';
import { type StationCopy, STATION_EN } from './i18n/station-copy.en';
import { STATION_FR } from './i18n/station-copy.fr';
import {
  canvasBlob,
  fileName,
  pngSize,
  rasterize,
  saveFile,
} from './sign-export';
import { SIGN_DATABASE, signId, SignStore } from './sign-store';

export const STATION_COPY: Readonly<Record<Lang, StationCopy>> = {
  en: STATION_EN,
  fr: STATION_FR,
  ar: STATION_AR,
};

/** The set a park starts with: its course. */
const COURSE_SET = 'course';

/** Plan codes in order: "A-2" before "A-10". */
const byCode = (a: CourseElement, b: CourseElement) =>
  a.code.localeCompare(b.code, undefined, { numeric: true });

/**
 * The course's station badges (signs addendum, 2026-12-22): a whole set of
 * round badges, one per crossing, drawn the same way so they match. The
 * owner sets each one's number, crossing, how many may be on it and the
 * carabiner rule; their own pictures can stand in for the drawings.
 */
@Component({
  selector: 'ga-station-badges',
  imports: [
    AhButton,
    AhFoldSection,
    AhSegmentedControl,
    AhSelect,
    AhSwitch,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './station-badges.html',
  styleUrls: ['../build.scss', './station-badges.scss'],
})
export class StationBadges {
  private readonly app = inject(GabesI18n);
  private readonly db = inject(SIGN_DATABASE);
  private readonly signs = inject(SignStore);
  private readonly build = inject(BuildStore);
  /** Which set: one per course (`/site/signs/sets/:setId`). */
  private readonly setId = (
    inject(ActivatedRoute).snapshot.paramMap.get('setId') ?? COURSE_SET
  ).slice(0, 60);

  protected readonly t = computed(() => STATION_COPY[this.app.lang()]);
  protected readonly minMm = BADGE_MIN_MM;
  protected readonly maxMm = BADGE_MAX_MM;
  protected readonly scenes = STATION_SCENES;

  protected readonly set = signal<StationBadgeSet | null>(null);
  protected readonly confirmingReset = signal(false);
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  protected readonly printing = signal(false);

  constructor() {
    void this.load();
    void this.build.start();
    // Each change is kept at once: there is nothing to lose on this page.
    effect(() => {
      const s = this.set();
      if (s) void this.db.badgeSets.put(s).catch(() => undefined);
    });
  }

  private async load(): Promise<void> {
    let found: StationBadgeSet | undefined;
    try {
      found = await this.db.badgeSets.get(this.setId);
    } catch {
      // Storage blocked: the page still works, unsaved.
    }
    const now = new Date().toISOString();
    const s = found
      ? normalizeBadgeSet(found)
      : defaultBadgeSet(this.setId, this.t().defaultName, now, () =>
          signId('st'),
        );
    await this.signs.loadImages(Object.values(s.pictures));
    this.set.set(s);
  }

  private update(change: (s: StationBadgeSet) => StationBadgeSet): void {
    const s = this.set();
    if (!s) return;
    this.set.set(
      normalizeBadgeSet({ ...change(s), updatedAt: new Date().toISOString() }),
    );
  }

  private updateBadge(id: string, patch: Partial<StationBadge>): void {
    this.update((s) => ({
      ...s,
      badges: s.badges.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  }

  protected readonly sceneOptions = computed(() =>
    STATION_SCENES.map((v) => ({ value: v, label: this.t().scenes[v] })),
  );
  protected readonly peopleOptions = [1, 2, 3].map((v) => ({
    value: String(v),
    label: String(v),
  }));

  protected readonly duplicates = computed(() => {
    const s = this.set();
    return s ? duplicateNumbers(s) : [];
  });

  /** The scenes the set uses, for the pictures section. */
  protected readonly usedScenes = computed(() => {
    const used = new Set(this.set()?.badges.map((b) => b.scene) ?? []);
    return STATION_SCENES.filter((s) => used.has(s));
  });

  protected pictureUrl(scene: StationScene): string | null {
    const id = this.set()?.pictures[scene];
    return id ? (this.signs.imageUrls()[id] ?? null) : null;
  }

  protected label(b: StationBadge): string {
    const t = this.t();
    return t.badgeLabel(
      b.number === null ? '' : String(b.number),
      t.scenes[b.scene],
      b.maxPeople,
      b.clipRule && b.number !== null,
    );
  }

  protected svgOf(b: StationBadge, mm?: number): string {
    return badgeSvg(b, {
      imageHref: this.pictureUrl(b.scene),
      diameterMm: mm,
      label: this.label(b),
    });
  }

  /** Every badge's picture, redrawn when anything it shows changes. */
  protected readonly previews = computed(() => {
    const s = this.set();
    if (!s) return [];
    this.signs.imageUrls();
    return s.badges.map((b) => ({
      badge: b,
      url: badgeDataUrl(b, { imageHref: this.pictureUrl(b.scene) }),
      label: this.label(b),
    }));
  });

  protected stationName(b: StationBadge): string {
    return this.t().station(
      b.number === null ? this.t().scenes[b.scene] : String(b.number),
    );
  }

  protected setName(value: string): void {
    this.update((s) => ({ ...s, name: value.slice(0, 80) }));
  }

  protected setDiameter(value: string): void {
    const mm = Number(value);
    if (!Number.isFinite(mm) || mm <= 0) return;
    this.update((s) => ({ ...s, diameterMm: clampDiameter(mm) }));
  }

  protected setNumber(b: StationBadge, value: string): void {
    const num = Number(value);
    if (value.trim() === '' || !Number.isFinite(num)) return;
    this.updateBadge(b.id, { number: Math.max(0, Math.round(num)) });
  }

  protected setNumbered(b: StationBadge, numbered: boolean): void {
    const s = this.set();
    if (!s) return;
    this.updateBadge(b.id, {
      number: numbered ? nextNumber(s) : null,
      clipRule: numbered,
    });
  }

  protected setScene(b: StationBadge, scene: string | null): void {
    if (!scene || !STATION_SCENES.includes(scene as StationScene)) return;
    this.updateBadge(b.id, { scene: scene as StationScene });
  }

  protected setPeople(b: StationBadge, value: string): void {
    this.updateBadge(b.id, { maxPeople: Number(value) });
  }

  protected setClip(b: StationBadge, on: boolean): void {
    this.updateBadge(b.id, { clipRule: on });
  }

  protected move(index: number, by: number): void {
    this.update((s) => ({
      ...s,
      badges: moveItem(s.badges, index, index + by),
    }));
  }

  protected remove(b: StationBadge): void {
    this.update((s) => ({
      ...s,
      badges: s.badges.filter((x) => x.id !== b.id),
    }));
  }

  protected add(numbered: boolean): void {
    this.update((s) =>
      s.badges.length >= MAX_BADGES
        ? s
        : {
            ...s,
            badges: [
              ...s.badges,
              newBadge(
                signId('st'),
                numbered ? nextNumber(s) : null,
                numbered ? 'plank-bridge' : 'climbing-wall',
              ),
            ],
          },
    );
  }

  /** One badge per crossing on the plan, numbered in the plan's order. */
  protected fromPlan(): void {
    const crossings = [...this.build.elements()]
      .filter((e) => SCENE_FOR_KIND[e.kind])
      .sort(byCode);
    if (crossings.length === 0) {
      this.message.set(this.t().fromPlanNone);
      return;
    }
    let num = 0;
    const badges = crossings.slice(0, MAX_BADGES).map((e) => {
      const scene = SCENE_FOR_KIND[e.kind] as StationScene;
      return scene === 'climbing-wall'
        ? newBadge(signId('st'), null, scene)
        : newBadge(signId('st'), ++num, scene);
    });
    this.update((s) => ({ ...s, badges }));
    this.message.set('');
  }

  protected reset(): void {
    const s = this.set();
    if (!s) return;
    const fresh = defaultBadgeSet(s.id, s.name, s.createdAt, () =>
      signId('st'),
    );
    this.update(() => ({ ...fresh, pictures: s.pictures }));
    this.confirmingReset.set(false);
  }

  protected async usePicture(scene: StationScene, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.message.set(this.t().notImage);
      return;
    }
    try {
      const { imageId } = await this.signs.addImage(file);
      this.update((s) => ({
        ...s,
        pictures: { ...s.pictures, [scene]: imageId },
      }));
      this.message.set('');
    } catch (e) {
      this.message.set(
        e instanceof Error && e.message === 'too-big'
          ? this.t().tooBig
          : this.t().notImage,
      );
    }
  }

  protected useDrawing(scene: StationScene): void {
    this.update((s) => {
      const pictures = { ...s.pictures };
      delete pictures[scene];
      return { ...s, pictures };
    });
  }

  private fileBase(b: StationBadge): string {
    const s = this.set();
    return `${s?.name ?? 'badges'} ${b.number ?? this.t().scenes[b.scene]}`;
  }

  protected downloadSvg(b: StationBadge): void {
    const mm = this.set()?.diameterMm;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n${this.svgOf(b, mm)}\n`;
    saveFile(
      new Blob([svg], { type: 'image/svg+xml' }),
      fileName(this.fileBase(b), 'svg'),
    );
  }

  private async canvasOf(b: StationBadge): Promise<HTMLCanvasElement> {
    const mm = this.set()?.diameterMm ?? 400;
    const px = pngSize(mm, mm);
    return rasterize(this.svgOf(b), px.widthPx, px.heightPx);
  }

  protected async downloadPng(b: StationBadge): Promise<void> {
    this.busy.set(true);
    try {
      const canvas = await this.canvasOf(b);
      saveFile(await canvasBlob(canvas), fileName(this.fileBase(b), 'png'));
    } finally {
      this.busy.set(false);
    }
  }

  /** One page per badge, each page the badge's own size. */
  protected async downloadPdf(): Promise<void> {
    const s = this.set();
    if (!s || s.badges.length === 0) return;
    this.busy.set(true);
    try {
      const { jsPDF } = await import('jspdf');
      const mm = s.diameterMm;
      const doc = new jsPDF({ unit: 'mm', format: [mm, mm], compress: true });
      doc.setProperties({
        title: s.name,
        creator: 'Gabes Adventure ops: sign designer',
      });
      for (const [i, b] of s.badges.entries()) {
        if (i > 0) doc.addPage([mm, mm]);
        const canvas = await this.canvasOf(b);
        doc.addImage(canvas, 'PNG', 0, 0, mm, mm, undefined, 'FAST');
      }
      saveFile(doc.output('blob'), fileName(s.name, 'pdf'));
    } finally {
      this.busy.set(false);
    }
  }

  /** The browser's print dialog, with only the badges, at their size. */
  protected print(): void {
    this.printing.set(true);
    document.body.classList.add('printing-badges');
    const done = () => {
      document.body.classList.remove('printing-badges');
      this.printing.set(false);
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    setTimeout(() => {
      window.print();
      // Some browsers never send `afterprint`.
      setTimeout(done, 1000);
    });
  }
}
