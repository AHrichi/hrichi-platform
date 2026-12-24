import { inject, Injectable } from '@angular/core';
import {
  type Material,
  type SiteFit,
  siteFit,
  siteHost,
  youtubeEmbed,
} from '@ah/products/studytrack/domain';
import { StudyPrefs } from '../state/study-prefs';
import { StudyFiles } from './study-files';

/** `siteFit`, and `chosen`: the learner wants this site in its own tab. */
export type MaterialFit = SiteFit | 'chosen';

/**
 * Where a material opens in the app: the player, the reader, its website
 * (ADR-0060), or the Study view, which opens the link in a new tab. One
 * place decides, so every list leads to the same view. Read inside a
 * `computed`, it follows the PDFs and the choices of this device.
 */
@Injectable({ providedIn: 'root' })
export class MaterialViews {
  private readonly files = inject(StudyFiles);
  private readonly prefs = inject(StudyPrefs);

  /** Whether its website shows in the app, and if not, why. */
  fit(m: Pick<Material, 'url'>): MaterialFit {
    const fit = siteFit(m.url);
    if (fit === 'none' || fit === 'refuses') return fit;
    const choice = this.prefs.site(siteHost(m.url));
    if (choice === 'tab') return 'chosen';
    // Seen to show here, though never checked.
    return choice === 'inside' && fit === 'ask' ? 'inside' : fit;
  }

  /** The website opens in the app, or is tried there. */
  inApp(m: Pick<Material, 'url'>): boolean {
    const fit = this.fit(m);
    return fit === 'inside' || fit === 'ask';
  }

  /** The view's address, for `routerLink`. */
  link(m: Pick<Material, 'id' | 'url'>): string[] {
    if (youtubeEmbed(m.url) !== null) return ['/watch', m.id];
    if (this.files.ids().has(m.id)) return ['/read', m.id];
    return [this.inApp(m) ? '/site' : '/study', m.id];
  }
}
