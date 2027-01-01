import { inject, Injectable } from '@angular/core';
import {
  ANSWER_MAX,
  APPLICATION_STATUSES,
  type Application,
  type ApplicationStatus,
  blankState,
  type Card,
  changedParts,
  changeMoment,
  type Channel,
  chapterCard,
  chaptersRead,
  FLUENT_CHAPTERS,
  estimateOf,
  FLUENT_CORE,
  formatDayYear,
  type Grade,
  type Habit,
  hasRecords,
  isHours,
  isIsoDay,
  isMaterialId,
  JOB_TEXT_MAX,
  type JobText,
  jobTextKey,
  jobLink,
  MAX_CARDS,
  newCard,
  isPage,
  isSafeUrl,
  type MaterialStatus,
  type MaterialType,
  moveJob,
  newId,
  plural,
  parseBackup,
  phaseOf,
  QUESTION_MAX,
  RECALL_MAX,
  rateCard,
  removeJob,
  replanAt,
  revisitCard,
  revisitId,
  chapterCardId,
  guideOf,
  oneDecimal,
  ownNumber,
  type PhaseEdit,
  type PhaseId,
  phasesOf,
  ownPhaseNumber,
  withCheck,
  withoutPhase,
  withPhase,
  withPlanDates,
  replanDays,
  type SkillEdit,
  skillTag,
  setJobTrack,
  type Settings,
  titleNews,
  trackOf,
  type TrackState,
  weeklySkills,
  withBuiltPlan,
  withEstimate,
  withGates,
  withHours,
  withJob,
  withOwnSkill,
  withoutOwnSkill,
  withParked,
  withSkill,
  wroteToThem,
} from '@ah/products/studytrack/domain';
import { StudyStore } from './study-store';

/** A card the learner wrote, before it has an id and a schedule. */
export interface DraftCard {
  readonly q: string;
  readonly a: string;
}

/** The skills that make up the job search. */
const PARKED_WITH_JOB = weeklySkills(blankState());

/** Adds `card` unless the tracker is full or has one with its id. */
function addCard(state: TrackState, card: Card | null): boolean {
  if (!card || state.cards.length >= MAX_CARDS) return false;
  if (state.cards.some((c) => c.id === card.id)) return false;
  state.cards.push(card);
  return true;
}

/** What finishing a skill changes, for its toast: ` · you can apply as …`. */
function newsOf(state: TrackState, skill: number, day: string): string {
  const news = titleNews(
    { ...state, done: { ...state.done, [skill]: day } },
    skill,
  );
  return news ? ` · ${news}` : '';
}

/** Removes the card `id` if it was never reviewed: nothing is lost. */
function dropUnreviewed(state: TrackState, id: string): void {
  state.cards = state.cards.filter((c) => c.id !== id || c.n > 0);
}

/**
 * Everything the learner can do, each as one change to the tracker. The
 * screens call these; the store saves, syncs and says what happened.
 */
@Injectable({ providedIn: 'root' })
export class StudyActions {
  private readonly store = inject(StudyStore);

  private today(): string {
    return this.store.model().todayIso;
  }

  /** How a toast names a skill. */
  private tag(skill: number): string {
    return skillTag(this.store.state(), skill);
  }

  // Study sessions

