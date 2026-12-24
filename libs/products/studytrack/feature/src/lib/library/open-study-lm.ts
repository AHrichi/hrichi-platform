import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  Injectable,
  input,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { findMaterial, inStudyLm } from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { type BackTo, cameFrom, LEARN } from './open-site';
import { StudyLmLinks } from './study-lm';

/** What was being studied when StudyLM was asked for. */
export interface StudyLmPlace {
  /** The material's id. */
  readonly material: string;
  readonly page: number | undefined;
}

/** StudyLM, open on one skill. */
export interface StudyLmVisit {
  readonly skill: number;
  /**
   * Its address, with the notes as they were when it was opened. Written
   * again with every hour logged, they would load the page again under the
   * learner's hands.
   */
  readonly address: string;
  /** Another number starts it again. */
  readonly starts: number;
  readonly place: StudyLmPlace;
  readonly back: BackTo;
}

/** Each one is a whole app in memory, so only the latest stay. */
const KEPT = 3;

/**
 * StudyLM inside Study Track (ADR-0060). Its AI works inside its page, for
 * minutes at a time, so the shell keeps it loaded when the learner goes
 * back to the book meanwhile, as another tab would. Each skill has its own.
 */
@Injectable({ providedIn: 'root' })
export class OpenStudyLm {
  private readonly links = inject(StudyLmLinks);
  private readonly store = inject(StudyStore);
  /** Each keeps its place in the list: a frame that moves loads again. */
  private readonly open = signal<readonly StudyLmVisit[]>([]);
  readonly visits = this.open.asReadonly();
  private readonly onScreen = signal<number | null>(null);
  /** The skill on screen, if it is on screen. */
  readonly shown = this.onScreen.asReadonly();
  /** The skills, the last one seen at the end. */
  private seen: readonly number[] = [];

  show(skill: number, place: StudyLmPlace, from: BackTo | null): void {
    const back = from ?? LEARN;
    this.seen = [...this.seen.filter((s) => s !== skill), skill].slice(-KEPT);
    this.open.update((all) => {
      if (all.some((v) => v.skill === skill)) {
        return all.map((v) => (v.skill === skill ? { ...v, place, back } : v));
      }
      const visit: StudyLmVisit = {
        skill,
        address: this.address(skill, place),
        starts: 0,
        place,
        back,
      };
      // In the place of the one that has to go, so that no other moves.
      return all.length < KEPT
        ? [...all, visit]
        : all.map((v) => (this.seen.includes(v.skill) ? v : visit));
    });
    this.onScreen.set(skill);
  }

  hide(): void {
    this.onScreen.set(null);
  }

  /** Starts it again at New Subject, with the notes of now. */
  restart(skill: number): void {
    this.open.update((all) =>
      all.map((v) =>
        v.skill === skill
          ? {
              ...v,
              address: this.address(skill, v.place),
              starts: v.starts + 1,
            }
          : v,
      ),
    );
  }

  private address(skill: number, { material, page }: StudyLmPlace): string {
    return this.links.forSkill(skill, {
      current: findMaterial(this.store.state(), material),
      page,
    });
  }
}

/**
 * StudyLM's address in the app, `/studylm/:skill?m=ddia&p=40`. It only says
 * which one is on screen: the shell draws it (see `OpenStudyLm`).
 */
@Component({
  selector: 'st-study-lm-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class StudyLmScreen {
  /** The skill, from the route. */
  readonly skill = input.required({ transform: numberAttribute });
  /** The material it's opened from, and its page. */
  readonly m = input<string>();
  readonly p = input<string>();

  constructor() {
    const studyLm = inject(OpenStudyLm);
    const from = cameFrom(inject(Router));
    effect(() => {
      const skill = this.skill();
      const place = {
        material: this.m() ?? '',
        page: Number(this.p()) || undefined,
      };
      untracked(() => studyLm.show(skill, place, from));
    });
    inject(DestroyRef).onDestroy(() => studyLm.hide());
  }
}

/** StudyLM has no place for some skills, such as French or applications. */
export const studyLmGuard: CanActivateFn = (route) =>
  inStudyLm(Number(route.paramMap.get('skill')))
    ? true
    : inject(Router).createUrlTree(['/learn']);
