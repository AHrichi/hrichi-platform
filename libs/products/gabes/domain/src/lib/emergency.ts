import { isDate } from './dates';
import type { Localized } from './models';

/**
 * The safety and emergency plan, and the rescue drill log (feature 14,
 * EN 15567-2 §11). The venue writes the plan with its inspector; the app
 * only keeps it, shows it offline, and logs the drills.
 */

/** One part of the plan: "Raise the alarm", "Rescue on the zip line"… */
export interface PlanSection {
  readonly title: Localized;
  readonly body: Localized;
}

/** Someone to call: the emergency services, the manager, the doctor. */
export interface EmergencyContact {
  readonly name: Localized;
  /** As dialled: digits, spaces, and a leading + or none. */
  readonly phone: string;
}

export interface EmergencyPlan {
  readonly sections: readonly PlanSection[];
  readonly contacts: readonly EmergencyContact[];
  /** When it was last saved (ISO); null if never. */
  readonly updatedAt: string | null;
}

export const EMPTY_PLAN: EmergencyPlan = {
  sections: [],
  contacts: [],
  updatedAt: null,
};

/** Bounds, the same in the database. */
export const MAX_SECTION_TITLE = 120;
export const MAX_SECTION_BODY = 4000;
export const MAX_SECTIONS = 30;
export const MAX_CONTACTS = 20;

const PHONE = /^\+?[0-9][0-9 ]{1,22}[0-9]$/;

/** A number someone can dial: digits and spaces, a leading + at most. */
export function isPhone(text: string): boolean {
  return PHONE.test(text.trim());
}

/** `tel:` form: no spaces. */
export function telLink(phone: string): string {
  return `tel:${phone.replace(/\s+/g, '')}`;
}

export type EmergencyPlanProblem =
  | { readonly code: 'section-title'; readonly index: number }
  | { readonly code: 'section-body'; readonly index: number }
  | { readonly code: 'contact-name'; readonly index: number }
  | { readonly code: 'contact-phone'; readonly index: number }
  | { readonly code: 'too-many' };

const filled = (text: Localized, max: number) =>
  (['ar', 'fr', 'en'] as const).every((l) => {
    const t = text[l].trim();
    return t.length > 0 && t.length <= max;
  });

/** Every section and contact in all three languages; numbers dialable. */
export function emergencyPlanProblems(plan: {
  readonly sections: readonly PlanSection[];
  readonly contacts: readonly EmergencyContact[];
}): EmergencyPlanProblem[] {
  const problems: EmergencyPlanProblem[] = [];
  plan.sections.forEach((s, index) => {
    if (!filled(s.title, MAX_SECTION_TITLE)) {
      problems.push({ code: 'section-title', index });
    }
    if (!filled(s.body, MAX_SECTION_BODY)) {
      problems.push({ code: 'section-body', index });
    }
  });
  plan.contacts.forEach((c, index) => {
    if (!filled(c.name, MAX_SECTION_TITLE)) {
      problems.push({ code: 'contact-name', index });
    }
    if (!isPhone(c.phone)) problems.push({ code: 'contact-phone', index });
  });
  if (
    plan.sections.length > MAX_SECTIONS ||
    plan.contacts.length > MAX_CONTACTS
  ) {
    problems.push({ code: 'too-many' });
  }
  return problems;
}

/** A plan as stored: text trimmed. */
export function tidyPlan(plan: {
  readonly sections: readonly PlanSection[];
  readonly contacts: readonly EmergencyContact[];
}): Pick<EmergencyPlan, 'sections' | 'contacts'> {
  const trim = (t: Localized): Localized => ({
    ar: t.ar.trim(),
    fr: t.fr.trim(),
    en: t.en.trim(),
  });
  return {
    sections: plan.sections.map((s) => ({
      title: trim(s.title),
      body: trim(s.body),
    })),
    contacts: plan.contacts.map((c) => ({
      name: trim(c.name),
      phone: c.phone.trim().replace(/\s+/g, ' '),
    })),
  };
}

