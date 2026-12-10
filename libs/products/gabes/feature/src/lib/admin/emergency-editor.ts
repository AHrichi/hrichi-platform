import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  type EmergencyContact,
  type EmergencyPlanProblem,
  emergencyPlanProblems,
  type Lang,
  type Localized,
  type PlanSection,
  tidyPlan,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { EmergencyPlanStore } from '../emergency/emergency-plan-store';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

const EMPTY: Localized = { ar: '', fr: '', en: '' };

const FIELDS: readonly { readonly lang: Lang; readonly dir: 'rtl' | 'ltr' }[] =
  [
    { lang: 'ar', dir: 'rtl' },
    { lang: 'fr', dir: 'ltr' },
    { lang: 'en', dir: 'ltr' },
  ];

/**
 * Feature 14, the owner's side: the emergency plan in three languages,
 * its sections in order, and the numbers to call. Saving replaces the
 * whole plan at once (`save_emergency_plan`, `activities.manage`). The
 * app suggests no procedure: the venue writes it with its inspector.
 */
@Component({
  selector: 'ga-emergency-editor',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './emergency-editor.html',
  styleUrls: ['../inputs/inputs.scss', './emergency-editor.scss'],
})
export class EmergencyEditor {
  protected readonly i18n = inject(GabesI18n);
  private readonly store = inject(EmergencyPlanStore);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly fields = FIELDS;

  protected readonly sections = signal<PlanSection[]>([]);
  protected readonly contacts = signal<EmergencyContact[]>([]);
  protected readonly problems = signal<readonly EmergencyPlanProblem[]>([]);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly saving = signal(false);
  private filled = false;

  constructor() {
    void this.store.load();
    // The plan as saved, once it arrives; edits after that are kept.
    effect(() => {
      const plan = this.store.plan();
      if (!plan || this.filled) return;
      untracked(() => {
        this.filled = true;
        this.sections.set(plan.sections.map((s) => ({ ...s })));
        this.contacts.set(plan.contacts.map((c) => ({ ...c })));
      });
    });
  }

  protected n(i: number): string {
    return this.i18n.num(i + 1);
  }

  protected fieldLabel(lang: Lang): string {
    const t = this.i18n.t().emergencyEditor;
    return lang === 'ar' ? t.arabic : lang === 'fr' ? t.french : t.english;
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected setSection(
    i: number,
    part: 'title' | 'body',
    lang: Lang,
    text: string,
  ): void {
    this.sections.update((all) =>
      all.map((s, k) =>
        k === i ? { ...s, [part]: { ...s[part], [lang]: text } } : s,
      ),
    );
  }

  protected addSection(): void {
    this.filled = true;
    this.sections.update((all) => [...all, { title: EMPTY, body: EMPTY }]);
  }

  protected removeSection(i: number): void {
    this.sections.update((all) => all.filter((_, k) => k !== i));
  }

  protected move(i: number, by: -1 | 1): void {
    this.sections.update((all) => {
      const next = [...all];
      const j = i + by;
      if (j < 0 || j >= next.length) return all;
      [next[i], next[j]] = [next[j] as PlanSection, next[i] as PlanSection];
      return next;
    });
  }

  protected setContactName(i: number, lang: Lang, text: string): void {
    this.contacts.update((all) =>
      all.map((c, k) =>
        k === i ? { ...c, name: { ...c.name, [lang]: text } } : c,
      ),
    );
  }

  protected setPhone(i: number, phone: string): void {
    this.contacts.update((all) =>
      all.map((c, k) => (k === i ? { ...c, phone } : c)),
    );
  }

  protected addContact(): void {
    this.filled = true;
    this.contacts.update((all) => [...all, { name: EMPTY, phone: '' }]);
  }

  protected removeContact(i: number): void {
    this.contacts.update((all) => all.filter((_, k) => k !== i));
  }

  protected sectionHas(i: number, code: 'section-title' | 'section-body') {
    return this.problems().some((p) => p.code === code && p.index === i);
  }

  protected contactHas(i: number, code: 'contact-name' | 'contact-phone') {
    return this.problems().some((p) => p.code === code && p.index === i);
  }

  protected problemText(p: EmergencyPlanProblem): string {
    const t = this.i18n.t().emergencyEditor;
    switch (p.code) {
      case 'section-title':
        return t.sectionTitleProblem(this.n(p.index));
      case 'section-body':
        return t.sectionBodyProblem(this.n(p.index));
      case 'contact-name':
        return t.contactNameProblem(this.n(p.index));
      case 'contact-phone':
        return t.contactPhoneProblem(this.n(p.index));
      case 'too-many':
        return t.tooMany;
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    const t = this.i18n.t().emergencyEditor;
    const plan = { sections: this.sections(), contacts: this.contacts() };
    const problems = emergencyPlanProblems(plan);
    this.problems.set(problems);
    this.message.set('');
    this.failure.set('');
    if (problems.length > 0) return;
    this.saving.set(true);
    try {
      await this.remote.saveEmergencyPlan(tidyPlan(plan));
      await this.store.load();
      this.message.set(t.saved);
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.saving.set(false);
    }
  }
}
