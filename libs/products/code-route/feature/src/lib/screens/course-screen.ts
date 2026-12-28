import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  CHAPTERS,
  rulesOf,
  searchCourse,
  signsOf,
} from '@ah/products/code-route/domain';
import { AhProgressBar } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { SignPicture } from '../ui/sign-picture';

/** The eleven chapters, and one search over all of them. */
@Component({
  selector: 'cr-course-screen',
  imports: [AhProgressBar, RouterLink, SignPicture],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-screen.html',
  styleUrls: ['./screen.scss', './course-screen.scss'],
})
export class CourseScreen {
  protected readonly i18n = inject(RouteI18n);
  private readonly progress = inject(ProgressStore);

  protected readonly query = signal('');
  protected readonly hits = computed(() => searchCourse(this.query()));

  protected readonly chapters = computed(() =>
    CHAPTERS.map((chapter, i) => {
      const rules = rulesOf(chapter);
      const signs = chapter.sections.reduce(
        (sum, s) => sum + (s.kind === 'signs' ? signsOf(s.family).length : 0),
        0,
      );
      return {
        id: chapter.id,
        number: i + 1,
        title: chapter.title,
        rules: rules.length,
        known: rules.filter((rule) => this.progress.known().has(rule.id))
          .length,
        signs,
      };
    }),
  );

  protected search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }
}
