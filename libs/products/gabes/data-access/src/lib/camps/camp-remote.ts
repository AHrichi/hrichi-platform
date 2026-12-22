import type {
  Camp,
  CampBooking,
  CampBookingStatus,
  CampFields,
  CampGuest,
  CampPlan,
  RollCall,
  RollCallKind,
} from '@ah/products/gabes/domain';
import { readCampPlan } from '@ah/products/gabes/domain';
import {
  type CampSettings,
  type Lang,
  type Localized,
  readCampSettings,
} from '@ah/products/gabes/domain/site';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RemoteError } from '../remote-error';
import { callPostgrest } from '../supabase/postgrest';

/** What the team changes on a booking; what is left out stays. */
export type CampBookingChange = Partial<
  CampGuest & {
    readonly status: CampBookingStatus;
    readonly totalMillimes: number | null;
    readonly paidAt: string | null;
    readonly pitches: readonly string[];
    readonly staffNote: string;
  }
>;

/** A count just made, before the server says who and when. */
export interface RollCallDraft {
  readonly id: string;
  readonly campId: string;
  readonly kind: RollCallKind;
  readonly counts: Readonly<Record<string, number>>;
  readonly present: number;
  readonly expected: number;
  readonly note: string;
}

/**
 * Camping, from the team's side (ADR-0050): the camping site's settings,
 * the camps, who comes and who was counted. All of it needs
 * `camps.manage`; the database checks.
 */
export interface CampRemote {
  settings(): Promise<CampSettings>;
  saveSettings(settings: CampSettings): Promise<void>;
  /** Every camp, the first night first. */
  camps(): Promise<readonly Camp[]>;
  addCamp(fields: CampFields): Promise<string>;
  saveCamp(id: string, fields: CampFields): Promise<void>;
  /** The new version; throws `plan-changed` when someone saved first. */
  savePlan(id: string, plan: CampPlan, version: number): Promise<number>;
  bookings(): Promise<readonly CampBooking[]>;
  /** Someone who called: confirmed at once. */
  addBooking(campId: string, guest: CampGuest): Promise<void>;
  changeBooking(id: string, change: CampBookingChange): Promise<void>;
  rollCalls(campId: string): Promise<readonly RollCall[]>;
  addRollCall(call: RollCallDraft): Promise<void>;
  /** A group's request for a night, made into its own camp. */
  fromRequest(
    requestId: string,
    title: string,
    nights: number,
  ): Promise<string>;
}

/** Someone else saved the plan since it was read. */
export function isPlanChanged(error: unknown): boolean {
  return error instanceof RemoteError && /plan-changed/.test(error.message);
}

const clock = (t: string) => t.slice(0, 5);

interface CampRow {
  id: string;
  title: string;
  kind: Camp['kind'];
  starts_on: string;
  nights: number;
  arrive: string;
  leave: string;
  capacity: number;
  adult_millimes: number | null;
  child_millimes: number | null;
  story: Localized | null;
  poster_url: string | null;
  published: boolean;
  cancelled: boolean;
  plan: unknown;
  plan_version: number;
}

const CAMP_COLUMNS =
  'id, title, kind, starts_on, nights, arrive, leave, capacity, adult_millimes, child_millimes, story, poster_url, published, cancelled, plan, plan_version';

const campFrom = (r: CampRow): Camp => ({
  id: r.id,
  title: r.title,
  kind: r.kind,
  startsOn: r.starts_on,
  nights: r.nights,
  arrive: clock(r.arrive),
  leave: clock(r.leave),
  capacity: r.capacity,
  adultMillimes: r.adult_millimes,
  childMillimes: r.child_millimes,
  story: r.story,
  posterUrl: r.poster_url,
  published: r.published,
  cancelled: r.cancelled,
  plan: readCampPlan(r.plan),
  planVersion: r.plan_version,
});

const campRow = (c: CampFields) => ({
  title: c.title.trim(),
  kind: c.kind,
  starts_on: c.startsOn,
  nights: c.nights,
  arrive: c.arrive,
  leave: c.leave,
  capacity: c.capacity,
  adult_millimes: c.adultMillimes,
  child_millimes: c.childMillimes,
  story: c.story,
  poster_url: c.posterUrl,
  published: c.kind === 'open' && c.published,
  cancelled: c.cancelled,
});

interface BookingRow {
  id: string;
  ref: string;
  camp_id: string;
  name: string;
  phone: string | null;
  adults: number;
  children: number;
  own_tent: boolean;
  extras: Record<string, number>;
  note: string;
  lang: Lang;
  source: CampBooking['source'];
  status: CampBookingStatus;
  total_millimes: number | null;
  paid_at: string | null;
  pitches: string[];
  staff_note: string;
  created_at: string;
}

