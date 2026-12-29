import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LESSONS } from '@ah/products/code-route/domain';
import { AhBadge, AhButton } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { CarPicture } from '../ui/car-picture';
import { CrIcon } from '../ui/icon';

/** The car, the quick decisions, and the lessons at the wheel. */
@Component({
  selector: 'cr-drive-screen',
  imports: [AhBadge, AhButton, CarPicture, CrIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './drive-screen.html',
  styleUrls: ['./screen.scss', './drive-screen.scss'],
})
export class DriveScreen {
  protected readonly i18n = inject(RouteI18n);
  protected readonly progress = inject(ProgressStore);
  protected readonly vehicle = this.progress.vehicle;

  protected readonly lessons = computed(() => {
    const t = this.i18n.t();
    return LESSONS.map((lesson) => ({
      id: lesson.id,
      name: t.lessons[lesson.id].name,
      goal: t.lessons[lesson.id].goal,
      minutes: t.drive.minutes(this.i18n.num(lesson.minutes)),
      best: this.progress.lessons()[lesson.id]?.best ?? null,
    }));
  });
}
