import { computed, inject, Injectable } from '@angular/core';
import { ARENA_TOOLS } from '../i18n/arena-tools.en';
import { TeamI18n } from '../team-i18n';

/** The arena's words with those of its tools, for the pages that use them. */
@Injectable({ providedIn: 'root' })
export class ArenaWords {
  private readonly team = inject(TeamI18n);
  private readonly tools = this.team.pick(ARENA_TOOLS);

  readonly t = computed(() => ({ ...this.team.t().arena, ...this.tools() }));
}
