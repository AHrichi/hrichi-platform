import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Injectable,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { isDate } from '@ah/products/gabes/domain';
import { map } from 'rxjs';
import { CalendarI18n } from './calendar-i18n';

/**
 * For a page the calendar opened (`?back=<day>`): once its form is saved or
 * left, back to that day on the calendar.
 */
@Injectable({ providedIn: 'root' })
export class CalendarReturn {
  private readonly router = inject(Router);

  /** True when it went back; false: this page wasn't opened from there. */
  go(route: ActivatedRoute, day: string | null = null): boolean {
    const back = route.snapshot.queryParamMap.get('back');
    if (!back || !isDate(back)) return false;
    void this.router.navigate(['/calendar'], {
      queryParams: { day: day ?? back },
    });
    return true;
  }
}

/** "← Calendar", on a page the calendar opened. */
@Component({
  selector: 'ga-calendar-back',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (day(); as d) {
      <a
        class="ah-back-link"
        routerLink="/calendar"
        [queryParams]="{ day: d }"
        >{{ i18n.t().back }}</a
      >
    }
  `,
})
export class CalendarBack {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly day = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((q) => {
        const back = q.get('back');
        return back && isDate(back) ? back : null;
      }),
    ),
  );
}