  /** Logs a session; false when the hours aren't a number above zero. */
  logSession(entry: {
    skill: number;
    hours: number;
    day: string;
    note: string;
    finishes: boolean;
    /** What the learner recalled, book closed (ADR-0038). */
    recall?: string;
    /** Questions they wrote to review later. */
    cards?: readonly DraftCard[];
    /** The material studied, for the cards. */
    material?: string;
  }): boolean {
    if (!(entry.hours > 0 && entry.hours <= 24)) {
      this.store.say('Enter the hours you studied');
      return false;
    }
    const today = this.today();
    // The cards first, so the toast can say how many fit.
    const cards = (entry.cards ?? [])
      .map((draft) =>
        newCard(
          {
            id: newId(),
            skill: entry.skill,
            q: draft.q,
            a: draft.a,
            m: entry.material,
          },
          today,
        ),
      )
      .filter((card): card is Card => card !== null)
      .slice(0, Math.max(0, MAX_CARDS - this.store.state().cards.length));
    const refused = (entry.cards?.length ?? 0) > 0 && !cards.length;
    this.store.commit(
      (s) => {
        const recall = (entry.recall ?? '').trim().slice(0, RECALL_MAX);
        s.logs.push({
          id: newId(),
          d: entry.day || today,
          s: entry.skill,
          h: entry.hours,
          n: entry.note.trim().slice(0, 500),
          at: Date.now(),
          ...(recall ? { r: recall } : {}),
        });
        if (entry.finishes) {
          s.done[entry.skill] = entry.day || today;
          addCard(s, revisitCard(s, entry.skill, today));
        }
        for (const card of cards) addCard(s, card);
      },
      // To the hundredth: the timer logs in steps of 0.05 h.
      `Logged ${Math.round(entry.hours * 100) / 100} h on ${this.tag(entry.skill)}` +
        (entry.finishes
          ? newsOf(this.store.state(), entry.skill, entry.day || today)
          : '') +
        (cards.length
          ? ` · ${plural(cards.length, 'card')} to review from tomorrow`
          : refused && this.store.state().cards.length >= MAX_CARDS
            ? ' · the cards are full: delete some to add more'
            : ''),
      true,
    );
    return true;
  }

  // Review cards (ADR-0038)

  /** Adds a card; false with a toast when it has no question. */
  addCard(skill: number, q: string, a: string): boolean {
    const card = newCard({ id: newId(), skill, q, a }, this.today());
    if (!card) {
      this.store.say('Write a question');
      return false;
    }
    if (this.store.state().cards.length >= MAX_CARDS) {
      this.store.say(`You have ${MAX_CARDS} cards: delete some to add more`);
      return false;
    }
    this.store.commit((s) => {
      addCard(s, card);
    }, 'Card added: first review tomorrow');
    return true;
  }

  editCard(id: string, q: string, a: string): boolean {
    const question = q.trim().slice(0, QUESTION_MAX);
    if (!question) {
      this.store.say('Write a question');
      return false;
    }
    this.store.commit((s) => {
      const card = s.cards.find((c) => c.id === id);
      if (!card) return;
      card.q = question;
      card.a = a.trim().slice(0, ANSWER_MAX);
    }, 'Card saved');
    return true;
  }

  deleteCard(id: string): void {
    this.store.commit(
      (s) => {
        s.cards = s.cards.filter((c) => c.id !== id);
      },
      'Card deleted',
      true,
    );
  }

  /** Records an answer and schedules the card's next review. */
  reviewCard(id: string, grade: Grade, sure: boolean | null): void {
    const today = this.today();
    this.store.commit((s) => {
      const at = s.cards.findIndex((c) => c.id === id);
      if (at >= 0) s.cards[at] = rateCard(s.cards[at], grade, today, sure);
    });
  }

  /** Logs today's planned hours of a skill in one tap. */
  logPlanned(skill: number, hours: number): void {
    this.logSession({
      skill,
      hours,
      day: this.today(),
      note: '',
      finishes: false,
    });
  }

  deleteLog(id: string): void {
    this.store.commit(
      (s) => {
        s.logs = s.logs.filter((l) => l.id !== id);
      },
      'Session deleted',
      true,
    );
  }

  // To-dos

  addTask(text: string): void {
    const t = text.trim().slice(0, 300);
    if (!t) return;
    const day = this.today();
    this.store.commit((s) => {
      (s.tasks[day] ??= []).push({ id: newId(), t, x: false });
    });
  }

  setTask(id: string, done: boolean): void {
    this.store.commit((s) => {
      const task = (s.tasks[this.today()] ?? []).find((t) => t.id === id);
      if (task) task.x = done;
    });
  }

  deleteTask(id: string): void {
    const day = this.today();
    this.store.commit(
      (s) => {
        s.tasks[day] = (s.tasks[day] ?? []).filter((t) => t.id !== id);
        if (!s.tasks[day].length) delete s.tasks[day];
      },
      'Task deleted',
      true,
    );
  }

