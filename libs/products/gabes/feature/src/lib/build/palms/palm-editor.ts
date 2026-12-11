import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  parseCoordinates,
  readNumber,
  CROWN_STATES,
  type CrownState,
  PALM_DEFECTS,
  type Palm,
  type PalmDefect,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';

interface PalmDraft {
  readonly code: string;
  readonly species: string;
  readonly heightM: string;
  readonly circumferenceBaseCm: string;
  readonly circumferenceAttachCm: string;
  readonly attachHeightM: string;
  readonly leanDeg: string;
  readonly leanTowardDeg: string;
  readonly crown: CrownState;
  readonly defects: readonly PalmDefect[];
  readonly irrigationNear: boolean;
  readonly diggingNear: boolean;
  readonly soil: string;
  readonly lat: number | null;
  readonly lon: number | null;
  readonly note: string;
  readonly photoIds: readonly string[];
}

const text = (n: number | null) => (n === null ? '' : String(n));

function draftOf(p: Palm | null): PalmDraft {
  return {
    code: p?.code ?? '',
    species: p?.species ?? 'Phoenix dactylifera',
    heightM: text(p?.heightM ?? null),
    circumferenceBaseCm: text(p?.circumferenceBaseCm ?? null),
    circumferenceAttachCm: text(p?.circumferenceAttachCm ?? null),
    attachHeightM: text(p?.attachHeightM ?? null),
    leanDeg: text(p?.leanDeg ?? null),
    leanTowardDeg: text(p?.leanTowardDeg ?? null),
    crown: p?.crown ?? 'unknown',
    defects: p?.defects ?? [],
    irrigationNear: p?.irrigationNear ?? false,
    diggingNear: p?.diggingNear ?? false,
    soil: p?.soil ?? '',
    lat: p?.lat ?? null,
    lon: p?.lon ?? null,
    note: p?.note ?? '',
    photoIds: p?.photoIds ?? [],
  };
}

/** A typed measurement: null when empty, NaN when not a number. */
const num = readNumber;

/** Adds a palm or changes its measurements; saved as an event. */
@Component({
  selector: 'ga-palm-editor',
  imports: [AhButton, BuildPhotos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './palm-editor.html',
  styleUrl: '../build.scss',
})
export class PalmEditor {
  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);

  readonly palm = input<Palm | null>(null);
  readonly done = output<string | null>();

  protected readonly crowns = CROWN_STATES;
  protected readonly defects = PALM_DEFECTS;
  protected readonly draft = signal<PalmDraft>(draftOf(null));
  protected readonly bad = signal(false);
  protected readonly locating = signal(false);
  /** A position typed or pasted, as it was typed. */
  protected readonly coordsText = signal('');
  protected readonly coordsBad = signal(false);

  protected readonly numbers = [
    ['heightM', 'height'],
    ['circumferenceBaseCm', 'circBase'],
    ['circumferenceAttachCm', 'circAttach'],
    ['attachHeightM', 'attachHeight'],
    ['leanDeg', 'lean'],
    ['leanTowardDeg', 'leanToward'],
  ] as const;

  constructor() {
    effect(() => this.draft.set(draftOf(this.palm())));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected patch(change: Partial<PalmDraft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected setNumber(key: keyof PalmDraft, text: string): void {
    this.draft.update((d) => ({ ...d, [key]: text }));
  }

  protected toggleDefect(d: PalmDefect, on: boolean): void {
    this.draft.update((x) => ({
      ...x,
      defects: on ? [...x.defects, d] : x.defects.filter((y) => y !== d),
    }));
  }

  /** Any way a position is written; every decimal is kept. */
  protected typeCoords(text: string): void {
    this.coordsText.set(text);
    if (!text.trim()) {
      this.coordsBad.set(false);
      return;
    }
    const at = parseCoordinates(text);
    this.coordsBad.set(at === null);
    if (at) this.patch({ lat: at.lat, lon: at.lon });
  }

  protected locate(): void {
    if (!navigator.geolocation) return;
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.patch({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        this.locating.set(false);
      },
      () => this.locating.set(false),
      { enableHighAccuracy: true, timeout: 20_000 },
    );
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    const values = this.numbers.map(([k]) => num(d[k]));
    const leanToward = num(d.leanTowardDeg);
    if (
      !d.code.trim() ||
      values.some((v) => v !== null && (Number.isNaN(v) || v < 0)) ||
      (leanToward !== null && leanToward >= 360)
    ) {
      this.bad.set(true);
      return;
    }
    const [heightM, base, attach, attachHeight, lean, toward] = values;
    const palm: Palm = {
      id: this.palm()?.id ?? crypto.randomUUID(),
      code: d.code.trim(),
      species: d.species.trim(),
      heightM: heightM ?? null,
      circumferenceBaseCm: base ?? null,
      circumferenceAttachCm: attach ?? null,
      attachHeightM: attachHeight ?? null,
      leanDeg: lean ?? null,
      leanTowardDeg: toward ?? null,
      crown: d.crown,
      defects: d.defects,
      irrigationNear: d.irrigationNear,
      diggingNear: d.diggingNear,
      soil: d.soil.trim(),
      lat: d.lat,
      lon: d.lon,
      // The editor has no map: keep where the plan put it.
      at: this.palm()?.at ?? null,
      note: d.note.trim(),
      photoIds: d.photoIds,
    };
    await this.store.record('palm.saved', palm);
    this.done.emit(palm.id);
  }
}
