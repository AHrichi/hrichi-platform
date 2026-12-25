import { computed, inject, type Signal } from '@angular/core';
import { PreferencesStore } from '@ah/shared/state';
import { fill, STUDY_FLOW_COPY, type StudyFlowCopy } from './study-flow-copy';

export interface StudyFlowWords {
  readonly flow: Signal<StudyFlowCopy>;
  readonly fill: typeof fill;
  /** "3 January", in the learner's language. */
  day(date: Date | number): string;
  /** "14:05", in the learner's language. */
  time(date: Date | number): string;
}

/** The study flow's words in the chosen language. Call while injecting. */
export function injectStudyFlowWords(): StudyFlowWords {
  const preferences = inject(PreferencesStore, { optional: true });
  const language = computed(() => preferences?.language() ?? 'en');
  const format = (options: Intl.DateTimeFormatOptions) =>
    computed(() => new Intl.DateTimeFormat(language(), options));
  const day = format({ day: 'numeric', month: 'long' });
  const time = format({ hour: '2-digit', minute: '2-digit' });
  return {
    flow: computed(() => STUDY_FLOW_COPY[language()] ?? STUDY_FLOW_COPY.en),
    fill,
    day: (date) => day().format(date),
    time: (date) => time().format(date),
  };
}