  /** Moves a past day's open to-dos to today. */
  carryTasks(from: string): void {
    const day = this.today();
    this.store.commit((s) => {
      const open = (s.tasks[from] ?? []).filter((t) => !t.x);
      s.tasks[from] = (s.tasks[from] ?? []).filter((t) => t.x);
      if (!s.tasks[from].length) delete s.tasks[from];
      s.tasks[day] = [...(s.tasks[day] ?? []), ...open];
    });
  }

  // Ticks

  setMilestone(index: number, done: boolean): void {
    this.store.commit((s) => {
      if (done) s.ms[index] = this.today();
      else delete s.ms[index];
    });
  }

  /** Ticks one "you can …" of a skill (ADR-0059). */
  setCan(skill: number, index: number, done: boolean): void {
    if (!guideOf(skill).can[index]) return;
    this.store.commit((s) => {
      const id = `${skill}-${index}`;
      if (done) s.can[id] = this.today();
      else delete s.can[id];
    });
  }

  setGateCheck(id: string, done: boolean): void {
    this.store.commit((s) => {
      Object.assign(s, withCheck(s, id, done ? this.today() : null));
    });
  }

  setHabit(week: number, habit: Habit, done: boolean): void {
    this.store.commit((s) => {
      const ticked = { ...s.hab[week] };
      if (done) ticked[habit] = true;
      else delete ticked[habit];
      if (Object.keys(ticked).length) s.hab[week] = ticked;
      else delete s.hab[week];
    });
  }

  /** Ticks a Fluent Python chapter, and keeps the book's status in step. */
  setChapter(chapter: number, read: boolean): void {
    this.store.commit((s) => {
      if (read) s.fp[chapter] = this.today();
      else delete s.fp[chapter];
      // A chapter read is revisited from memory (ADR-0038).
      const info = FLUENT_CHAPTERS.find((c) => c.n === chapter);
      if (read && info && info.skill > 0) {
        addCard(s, chapterCard(info, this.today()));
      } else if (!read) {
        dropUnreviewed(s, chapterCardId(chapter));
      }
      const count = chaptersRead(s);
      if (count >= FLUENT_CORE.length) s.res['fluent'] = 'done';
      else if (count) s.res['fluent'] = 'doing';
      else delete s.res['fluent'];
    });
  }

  // Skills

  setEstimate(skill: number, hours: number): boolean {
    if (!isHours(hours)) return false;
    this.store.commit((s) => {
      Object.assign(s, withEstimate(s, skill, hours));
    });
    return true;
  }

  estimate(skill: number): number {
    return estimateOf(this.store.state(), skill);
  }

  toggleDone(skill: number): void {
    const done = !!this.store.state().done[skill];
    const news = done ? '' : newsOf(this.store.state(), skill, this.today());
    this.store.commit(
      (s) => {
        if (done) {
          delete s.done[skill];
          dropUnreviewed(s, revisitId(skill));
        } else {
          s.done[skill] = this.today();
          // A finished skill is revisited, not dropped (ADR-0038).
          addCard(s, revisitCard(s, skill, this.today()));
        }
      },
      done
        ? `${this.tag(skill)} reopened`
        : `${this.tag(skill)} marked done${news} · a review card is due tomorrow`,
      true,
    );
  }

  /**
   * Sets a skill aside, or takes it back into the plan (ADR-0059). Its
   * hours and ticks stay; only the totals and the end date leave it out.
   */
  setParked(skill: number, parked: boolean): void {
    const before = this.store.state();
    if ((trackOf(before, skill) === 'parked') === parked) return;
    this.store.commit(
      (s) => {
        Object.assign(s, withParked(s, skill, parked));
      },
      parked
        ? `${this.tag(skill)} parked · its hours and ticks are kept`
        : `${this.tag(skill)} is back in the plan`,
      true,
    );
  }

  // The plan itself (ADR-0075)

  /**
   * Puts a skill where the learner wants it, or takes a parked one back
   * there, with the hours and the name they give it. Saved as it was, it
   * changes and says nothing.
   */
  changeSkill(skill: number, edit: SkillEdit): void {
    const before = this.store.state();
    const after = withSkill(before, skill, edit);
    if (!changedParts(before, after).length) return;
    const tag = this.tag(skill);
    const { at } = phaseOf(after, skill);
    const said =
      trackOf(before, skill) === 'parked'
        ? `${tag} is back, in phase ${at}`
        : phaseOf(before, skill).n === edit.phase
          ? `${tag} changed`
          : `${tag} moved to phase ${at}`;
    this.store.commit(
      (s) => {
        Object.assign(s, withSkill(s, skill, edit));
      },
      said,
      true,
    );
  }

