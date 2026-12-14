import { computed, Injectable, signal } from '@angular/core';
import { correctedHeading } from '@ah/products/gabes/domain';

const KEY = 'gabes.build.phone-calibration';

/** How the compass correction was found. */
export type CompassReference = 'sun' | 'palms';

export interface CompassCalibration {
  /** Added to every heading the phone reads, degrees. */
  readonly correctionDeg: number;
  /** How far off the result can still be: reference and hand, degrees. */
  readonly errorDeg: number;
  readonly reference: CompassReference;
  /** ISO time it was saved. */
  readonly at: string;
}

export interface LevelCalibration {
  /** Subtracted from every tilt along the phone, degrees. */
  readonly offsetDeg: number;
  /**
   * Subtracted from every tilt across it, degrees: a camera bump tilts a
   * phone lying on its back both ways. Absent in older saves (0).
   */
  readonly acrossDeg?: number;
  readonly at: string;
}

interface Saved {
  readonly compass: CompassCalibration | null;
  readonly level: LevelCalibration | null;
}

/** A compass correction older than this is worth checking again. */
export const RECALIBRATE_DAYS = 14;

/**
 * This phone's calibration (ADR-0037), saved on the phone itself: each
 * phone's sensors err in their own way, so it isn't synced. Every tool
 * that reads a direction or a tilt (Measure, the camera sighting, the
 * plan) goes through here, so they all agree.
 */
@Injectable({ providedIn: 'root' })
export class PhoneCalibration {
  private readonly saved = signal<Saved>(load());

  readonly compass = computed(() => this.saved().compass);
  readonly level = computed(() => this.saved().level);
  readonly levelOffset = computed(() => this.saved().level?.offsetDeg ?? 0);
  readonly levelAcross = computed(() => this.saved().level?.acrossDeg ?? 0);
  /** Days since the compass was calibrated; null if it never was. */
  readonly compassAgeDays = computed(() => {
    const c = this.compass();
    return c ? (Date.now() - Date.parse(c.at)) / 86_400_000 : null;
  });
  readonly compassStale = computed(() => {
    const age = this.compassAgeDays();
    return age === null || age > RECALIBRATE_DAYS;
  });

  /** A heading as the phone read it, corrected. */
  heading(readDeg: number): number {
    return correctedHeading(readDeg, this.compass()?.correctionDeg ?? 0);
  }

  saveCompass(c: Omit<CompassCalibration, 'at'>): void {
    this.update({ compass: { ...c, at: new Date().toISOString() } });
  }

  saveLevel(offsetDeg: number, acrossDeg = 0): void {
    this.update({
      level: { offsetDeg, acrossDeg, at: new Date().toISOString() },
    });
  }

  forgetCompass(): void {
    this.update({ compass: null });
  }

  forgetLevel(): void {
    this.update({ level: null });
  }

  private update(patch: Partial<Saved>): void {
    const next = { ...this.saved(), ...patch };
    this.saved.set(next);
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private mode: it lasts this visit.
    }
  }
}

function load(): Saved {
  try {
    const raw = JSON.parse(
      globalThis.localStorage?.getItem(KEY) ?? 'null',
    ) as Partial<Saved> | null;
    const c = raw?.compass;
    const l = raw?.level;
    return {
      compass:
        c &&
        Number.isFinite(c.correctionDeg) &&
        Number.isFinite(c.errorDeg) &&
        (c.reference === 'sun' || c.reference === 'palms') &&
        typeof c.at === 'string'
          ? c
          : null,
      level:
        l && Number.isFinite(l.offsetDeg) && typeof l.at === 'string'
          ? l
          : null,
    };
  } catch {
    return { compass: null, level: null };
  }
}