const BOOKING_COLUMNS =
  'id, ref, camp_id, name, phone, adults, children, own_tent, extras, note, lang, source, status, total_millimes, paid_at, pitches, staff_note, created_at';

const bookingFrom = (r: BookingRow): CampBooking => ({
  id: r.id,
  ref: r.ref,
  campId: r.camp_id,
  name: r.name,
  phone: r.phone,
  adults: r.adults,
  children: r.children,
  ownTent: r.own_tent,
  extras: r.extras ?? {},
  note: r.note,
  lang: r.lang,
  source: r.source,
  status: r.status,
  totalMillimes: r.total_millimes,
  paidAt: r.paid_at,
  pitches: r.pitches ?? [],
  staffNote: r.staff_note,
  createdAt: r.created_at,
});

const CHANGE_COLUMN: Readonly<Record<keyof CampBookingChange, string>> = {
  name: 'name',
  phone: 'phone',
  adults: 'adults',
  children: 'children',
  ownTent: 'own_tent',
  extras: 'extras',
  note: 'note',
  lang: 'lang',
  status: 'status',
  totalMillimes: 'total_millimes',
  paidAt: 'paid_at',
  pitches: 'pitches',
  staffNote: 'staff_note',
};

export class SupabaseCamps implements CampRemote {
  constructor(private readonly client: () => Promise<SupabaseClient>) {}

  async settings(): Promise<CampSettings> {
    const db = await this.client();
    const rows = (await callPostgrest(db.from('camp_site').select('body'))) as {
      body: unknown;
    }[];
    return readCampSettings(rows[0]?.body);
  }

  async saveSettings(settings: CampSettings): Promise<void> {
    const db = await this.client();
    await this.changed(
      db
        .from('camp_site')
        .update({ body: settings })
        .eq('id', true)
        .select('id'),
    );
  }

  async camps(): Promise<readonly Camp[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('camp')
        .select(CAMP_COLUMNS)
        .order('starts_on', { ascending: false })
        .limit(200),
    )) as CampRow[];
    return rows.map(campFrom).reverse();
  }

  async addCamp(fields: CampFields): Promise<string> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('camp').insert(campRow(fields)).select('id'),
    )) as { id: string }[];
    return (rows[0] as { id: string }).id;
  }

  async saveCamp(id: string, fields: CampFields): Promise<void> {
    const db = await this.client();
    await this.changed(
      db.from('camp').update(campRow(fields)).eq('id', id).select('id'),
    );
  }

  async savePlan(id: string, plan: CampPlan, version: number): Promise<number> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('save_camp_plan', { camp: id, plan, version }),
    )) as number;
  }

  async bookings(): Promise<readonly CampBooking[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('camp_booking')
        .select(BOOKING_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(1000),
    )) as BookingRow[];
    return rows.map(bookingFrom);
  }

  async addBooking(campId: string, guest: CampGuest): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('add_camp_booking', { camp: campId, guest }));
  }

  async changeBooking(id: string, change: CampBookingChange): Promise<void> {
    const db = await this.client();
    const row = Object.fromEntries(
      Object.entries(change).map(([k, v]) => [
        CHANGE_COLUMN[k as keyof CampBookingChange],
        v,
      ]),
    );
    await this.changed(
      db.from('camp_booking').update(row).eq('id', id).select('id'),
    );
  }

  async rollCalls(campId: string): Promise<readonly RollCall[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('camp_roll_call')
        .select(
          'id, camp_id, kind, at, counts, present, expected, note, by_name',
        )
        .eq('camp_id', campId)
        .order('at', { ascending: false })
        .limit(100),
    )) as {
      id: string;
      camp_id: string;
      kind: RollCallKind;
      at: string;
      counts: Record<string, number>;
      present: number;
      expected: number;
      note: string;
      by_name: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      campId: r.camp_id,
      kind: r.kind,
      at: r.at,
      counts: r.counts,
      present: r.present,
      expected: r.expected,
      note: r.note,
      byName: r.by_name,
    }));
  }

  async addRollCall(call: RollCallDraft): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('camp_roll_call').insert({
        id: call.id,
        camp_id: call.campId,
        kind: call.kind,
        counts: call.counts,
        present: call.present,
        expected: call.expected,
        note: call.note,
      }),
    );
  }

  async fromRequest(
    requestId: string,
    title: string,
    nights: number,
  ): Promise<string> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('camp_from_request', { request: requestId, title, nights }),
    )) as string;
  }

  /** RLS answers a refused update with no row, not an error. */
  private async changed(
    query: Parameters<typeof callPostgrest>[0],
  ): Promise<void> {
    const rows = (await callPostgrest(query)) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }
}