  /** Adds a skill of the learner's own to a phase. */
  addSkill(edit: SkillEdit & { readonly name: string }): void {
    const n = ownNumber(this.store.state());
    const { at } = phaseOf(withOwnSkill(this.store.state(), n, edit), n);
    this.store.commit(
      (s) => {
        Object.assign(s, withOwnSkill(s, n, edit));
      },
      `${edit.name} added to phase ${at}`,
      true,
    );
  }

  /** Removes a skill they added; one they studied is parked instead. */
  removeSkill(skill: number): void {
    const before = this.store.state();
    const tag = this.tag(skill);
    this.store.commit(
      (s) => {
        Object.assign(s, withoutOwnSkill(s, skill));
      },
      hasRecords(before, skill)
        ? `${tag} parked · its hours are kept`
        : `${tag} removed`,
      true,
    );
  }

  /** Puts the gates on these days, after one was moved by hand. */
  setGates(at: number, days: readonly number[]): void {
    this.store.commit(
      (s) => {
        Object.assign(s, withGates(s, days));
      },
      `Gate ${at} is on ${formatDayYear(days[at - 1])} now`,
      true,
    );
  }

  // Its phases (ADR-0076)

  /**
   * Saves a phase: one of the plan's, one of theirs, or a new one for null.
   * False when its gate can't be on that day. Saved as it was, it changes
   * and says nothing.
   */
  savePhase(phase: PhaseId | null, edit: PhaseEdit): boolean {
    const before = this.store.state();
    const n = phase ?? ownPhaseNumber(before);
    const after = withPhase(before, n, edit, this.store.today());
    if (!after) return false;
    if (!changedParts(before, after).length) return true;
    const at = phasesOf(after).find((p) => p.n === n)?.at;
    this.store.commit(
      (s) => {
        Object.assign(s, after);
      },
      phase === null
        ? `Phase ${at}, ${edit.name}, added`
        : `Phase ${at} changed`,
      true,
    );
    return true;
  }

  /** Removes a phase; its skills and its checks go to another. */
  removePhase(phase: PhaseId, into: PhaseId): void {
    const { name } = this.phase(phase);
    const to = this.phase(into).name;
    this.store.commit(
      (s) => {
        Object.assign(s, withoutPhase(s, phase, into));
      },
      `${name} removed · its skills are in ${to}`,
      true,
    );
  }

  private phase(n: PhaseId) {
    const phases = phasesOf(this.store.state());
    return phases.find((p) => p.n === n) ?? phases[0];
  }

  /** The plan as it was built; everything studied stays. */
  restorePlan(): void {
    this.store.commit(
      (s) => {
        Object.assign(s, withBuiltPlan(s));
      },
      'Back to the built-in plan · your hours and ticks are kept',
      true,
    );
  }

  // Materials

  setMaterial(id: string, status: MaterialStatus | ''): void {
    this.store.commit((s) => {
      if (status) s.res[id] = status;
      else delete s.res[id];
    });
  }

  /** Adds the learner's own material; false with a toast when it doesn't fit. */
  addMaterial(entry: {
    skill: number;
    title: string;
    url: string;
    type: MaterialType;
  }): boolean {
    const t = entry.title.trim().slice(0, 140);
    const u = entry.url.trim();
    if (!t) {
      this.store.say('Add a title');
      return false;
    }
    if (!isSafeUrl(u)) {
      this.store.say('Use a link that starts with https://');
      return false;
    }
    this.store.commit(
      (s) => {
        s.myres.push({
          id: `u${newId()}`,
          s: entry.skill,
          t,
          u,
          k: entry.type,
        });
      },
      `Added to ${this.tag(entry.skill)}`,
    );
    return true;
  }

  removeMaterial(id: string): void {
    this.store.commit(
      (s) => {
        s.myres = s.myres.filter((m) => m.id !== id);
        delete s.res[id];
        delete s.pl[id];
      },
      'Material removed',
      true,
    );
  }

