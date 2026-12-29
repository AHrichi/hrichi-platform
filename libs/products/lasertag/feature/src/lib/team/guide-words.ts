import { computed, inject, Injectable } from '@angular/core';
import type { GuideId, GuideWords } from '@ah/products/lasertag/domain/gear';
import { GUIDE_STEPS } from './i18n/guides.en';
import { GUIDE_NAMES, TEAM, TeamI18n } from './team-i18n';

/** The guides whole, steps and all, for the pages that follow them. */
@Injectable({ providedIn: 'root' })
export class GuideBook {
  private readonly team = inject(TeamI18n);
  private readonly steps = this.team.pick(GUIDE_STEPS);

  /** The language of the steps, and so of the whole book. */
  readonly voice = this.team.voice(GUIDE_STEPS);

  private readonly translated = computed(
    () => this.voice.lang() === this.team.lang(),
  );
  /** The words around the steps: "Before you start", "Never", the buttons. */
  readonly labels = computed(
    () => (this.translated() ? this.team.t() : TEAM.en).guides,
  );

  readonly guides = computed(() => {
    // A guide is in one language from its title to its last step.
    const names = this.translated() ? this.team.guides() : GUIDE_NAMES.en;
    const steps = this.steps();
    return Object.fromEntries(
      (Object.keys(steps) as GuideId[]).map((id) => [
        id,
        { ...names[id], ...steps[id] },
      ]),
    ) as Readonly<Record<GuideId, GuideWords>>;
  });
}
