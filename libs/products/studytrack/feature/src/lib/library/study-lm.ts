import { DOCUMENT, inject, Injectable } from '@angular/core';
import {
  type FocusOptions,
  studyLmFocus,
  studyLmLink,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { studyLmBase } from './pdf';

/**
 * Builds "Study in StudyLM" links (ADR-0036): the skill, its domain, and
 * detailed focus notes from the tracker, for StudyLM's roadmap prompt.
 * Read inside a `computed`, so a link follows the tracker.
 */
@Injectable({ providedIn: 'root' })
export class StudyLmLinks {
  private readonly store = inject(StudyStore);
  private readonly location = inject(DOCUMENT).defaultView?.location;

  forSkill(skill: number, options: FocusOptions = {}): string {
    return studyLmLink(
      studyLmBase(this.location),
      skill,
      studyLmFocus(this.store.state(), skill, options),
    );
  }
}
