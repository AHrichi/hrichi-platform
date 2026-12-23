import { inject, Injectable } from '@angular/core';
import {
  type GateNight,
  parkDay,
  type Screening,
  screeningDay,
} from '@ah/products/gabes/domain';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';
import { GATE_AR } from './i18n/gate-copy.ar';
import { type GateCopy, GATE_EN } from './i18n/gate-copy.en';
import { GATE_FR } from './i18n/gate-copy.fr';
import type { Lang } from '@ah/products/gabes/domain';

export const GATE_COPY: Readonly<Record<Lang, GateCopy>> = {
  en: GATE_EN,
  fr: GATE_FR,
  ar: GATE_AR,
};

/** Nights the gate gets ready for: today's and the next week's. */
export const GATE_DAYS_AHEAD = 7;
/** A saved list is dropped this long after its night: names don't linger. */
const KEEP_AFTER_MS = 36 * 3_600_000;

/** A night at the gate: from the server, or only as this phone kept it. */
export interface GateRow {
  readonly id: string;
  readonly title: string;
  readonly startsAt: string;
  readonly saved: GateNight | null;
  readonly today: boolean;
}

/**
 * The gate's lists on this phone (ADR-0045): which nights to get ready,
 * and each night's tickets, downloaded while there is signal.
 */
@Injectable({ providedIn: 'root' })
export class GateStore {
  private readonly db = inject(PARK_DATABASE);
  private readonly remote = inject(PARK_REMOTE);
  private readonly site = inject(SITE_ADMIN);

  /** The night's list as this phone has it; null: never downloaded. */
  saved(id: string): Promise<GateNight | null> {
    return this.db.gateNights.get(id).then((n) => n ?? null);
  }

  /** The night's list from the server, kept on the phone. */
  async download(id: string): Promise<GateNight> {
    const night = await this.site.gateNight(id);
    await this.db.gateNights.put(night);
    return night;
  }

  /**
   * Today's and the coming nights. With signal, from the server, and each
   * one's tickets downloaded; with none, the nights this phone kept.
   * `online`: false when the server couldn't be reached.
   */
  async nights(
    now = new Date(),
  ): Promise<{ rows: readonly GateRow[]; online: boolean }> {
    await this.forgetOld(now);
    const kept = new Map(
      (await this.db.gateNights.toArray()).map((n) => [n.screeningId, n]),
    );
    const today = parkDay(now);
    const last = parkDay(
      new Date(now.getTime() + GATE_DAYS_AHEAD * 86_400_000),
    );
    const inWindow = (s: Pick<Screening, 'startsAt'>) => {
      const day = screeningDay(s);
      return day >= today && day <= last;
    };
    let shows: readonly Screening[];
    try {
      shows = (await this.remote.screenings()).screenings;
    } catch {
      const rows = [...kept.values()]
        .filter(inWindow)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map((n) => ({
          id: n.screeningId,
          title: n.title,
          startsAt: n.startsAt,
          saved: n,
          today: screeningDay(n) === today,
        }));
      return { rows, online: false };
    }
    const coming = shows
      .filter((s) => !s.cancelled && inWindow(s))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const rows: GateRow[] = [];
    for (const s of coming) {
      let saved = kept.get(s.id) ?? null;
      try {
        saved = await this.download(s.id);
      } catch {
        // Keep the old list; the night's page says how old it is.
      }
      rows.push({
        id: s.id,
        title: s.title,
        startsAt: s.startsAt,
        saved,
        today: screeningDay(s) === today,
      });
    }
    return { rows, online: true };
  }

  private async forgetOld(now: Date): Promise<void> {
    const old = (await this.db.gateNights.toArray())
      .filter((n) => Date.parse(n.startsAt) + KEEP_AFTER_MS < now.getTime())
      .map((n) => n.screeningId);
    if (old.length) await this.db.gateNights.bulkDelete(old);
  }
}

/** This phone's name at the gate, kept so its scans can be told apart. */
export function gateDevice(
  storage: Storage | null = globalThis.localStorage ?? null,
): string {
  const key = 'gabes-gate-device';
  const known = storage?.getItem(key);
  if (known && known.length <= 64) return known;
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const name = `phone-${Array.from(bytes, (b) => letters[b % letters.length]).join('')}`;
  storage?.setItem(key, name);
  return name;
}
