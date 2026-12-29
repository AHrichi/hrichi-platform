import { computed, inject, Injectable } from '@angular/core';
import type { GuideId, GuideWords } from '@ah/products/lasertag/domain/gear';
import { GUIDE_STEPS } from './i18n/guides.en';
import { TeamI18n } from './team-i18n';

/** The guides whole, steps and all, for the pages that follow them. */
@Injectable({ providedIn: 'root' })
export class GuideBook {
  private readonly team = inject(TeamI18n);
  private readonly steps = this.team.pick(GUIDE_STEPS);

  readonly guides = computed(() => {
    const names = this.team.guides();
    const steps = this.steps();
    return Object.fromEntries(
      (Object.keys(steps) as GuideId[]).map((id) => [
        id,
        { ...names[id], ...steps[id] },
      ]),
    ) as Readonly<Record<GuideId, GuideWords>>;
  });
}
