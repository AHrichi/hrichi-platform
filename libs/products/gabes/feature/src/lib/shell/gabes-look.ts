import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

/** The colour styles offered, from the design system's looks. */
export const GABES_LOOKS = [
  'gabes',
  'oasis',
  'summer',
  'desert',
  'greenhouse',
  'ramadan',
  'sun',
] as const;

export type GabesLook = (typeof GABES_LOOKS)[number];

const KEY = 'gabes.look';

function isLook(v: unknown): v is GabesLook {
  return (GABES_LOOKS as readonly unknown[]).includes(v);
}

/**
 * The app's colour style: a design-system look on `<html>` (`data-look`),
 * kept on this phone. Light or dark is the shared theme preference.
 */
@Injectable({ providedIn: 'root' })
export class GabesLookService {
  private readonly doc = inject(DOCUMENT);
  readonly look = signal<GabesLook>(this.read());

  constructor() {
    this.apply(this.look());
  }

  set(look: GabesLook): void {
    this.look.set(look);
    this.apply(look);
    try {
      globalThis.localStorage?.setItem(KEY, look);
    } catch {
      // Not remembered: the default comes back next time.
    }
  }

  private read(): GabesLook {
    try {
      const v = globalThis.localStorage?.getItem(KEY);
      return isLook(v) ? v : 'gabes';
    } catch {
      return 'gabes';
    }
  }

  private apply(look: GabesLook): void {
    this.doc.documentElement.setAttribute('data-look', look);
  }
}
