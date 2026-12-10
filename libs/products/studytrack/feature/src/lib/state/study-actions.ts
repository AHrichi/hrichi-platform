import { inject, Injectable } from '@angular/core';
import {
  type Application,
  type ApplicationStatus,
  blankState,
  type Channel,
  chaptersRead,
  estimateOf,
  FLUENT_CORE,
  type Habit,
  isMaterialId,
  isPage,
  isSafeUrl,
  type MaterialStatus,
  type MaterialType,
  newId,
  parseBackup,
  SKILLS,
  type Settings,
} from '@ah/products/studytrack/domain';
import { StudyStore } from './study-store';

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

  // Study sessions

  /** Logs a session; false when the hours aren't a number above zero. */
  logSession(entry: {
    skill: number;
    hours: number;
    day: string;
    note: string;
    finishes: boolean;
  }): boolean {
    if (!(entry.hours > 0 && entry.hours <= 24)) {
      this.store.say('Enter the hours you studied');
      return false;
    }
    this.store.commit(
      (s) => {
        s.logs.push({
          id: newId(),
          d: entry.day || this.today(),
          s: entry.skill,
          h: entry.hours,
          n: entry.note.trim().slice(0, 500),
          at: Date.now(),
        });
        if (entry.finishes) s.done[entry.skill] = entry.day || this.today();
      },
      // To the hundredth: the timer logs in steps of 0.05 h.
      `Logged ${Math.round(entry.hours * 100) / 100} h on #${entry.skill}`,
      true,
    );
    return true;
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

  setGateCheck(id: string, done: boolean): void {
    this.store.commit((s) => {
      if (done) s.gc[id] = this.today();
      else delete s.gc[id];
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
      const count = chaptersRead(s);
      if (count === FLUENT_CORE.length) s.res['fluent'] = 'done';
      else if (count) s.res['fluent'] = 'doing';
      else delete s.res['fluent'];
    });
  }

  // Skills

  setEstimate(skill: number, hours: number): boolean {
    if (!(hours >= 0 && hours <= 400)) return false;
    this.store.commit((s) => {
      if (hours === SKILLS[skill - 1].hours) delete s.est[skill];
      else s.est[skill] = hours;
    });
    return true;
  }

  estimate(skill: number): number {
    return estimateOf(this.store.state(), skill);
  }

  toggleDone(skill: number): void {
    const done = !!this.store.state().done[skill];
    this.store.commit(
      (s) => {
        if (done) delete s.done[skill];
        else s.done[skill] = this.today();
      },
      done ? `#${skill} reopened` : `#${skill} marked done`,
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
    this.store.commit((s) => {
      s.myres.push({ id: `u${newId()}`, s: entry.skill, t, u, k: entry.type });
    }, `Added to #${entry.skill}`);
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

  /** Ramadan 2027 falls in weeks 10 to 14: 15 hours each. */
  ramadan(): void {
    this.store.commit(
      (s) => {
        for (let w = 10; w <= 14; w++) s.set.ov[w] = 15;
      },
      'Weeks 10 to 14 set to 15 h',
      true,
    );
  }

  setSettings(change: Partial<Omit<Settings, 'ov'>>): void {
    this.store.commit((s) => {
      Object.assign(s.set, change);
    });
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

  addApplication(entry: {
    day: string;
    company: string;
    role: string;
    channel: Channel;
    status: ApplicationStatus;
  }): boolean {
    const co = entry.company.trim().slice(0, 140);
    if (!co) return false;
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
    }, 'Application added');
    return true;
  }

  setApplicationStatus(id: string, status: ApplicationStatus): void {
    this.store.commit((s) => {
      const app = s.apps.find((a) => a.id === id);
      if (!app) return;
      app.st = status;
      if (status === 'interview' || status === 'offer') app.iv = true;
    });
  }

  deleteApplication(id: string): void {
    this.store.commit(
      (s) => {
        s.apps = s.apps.filter((a) => a.id !== id);
      },
      'Application deleted',
      true,
    );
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
