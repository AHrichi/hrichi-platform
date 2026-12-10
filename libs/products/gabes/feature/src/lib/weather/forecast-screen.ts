import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  type ActivityOutlook,
  addDays,
  compassOf,
  type ForecastDay,
  type ForecastPoint,
  forecastDays,
  forecastIsOld,
  isAllDay,
  parkDay,
  skyOf,
  type Sky,
  type WindOutlook,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ForecastStore } from './forecast-store';

const VARIANT: Record<WindOutlook, BadgeVariant> = {
  over: 'danger',
  near: 'warning',
  clear: 'success',
  unclear: 'neutral',
  'no-limit': 'neutral',
};

const ICON: Record<Sky, string> = {
  clear: '☀️',
  fair: '🌤️',
  'partly-cloudy': '⛅',
  cloudy: '☁️',
  fog: '🌫️',
  showers: '🌦️',
  rain: '🌧️',
  sleet: '🌨️',
  snow: '❄️',
  thunder: '⛈️',
  unknown: '·',
};

const RANK: readonly WindOutlook[] = [
  'no-limit',
  'unclear',
  'clear',
  'near',
  'over',
];

/**
 * Feature 12, the planning half: MET Norway's forecast for the park, a
 * week ahead, with each wind-sensitive activity's gusts against its own
 * limit. Everyone on the team reads it. It never opens or closes
 * anything: the board does that on the gust measured at the tower.
 */
@Component({
  selector: 'ga-forecast-screen',
  imports: [AhBadge, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './forecast-screen.html',
  styleUrls: ['../inputs/inputs.scss', './forecast-screen.scss'],
})
export class ForecastScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly store = inject(ForecastStore);
  private readonly board = inject(ParkBoard);
  private readonly now = signal(new Date());

  protected readonly days = computed<readonly ForecastDay[]>(() => {
    const f = this.store.forecast();
    return f ? forecastDays(f, this.board.activities(), this.now()) : [];
  });

  /** MET Norway gives no gusts here at all (outside the Nordics). */
  protected readonly noGusts = computed(() => {
    const points = this.store.forecast()?.points ?? [];
    return points.length > 0 && points.every((p) => p.gustKmh === null);
  });

  protected readonly old = computed(() => {
    const f = this.store.forecast();
    return f !== null && forecastIsOld(f, this.now());
  });

  constructor() {
    void this.refresh();
    if (!this.board.loaded()) void this.board.load();
  }

  protected async refresh(): Promise<void> {
    this.now.set(new Date());
    await this.store.load();
  }

  protected dayName(day: string): string {
    const t = this.i18n.t().forecast;
    const today = parkDay(this.now());
    if (day === today) return t.today;
    if (day === addDays(today, 1)) return t.tomorrow;
    return new Intl.DateTimeFormat(this.i18n.locale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${day}T00:00:00Z`));
  }

  /** "07:13" today, "30 Nov 2026, 19:13" before, on the park's clock. */
  protected moment(iso: string): string {
    const day = parkDay(new Date(iso));
    return day === parkDay(this.now())
      ? this.i18n.time(iso)
      : `${this.i18n.day(day)}, ${this.i18n.time(iso)}`;
  }

  /** The day's border: its worst outlook. */
  protected dayOutlook(day: ForecastDay): WindOutlook {
    return day.activities.reduce<WindOutlook>(
      (worst, a) =>
        RANK.indexOf(a.outlook) > RANK.indexOf(worst) ? a.outlook : worst,
      'no-limit',
    );
  }

  protected variant(outlook: WindOutlook): BadgeVariant {
    return VARIANT[outlook];
  }

  protected icon(symbol: string | null): string {
    const sky = skyOf(symbol);
    // A clear night isn't sunny.
    if (symbol?.endsWith('_night') && (sky === 'clear' || sky === 'fair')) {
      return '🌙';
    }
    return ICON[sky];
  }

  protected dayIcon(day: ForecastDay): string {
    return ICON[day.sky];
  }

  protected skyName(symbol: string | null): string {
    return this.i18n.t().forecast.sky[skyOf(symbol)];
  }

  protected temperature(day: ForecastDay): string {
    if (day.lowC === null || day.highC === null) return '';
    return this.i18n
      .t()
      .forecast.temperature(this.i18n.num(day.lowC), this.i18n.num(day.highC));
  }

  protected rain(day: ForecastDay): string {
    const t = this.i18n.t().forecast;
    return day.rainMm > 0 ? t.rain(this.i18n.decimal(day.rainMm, 1)) : t.dry;
  }

  protected wind(day: ForecastDay): string {
    const t = this.i18n.t().forecast;
    const wind = this.i18n.decimal(day.peakWindKmh ?? 0, 1);
    return day.peakGustKmh === null
      ? t.windOnly(wind)
      : t.wind(wind, this.i18n.decimal(day.peakGustKmh, 1));
  }

  protected outlookText(o: ActivityOutlook): string {
    const t = this.i18n.t().forecast;
    const top = this.i18n.decimal(o.peakKmh ?? 0, 1);
    const wind = o.basis === 'wind';
    switch (o.outlook) {
      case 'over': {
        const spans = this.i18n.list(
          o.over.map((s) =>
            isAllDay(s)
              ? t.allDay
              : s.to === null
                ? t.spanToEnd(s.from)
                : t.span(s.from, s.to),
          ),
        );
        return wind ? t.overWindAt(spans) : t.overAt(spans);
      }
      case 'near':
        return wind ? t.nearWindAt(top) : t.nearAt(top);
      case 'clear':
        return t.clearAt(top);
      case 'unclear':
        return t.unclearAt(top);
      case 'no-limit':
        return t.noLimit;
    }
  }

  protected limit(o: ActivityOutlook): string {
    const limit = o.activity.windLimitKmh;
    return limit === null
      ? ''
      : this.i18n.t().forecast.limit(this.i18n.num(limit));
  }

  protected from(p: ForecastPoint): string {
    const c = compassOf(p.fromDegrees);
    return c ? this.i18n.t().forecast.compass[c] : '';
  }

  /** The arrow points where the wind blows to. */
  protected arrow(p: ForecastPoint): string {
    return `rotate(${(p.fromDegrees ?? 0) + 180}deg)`;
  }

  protected value(v: number | null, digits = 0): string {
    return v === null ? '–' : this.i18n.decimal(v, digits);
  }
}
