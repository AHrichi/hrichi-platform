import { InjectionToken } from '@angular/core';

/**
 * What the app is for right now. `park`: running the park (every screen).
 * `build`: building the courses. The owner sees only `/build`, and the other
 * screens stay in the code for when the park opens (ADR-0037).
 */
export type GabesFocus = 'park' | 'build';

export const GABES_FOCUS = new InjectionToken<GabesFocus>('gabes.focus', {
  providedIn: 'root',
  factory: () => 'park',
});