/** A rescue or evacuation drill, as it was done: an event, never edited. */
export interface Drill {
  /** Made in the app: a resend is stored once. */
  readonly id: string;
  readonly doneOn: string;
  /** Where, if at one activity. */
  readonly activityId: string | null;
  /** What was practised: "rider stuck mid-line, rescued from the tower". */
  readonly scenario: string;
  /** Who took part (staff ids). */
  readonly participants: readonly string[];
  /** How long the rescue took, if timed. */
  readonly minutes: number | null;
  /** What went well, what to change. */
  readonly notes: string | null;
  readonly by: string;
}

export interface DrillDraft {
  readonly doneOn: string;
  readonly activityId: string | null;
  readonly scenario: string;
  readonly participants: readonly string[];
  readonly minutes: string;
  readonly notes: string;
}

export type DrillProblem =
  | 'bad-date'
  | 'future-date'
  | 'missing-scenario'
  | 'no-participants'
  | 'bad-minutes'
  | 'too-long';

export const MAX_DRILL_SCENARIO = 500;
export const MAX_DRILL_NOTES = 2000;

export function drillProblems(
  draft: DrillDraft,
  today: string,
): DrillProblem[] {
  const problems: DrillProblem[] = [];
  if (!isDate(draft.doneOn)) problems.push('bad-date');
  else if (draft.doneOn > today) problems.push('future-date');
  if (!draft.scenario.trim()) problems.push('missing-scenario');
  if (draft.participants.length === 0) problems.push('no-participants');
  const m = draft.minutes.trim();
  if (m !== '' && (!/^\d+$/.test(m) || Number(m) < 1 || Number(m) > 600)) {
    problems.push('bad-minutes');
  }
  if (
    draft.scenario.trim().length > MAX_DRILL_SCENARIO ||
    draft.notes.trim().length > MAX_DRILL_NOTES
  ) {
    problems.push('too-long');
  }
  return problems;
}

export function drillFromDraft(
  draft: DrillDraft,
  id: string,
  by: string,
): Drill {
  const m = draft.minutes.trim();
  return {
    id,
    doneOn: draft.doneOn,
    activityId: draft.activityId,
    scenario: draft.scenario.trim(),
    participants: [...new Set(draft.participants)],
    minutes: m === '' ? null : Number(m),
    notes: draft.notes.trim() || null,
    by,
  };
}

/** The latest drill at an activity (or anywhere, for null), if any. */
export function lastDrill(
  drills: readonly Drill[],
  activityId: string | null,
): Drill | null {
  return (
    drills
      .filter((d) => activityId === null || d.activityId === activityId)
      .sort((a, b) => b.doneOn.localeCompare(a.doneOn))[0] ?? null
  );
}

/**
 * DEMO PLACEHOLDERS, not a safety plan: the venue writes its own with its
 * inspector. No phone number here is real.
 */
export const SAMPLE_PLAN: EmergencyPlan = {
  updatedAt: null,
  sections: [
    {
      title: {
        ar: 'إطلاق الإنذار',
        fr: 'Donner l’alerte',
        en: 'Raise the alarm',
      },
      body: {
        ar: 'نص تجريبي. أوقف النشاط، وأبلغ المشرف باللاسلكي، واتصل بالأرقام في هذه الصفحة.',
        fr: 'Texte de démo. Arrêtez l’activité, prévenez le responsable par radio, appelez les numéros de cette page.',
        en: 'Demo text. Stop the activity, tell the supervisor by radio, call the numbers on this page.',
      },
    },
    {
      title: {
        ar: 'إنقاذ على الزيبلاين',
        fr: 'Sauvetage sur la tyrolienne',
        en: 'Rescue on the zipline',
      },
      body: {
        ar: 'نص تجريبي. يكتب الموقع هنا إجراءه مع مفتّشه.',
        fr: 'Texte de démo. Le site écrit ici sa procédure, avec son inspecteur.',
        en: 'Demo text. The venue writes its procedure here, with its inspector.',
      },
    },
  ],
  contacts: [
    {
      name: {
        ar: 'مدير الحديقة (تجريبي)',
        fr: 'Responsable du parc (démo)',
        en: 'Park manager (demo)',
      },
      phone: '+216 00 000 000',
    },
  ],
};
