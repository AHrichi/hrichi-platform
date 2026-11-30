import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import type { Activity, Duty, DutyRole } from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';

interface Post {
  /** Unique on the page: activity and the post's place in its crew. */
  readonly key: string;
  readonly activityId: string;
  readonly role: DutyRole;
  /** 1 for the first post of a role, 2 for a second one, and so on. */
  readonly nth: number;
}

function postsOf(activity: Activity): Post[] {
  const seen = new Map<DutyRole, number>();
  return activity.requiredCrew.map((role, i) => {
    const nth = (seen.get(role) ?? 0) + 1;
    seen.set(role, nth);
    return { key: `${activity.id}#${i}`, activityId: activity.id, role, nth };
  });
}

/** Today's duties laid onto the posts, first come first served. */
function assign(
  activities: readonly Activity[],
  duties: readonly Duty[],
): Map<string, string> {
  const out = new Map<string, string>();
  for (const activity of activities) {
    const left = duties.filter((d) => d.activityId === activity.id);
    for (const post of postsOf(activity)) {
      const i = left.findIndex((d) => d.role === post.role);
      if (i >= 0) {
        out.set(post.key, left[i]?.staffId ?? '');
        left.splice(i, 1);
      }
    }
  }
  return out;
}

/**
 * Feature 13: who holds each post today. The board closes an activity
 * while a required post is empty. Saved whole, with a connection; the
 * database allows it with `rota.manage` only.
 */
@Component({
  selector: 'ga-rota-screen',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rota-screen.html',
  styleUrl: './inputs.scss',
})
export class RotaScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly board = inject(ParkBoard);

  protected readonly groups = computed(() =>
    this.board
      .activities()
      .map((activity) => ({ activity, posts: postsOf(activity) })),
  );
  private readonly picked = linkedSignal(() =>
    assign(this.board.activities(), this.board.duties()),
  );
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly problem = signal('');

  constructor() {
    if (!this.board.loaded()) void this.board.load();
  }

  protected staffOn(post: Post): string {
    return this.picked().get(post.key) ?? '';
  }

  protected label(post: Post): string {
    const role = this.i18n.t().roles[post.role];
    const twin = this.groups()
      .find((g) => g.activity.id === post.activityId)
      ?.posts.filter((p) => p.role === post.role).length;
    return twin && twin > 1 ? `${role} ${this.i18n.num(post.nth)}` : role;
  }

  protected pick(post: Post, event: Event): void {
    const next = new Map(this.picked());
    next.set(post.key, (event.target as HTMLSelectElement).value);
    this.picked.set(next);
    this.message.set('');
    this.problem.set('');
  }

  protected async save(): Promise<void> {
    const t = this.i18n.t().rota;
    const lang = this.i18n.lang();
    this.message.set('');
    this.problem.set('');
    const duties: Duty[] = [];
    for (const { activity, posts } of this.groups()) {
      const people = new Set<string>();
      for (const post of posts) {
        const staffId = this.staffOn(post);
        if (!staffId) continue;
        if (people.has(staffId)) {
          const name =
            this.board.staff().find((s) => s.id === staffId)?.fullName ?? '';
          this.problem.set(t.twice(name, activity.name[lang]));
          return;
        }
        people.add(staffId);
        duties.push({ staffId, activityId: activity.id, role: post.role });
      }
    }
    this.saving.set(true);
    try {
      await this.board.saveRota(duties);
      this.message.set(t.saved);
    } catch (error) {
      this.problem.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.saving.set(false);
    }
  }
}
