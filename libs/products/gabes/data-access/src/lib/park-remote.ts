import type {
  Activity,
  CheckEvent,
  ChecklistItem,
  ChecklistKind,
  Duty,
  Localized,
  Staff,
  WindReading,
} from '@ah/products/gabes/domain';

/** Everything the status board needs for today. */
export interface ParkDay {
  readonly activities: readonly Activity[];
  readonly staff: readonly Staff[];
  readonly duties: readonly Duty[];
  readonly checks: readonly CheckEvent[];
  readonly wind: readonly WindReading[];
  readonly windMaxAgeMinutes: number;
  readonly checklists: readonly ChecklistItem[];
}

/**
 * The app's one way to the server (the same port shape as Greenhouse's,
 * ADR-0026). A Supabase adapter and a demo adapter implement it, and the
 * screens never know which one they hold. Failures are `RemoteError`s.
 */
export interface ParkRemote {
  /** True for the demo: the screens say the data is made up. */
  readonly isDemo: boolean;
  today(): Promise<ParkDay>;
  /**
   * Stores a check once, however many times it is sent: its id is made on
   * the phone (review §3.2).
   */
  recordCheck(check: CheckEvent): Promise<void>;
  /** Stores a gust reading once, like a check: its id is made on the phone. */
  recordWind(reading: WindReading): Promise<void>;
  /** Replaces the whole rota of one park day (YYYY-MM-DD). */
  saveRota(day: string, duties: readonly Duty[]): Promise<void>;
  /** Replaces one activity's checklist of one kind, in this order. */
  saveChecklist(
    activityId: string,
    kind: ChecklistKind,
    lines: readonly Localized[],
  ): Promise<readonly ChecklistItem[]>;
}