  /** Remembers the page a material's PDF is open at; it syncs (ADR-0036). */
  setPage(id: string, page: number): void {
    if (!isMaterialId(id) || !isPage(page)) return;
    if (this.store.state().pl[id] === page) return;
    this.store.commit((s) => {
      if (page === 1) delete s.pl[id];
      else s.pl[id] = page;
    });
  }

  // Weeks and settings

  setWeekHours(week: number, hours: number | null): void {
    this.store.commit((s) => {
      if (hours === null) delete s.set.ov[week];
      else s.set.ov[week] = Math.max(0, Math.min(80, hours));
    });
  }

  /**
   * The same hours every week, or the plan's own weeks for null. The plan's
   * weeks already go easy in Ramadan.
   */
  setHours(hours: number | null): void {
    this.store.commit((s) => {
      s.set = withHours(s, hours).set;
    });
  }

  setSettings(change: Partial<Pick<Settings, 'days' | 'mode' | 'refm'>>): void {
    this.store.commit((s) => {
      Object.assign(s.set, change);
    });
  }

  // The dates (ADR-0058)

  /**
   * Counts the plan's dates again from today, at `hours` a week or in the
   * plan's own weeks (null), which become the planned hours. False when
   * there are no dates to give.
   */
  recalculate(hours: number | null): boolean {
    const replan = replanAt(this.store.state(), this.store.today(), hours);
    if (!replan) return false;
    const days = replanDays(this.store.state(), replan);
    this.store.commit(
      (s) => {
        s.set = withHours(s, hours).set;
        s.re = replan;
      },
      `New dates from today: Gate ${days.length} is on ${formatDayYear(days[days.length - 1])}`,
      true,
    );
    return true;
  }

  /** Back to the dates the plan was written with. */
  restoreDates(): void {
    this.store.commit(
      (s) => {
        Object.assign(s, withPlanDates(s));
      },
      "Back to the plan's own dates",
      true,
    );
  }

  /** Turns a study day on or off; one at least stays on. */
  setStudyDay(index: number, on: boolean): boolean {
    const days = [...this.store.state().set.days];
    days[index] = on ? 1 : 0;
    if (!days.some(Boolean)) {
      this.store.say('Keep at least one study day');
      return false;
    }
    this.setSettings({ days });
    return true;
  }

  // Jobs

  /** Adds an application; its id, or null without a company's name. */
  addApplication(entry: {
    day: string;
    company: string;
    role: string;
    channel: Channel;
    status: ApplicationStatus;
    /** The ad's address, as typed. */
    link?: string;
  }): string | null {
    const co = entry.company.trim().slice(0, 140);
    if (!co) return null;
    const link = jobLink(entry.link ?? '');
    if (entry.link?.trim() && !link) {
      this.store.say('That link is not one the app can open');
      return null;
    }
    const app: Application = {
      id: newId(),
      d: entry.day || this.today(),
      co,
      role: entry.role.trim().slice(0, 140),
      ch: entry.channel,
      st: entry.status,
      iv: entry.status === 'interview' || entry.status === 'offer',
    };
    this.store.commit((s) => {
      s.apps.push(app);
      if (link) setJobTrack(s, app.id, (track) => (track.u = link));
    }, 'Application added');
    return app.id;
  }

  setApplicationStatus(id: string, status: ApplicationStatus): void {
    const app = this.store.state().apps.find((a) => a.id === id);
    if (!app || app.st === status) return;
    const { label } = APPLICATION_STATUSES.find(
      (s) => s.id === status,
    ) as (typeof APPLICATION_STATUSES)[number];
    this.store.commit(
      (s) => moveJob(s, id, status, this.today()),
      `${app.co}: ${label.toLowerCase()}`,
      true,
    );
  }

