import { DOCUMENT, inject, Injectable } from '@angular/core';
import {
  type FocusOptions,
  inStudyLm,
  studyLmFocus,
  studyLmLink,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { studyLmBase } from './pdf';

/**
 * Builds StudyLM's address for a skill (ADR-0036): the skill, its domain,
 * and detailed focus notes from the tracker, for StudyLM's roadmap prompt.
 * It opens inside Study Track, in `/studylm/:skill` (ADR-0060).
 */
@Injectable({ providedIn: 'root' })
export class StudyLmLinks {
  private readonly store = inject(StudyStore);
  private readonly location = inject(DOCUMENT).defaultView?.location;

  /** Not for a skill it has no domain for, such as French or applications. */
  has(skill: number): boolean {
    return inStudyLm(skill);
  }

  /** The address; empty for a skill StudyLM has no place for. */
  forSkill(skill: number, options: FocusOptions = {}): string {
    if (!inStudyLm(skill)) return '';
    return studyLmLink(
      this.store.state(),
      studyLmBase(this.location),
      skill,
      studyLmFocus(this.store.state(), skill, options),
    );
  }
}