  /** The company, the role, the channel, or the day it was sent. */
  changeApplication(
    id: string,
    change: Partial<Pick<Application, 'co' | 'role' | 'ch' | 'd'>>,
  ): void {
    const co = change.co?.trim().slice(0, 140);
    if (co === '') {
      this.store.say('An application needs a company');
      return;
    }
    this.store.commit((s) => {
      const app = s.apps.find((a) => a.id === id);
      if (!app) return;
      if (co) app.co = co;
      if (change.role !== undefined) {
        app.role = change.role.trim().slice(0, 140);
      }
      if (change.ch) app.ch = change.ch;
      if (isIsoDay(change.d)) app.d = change.d;
    });
  }

  /** The learner wrote to them: a follow-up, an answer or a thank-you. */
  wroteTo(id: string): void {
    const app = this.store.state().apps.find((a) => a.id === id);
    if (!app) return;
    this.store.commit(
      (s) => wroteToThem(s, id, this.today()),
      `Noted: you wrote to ${app.co} today`,
      true,
    );
  }

  /** The day of the next step; empty for the app's own. */
  setNextStep(id: string, day: string): void {
    this.store.commit((s) =>
      setJobTrack(s, id, (track) => {
        if (isIsoDay(day)) track.nx = day;
        else delete track.nx;
      }),
    );
  }

  /** False when the address isn't one a page may open. */
  setJobLink(id: string, typed: string): boolean {
    const link = jobLink(typed);
    if (typed.trim() && !link) {
      this.store.say('That link is not one the app can open');
      return false;
    }
    this.store.commit((s) =>
      setJobTrack(s, id, (track) => {
        if (link) track.u = link;
        else delete track.u;
      }),
    );
    return true;
  }

  setJobContact(id: string, who: string): void {
    this.store.commit((s) => setJobTrack(s, id, (track) => (track.who = who)));
  }

  /** The name of the CV's file, once it's kept on this device. */
  setJobCv(id: string, name: string | null): void {
    this.store.commit((s) =>
      setJobTrack(s, id, (track) => {
        if (name) track.cv = name;
        else delete track.cv;
      }),
    );
  }

  /** The ad, the letter, the answers or the notes; blank takes it away. */
  setJobText(id: string, kind: JobText, words: string): void {
    const key = jobTextKey(id, kind);
    const kept = words.trim() ? words.slice(0, JOB_TEXT_MAX) : '';
    if ((this.store.state().jt[key] ?? '') === kept) return;
    this.store.commit((s) => {
      if (kept) s.jt[key] = kept;
      else delete s.jt[key];
    });
  }

  /** Puts a moment of the history on another day. */
  setJobMoment(id: string, index: number | null, day: string): void {
    if (!isIsoDay(day)) return;
    this.store.commit((s) => changeMoment(s, id, index, day));
  }

  deleteJobMoment(id: string, index: number): void {
    this.store.commit(
      (s) => changeMoment(s, id, index, null),
      'Taken out of the history',
      true,
    );
  }

  /**
   * The learner got the job: the search is parked, the weeks get shorter
   * and the dates are counted again from today, in one undoable step.
   */
  gotJob(): void {
    const next = withJob(this.store.state(), this.store.today());
    const days = next.re ? replanDays(next, next.re) : [];
    const end = days.length
      ? `, and Gate ${days.length} moves to ${formatDayYear(days[days.length - 1])}`
      : '';
    this.store.commit(
      (s) => {
        Object.assign(s, next);
      },
      `Well done! The search is parked, ${oneDecimal(next.set.wh)} h a week from now on${end}`,
      true,
    );
  }

  /** Looking for a job again: the weekly skills come back. */
  searchAgain(): void {
    this.store.commit(
      (s) => {
        for (const { n } of PARKED_WITH_JOB) {
          Object.assign(s, withParked(s, n, false));
        }
      },
      'The weekly job search is back in the plan',
      true,
    );
  }

  deleteApplication(id: string): void {
    this.store.commit((s) => removeJob(s, id), 'Application deleted', true);
  }

  // Backup

  backup(): string {
    return JSON.stringify(this.store.state());
  }

  /** Restores pasted text; false when it isn't a backup of this tracker. */
  restore(text: string): boolean {
    const state = parseBackup(text);
    if (!state) {
      this.store.say('That text is not a backup from this tracker');
      return false;
    }
    this.store.replace(state, 'Backup restored');
    return true;
  }

  erase(): void {
    this.store.replace(blankState(), 'Tracker erased');
  }
}
