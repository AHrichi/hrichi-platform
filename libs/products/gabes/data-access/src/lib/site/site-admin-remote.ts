import {
  type BookingStatus,
  DEFAULT_SITE_CONTENT,
  type Localized,
  readSiteContent,
  type RequestStatus,
  type ReservationRequest,
  type SiteContent,
  type VisitKind,
  type DaySlot,
  type Lang,
  type OpenDaySignup,
  type OpenDaySignupStatus,
  payLapsed,
  readPlan,
  type SeatingPlan,
  TICKET_ALPHABET,
} from '@ah/products/gabes/domain/site';
import type {
  GateNight,
  GateTicket,
  ScanConflict,
  ScanOutcome,
  Screening,
  TicketScan,
} from '@ah/products/gabes/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RemoteError } from '../remote-error';
import { callPostgrest } from '../supabase/postgrest';

/**
 * The public website from the team's side (ADR-0041): the content being
 * edited and the one visitors see, the photos, the movie nights' public
 * fields, the visitors' requests and seat bookings. The database decides
 * every change (`site.manage`, `bookings.manage`, `screenings.manage`).
 */
export interface SiteEdition {
  /** The draft, or the published content when there is no draft yet. */
  readonly draft: SiteContent;
  readonly hasDraft: boolean;
  readonly draftSavedAt: string | null;
  /** 0: nothing published; the site shows its built-in content. */
  readonly version: number;
  readonly publishedAt: string | null;
}

export interface SiteScreening {
  readonly id: string;
  readonly title: string;
  readonly startsAt: string;
  readonly cancelled: boolean;
  readonly licensed: boolean;
  readonly capacity: number;
  readonly published: boolean;
  readonly posterUrl: string | null;
  readonly synopsis: Localized | null;
  /** A YouTube video id, or null. */
  readonly trailerYoutube: string | null;
  /** An MP4 in the site-video bucket, or null. Never both. */
  readonly trailerVideoUrl: string | null;
  /** Its own plan; null: the published site's. */
  readonly seating: SeatingPlan | null;
  /** Hours a website booking has to pay; null: no limit. */
  readonly payWithinHours: number | null;
  readonly booked: number;
}

export interface ScreeningPublicFields {
  readonly published: boolean;
  readonly posterUrl: string | null;
  readonly synopsis: Localized | null;
  readonly trailerYoutube: string | null;
  readonly trailerVideoUrl: string | null;
  readonly payWithinHours: number | null;
}

/** Tickets printed for chairs, and the chairs that were already taken. */
export interface PrintedTickets {
  readonly printed: readonly {
    readonly seat: string;
    readonly code: string;
    readonly totalMillimes: number | null;
  }[];
  readonly skipped: readonly string[];
}

export interface SiteBooking {
  readonly id: string;
  readonly code: string;
  readonly screeningId: string;
  readonly seats: readonly string[];
  readonly people: number;
  readonly totalMillimes: number | null;
  readonly name: string;
  /** Null for a ticket printed at the park. */
  readonly phone: string | null;
  readonly source: 'online' | 'printed';
  readonly status: BookingStatus;
  readonly staffNote: string;
  readonly createdAt: string;
  /** When it must be paid by; null: no limit. */
  readonly payBy: string | null;
  /** When the team marked it paid; null: not paid yet. */
  readonly paidAt: string | null;
  /** The visitor's language, for a message to them. */
  readonly lang: Lang;
}

/** Still holds its chairs: not cancelled, expired, or past its time to pay. */
export function holdsSeats(b: SiteBooking, now = Date.now()): boolean {
  return (
    b.status !== 'cancelled' &&
    b.status !== 'expired' &&
    !payLapsed({ status: b.status, payBy: b.payBy, paid: !!b.paidAt }, now)
  );
}

/**
 * Where a ticket stands, one word for the team's filters: waiting to be
 * paid, paid, booked (paid at the park, or printed), used at the gate,
 * cancelled, or expired (past its time to pay, or marked so).
 */
export type TicketState =
  'to-pay' | 'paid' | 'booked' | 'used' | 'cancelled' | 'expired';

export const TICKET_STATES: readonly TicketState[] = [
  'to-pay',
  'paid',
  'booked',
  'used',
  'cancelled',
  'expired',
];

export function ticketState(b: SiteBooking, now = Date.now()): TicketState {
  if (b.status === 'cancelled') return 'cancelled';
  if (b.status === 'used') return 'used';
  if (b.status === 'expired' || !holdsSeats(b, now)) return 'expired';
  if (b.paidAt) return 'paid';
  return b.payBy ? 'to-pay' : 'booked';
}

export interface SiteAdminRemote {
  /** The demo park: photos stay in this tab, as `blob:` addresses. */
  readonly demo: boolean;
  edition(): Promise<SiteEdition>;
  saveDraft(content: SiteContent): Promise<void>;
  /** Saves and publishes; the new version. */
  publish(content: SiteContent): Promise<number>;
  /** A prepared JPEG in the public `site-media` bucket; its address. */
  uploadImage(bytes: ArrayBuffer, name: string): Promise<string>;
  /** An MP4 trailer in the public `site-video` bucket; its address. */
  uploadVideo(file: Blob, name: string): Promise<string>;
  /** Bytes used in file storage, every bucket (the free plan has 1 GB). */
  storageUsed(): Promise<number>;
  /** The plan a night is booked on: its own, or the published site's. */
  nightPlan(night: SiteScreening): Promise<SeatingPlan>;
  /** One ticket per free chair given, holding it (`bookings.manage`). */
  printChairTickets(
    screeningId: string,
    seats: readonly string[],
  ): Promise<PrintedTickets>;
  screenings(): Promise<readonly SiteScreening[]>;
  setScreeningPublic(id: string, fields: ScreeningPublicFields): Promise<void>;
  bookings(): Promise<readonly SiteBooking[]>;
  /** Marks a booking paid, or not; when it was paid (null: not). */
  setBookingPaid(id: string, paid: boolean): Promise<string | null>;
  setBookingStatus(
    id: string,
    status: BookingStatus,
    staffNote: string,
  ): Promise<void>;
  /** A night's tickets for the gate phone (`tickets.scan`, ADR-0045). */
  gateNight(screeningId: string): Promise<GateNight>;
  /** One ticket let in at the gate; what the server made of it. */
  recordTicketScan(scan: TicketScan): Promise<ScanOutcome>;
  /** Tickets let in twice, or after they were cancelled (`bookings.manage`). */
  scanConflicts(): Promise<readonly ScanConflict[]>;
  resolveScanConflict(id: string, note: string): Promise<void>;
  requests(): Promise<readonly ReservationRequest[]>;
  setRequestStatus(
    id: string,
    status: RequestStatus,
    staffNote: string,
  ): Promise<void>;
  /** The open day's sign-ups, newest first (`bookings.manage`, ADR-0043). */
  openDaySignups(): Promise<readonly OpenDaySignup[]>;
  setOpenDaySignupStatus(
    id: string,
    status: OpenDaySignupStatus,
  ): Promise<void>;
}

export const SITE_MEDIA_BUCKET = 'site-media';
export const SITE_VIDEO_BUCKET = 'site-video';

/** A file name that is safe in an address: `2026-12-20-a1b2c3.jpg`. */
export function mediaPath(
  name: string,
  now = new Date(),
  random = Math.random,
): string {
  const day = now.toISOString().slice(0, 10);
  const stem = name
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const tag = Math.floor(random() * 36 ** 6)
    .toString(36)
    .padStart(6, '0');
  return `${day}/${stem || 'photo'}-${tag}.jpg`;
}

/** The same, for a trailer: `2026-12-22/bande-annonce-a1b2c3.mp4`. */
export function videoPath(name: string, now = new Date()): string {
  return mediaPath(name, now).replace(/\.jpg$/, '.mp4');
}

interface ContentRow {
  id: 'draft' | 'published';
  body: unknown;
  version: number;
  updated_at: string;
}

/** The demo gate's scan, as `ticket_scan` keeps it. */
interface DemoScan {
  readonly scan: TicketScan;
  readonly outcome: ScanOutcome;
  resolved: boolean;
}

const DEMO_GATE_STAFF = 'Démo · Équipe de l’entrée';

/** `gate_night`'s answer, checked: a list that doesn't read is no list. */
export function readGateNight(raw: unknown): GateNight {
  const r = raw as Partial<GateNight> | null;
  if (
    !r ||
    typeof r.screeningId !== 'string' ||
    typeof r.title !== 'string' ||
    typeof r.startsAt !== 'string' ||
    typeof r.fetchedAt !== 'string' ||
    !Array.isArray(r.tickets)
  ) {
    throw new RemoteError('server', 'bad-gate-night');
  }
  return {
    screeningId: r.screeningId,
    title: r.title,
    startsAt: r.startsAt,
    fetchedAt: r.fetchedAt,
    tickets: r.tickets.map((t) => ({
      code: String(t.code),
      seats: Array.isArray(t.seats) ? t.seats.map(String) : [],
      people: Number(t.people) || 1,
      name: String(t.name ?? ''),
      status: t.status,
      payBy: t.payBy ?? null,
      paid: !!t.paid,
      totalMillimes: t.totalMillimes ?? null,
      usedAt: t.usedAt ?? null,
    })),
  };
}

export class SupabaseSiteAdmin implements SiteAdminRemote {
  readonly demo = false;
  constructor(private readonly client: () => Promise<SupabaseClient>) {}

  async edition(): Promise<SiteEdition> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('site_content').select('id, body, version, updated_at'),
    )) as ContentRow[];
    const draft = rows.find((r) => r.id === 'draft') ?? null;
    const published = rows.find((r) => r.id === 'published') ?? null;
    const base = published
      ? readSiteContent(published.body, DEFAULT_SITE_CONTENT)
      : DEFAULT_SITE_CONTENT;
    return {
      draft: draft ? readSiteContent(draft.body, base) : base,
      hasDraft: !!draft,
      draftSavedAt: draft?.updated_at ?? null,
      version: published?.version ?? 0,
      publishedAt: published?.updated_at ?? null,
    };
  }

  async saveDraft(content: SiteContent): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('save_site_draft', { body: content }));
  }

  async publish(content: SiteContent): Promise<number> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('publish_site', { body: content }),
    )) as number;
  }

  async uploadImage(bytes: ArrayBuffer, name: string): Promise<string> {
    const db = await this.client();
    const path = mediaPath(name);
    let reply: { error: { message: string } | null };
    try {
      reply = (await db.storage.from(SITE_MEDIA_BUCKET).upload(path, bytes, {
        contentType: 'image/jpeg',
        upsert: false,
      })) as typeof reply;
    } catch (error) {
      throw new RemoteError('offline', String(error));
    }
    if (reply.error) {
      throw new RemoteError(
        /fetch|network|load failed/i.test(reply.error.message)
          ? 'offline'
          : 'rejected',
        reply.error.message,
      );
    }
    return db.storage.from(SITE_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async uploadVideo(file: Blob, name: string): Promise<string> {
    const db = await this.client();
    const path = videoPath(name);
    let reply: { error: { message: string } | null };
    try {
      reply = (await db.storage.from(SITE_VIDEO_BUCKET).upload(path, file, {
        contentType: 'video/mp4',
        upsert: false,
      })) as typeof reply;
    } catch (error) {
      throw new RemoteError('offline', String(error));
    }
    if (reply.error) {
      throw new RemoteError(
        /fetch|network|load failed/i.test(reply.error.message)
          ? 'offline'
          : 'rejected',
        reply.error.message,
      );
    }
    return db.storage.from(SITE_VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async storageUsed(): Promise<number> {
    const db = await this.client();
    return Number(await callPostgrest(db.rpc('site_storage_used')));
  }

  async nightPlan(night: SiteScreening): Promise<SeatingPlan> {
    if (night.seating && night.seating.zones.length) return night.seating;
    const db = await this.client();
    const site = (await callPostgrest(db.rpc('public_site'))) as {
      content?: { cinema?: unknown } | null;
    };
    return readPlan(site.content?.cinema, DEFAULT_SITE_CONTENT.cinema);
  }

  async printChairTickets(
    screeningId: string,
    seats: readonly string[],
  ): Promise<PrintedTickets> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('print_chair_tickets', { screening: screeningId, seats }),
    )) as PrintedTickets;
  }

  async screenings(): Promise<readonly SiteScreening[]> {
    const db = await this.client();
    const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const shows = (await callPostgrest(
      db
        .from('screening')
        .select(
          'id, title, starts_at, cancelled, licence_ref, capacity, published, poster_url, synopsis, trailer_youtube, trailer_video_url, seating, pay_within_hours',
        )
        .gte('starts_at', since)
        .order('starts_at'),
    )) as {
      id: string;
      title: string;
      starts_at: string;
      cancelled: boolean;
      licence_ref: string | null;
      capacity: number;
      published: boolean;
      poster_url: string | null;
      synopsis: Localized | null;
      trailer_youtube: string | null;
      trailer_video_url: string | null;
      seating: unknown;
      pay_within_hours: number | null;
    }[];
    const booked = new Map<string, number>();
    for (const b of await this.bookings()) {
      if (holdsSeats(b)) {
        booked.set(b.screeningId, (booked.get(b.screeningId) ?? 0) + b.people);
      }
    }
    return shows.map((s) => ({
      id: s.id,
      title: s.title,
      startsAt: s.starts_at,
      cancelled: s.cancelled,
      licensed: !!s.licence_ref,
      capacity: s.capacity,
      published: s.published,
      posterUrl: s.poster_url,
      synopsis: s.synopsis,
      trailerYoutube: s.trailer_youtube,
      trailerVideoUrl: s.trailer_video_url,
      seating: s.seating ? readPlan(s.seating, { zones: [] }) : null,
      payWithinHours: s.pay_within_hours ?? null,
      booked: booked.get(s.id) ?? 0,
    }));
  }

  async setScreeningPublic(
    id: string,
    f: ScreeningPublicFields,
  ): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('screening')
        .update({
          published: f.published,
          poster_url: f.posterUrl,
          synopsis: f.synopsis,
          trailer_youtube: f.trailerYoutube,
          trailer_video_url: f.trailerVideoUrl,
          pay_within_hours: f.payWithinHours,
        })
        .eq('id', id)
        .select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async gateNight(screeningId: string): Promise<GateNight> {
    const db = await this.client();
    return readGateNight(
      await callPostgrest(db.rpc('gate_night', { screening: screeningId })),
    );
  }

  async recordTicketScan(scan: TicketScan): Promise<ScanOutcome> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('record_ticket_scan', {
        scan: scan.id,
        code: scan.code,
        screening: scan.screeningId,
        scanned_at: scan.at,
        device: scan.device,
        collected_millimes: scan.collectedMillimes,
      }),
    )) as ScanOutcome;
  }

  async scanConflicts(): Promise<readonly ScanConflict[]> {
    const db = await this.client();
    return (await callPostgrest(db.rpc('scan_conflicts'))) as ScanConflict[];
  }

  async resolveScanConflict(id: string, note: string): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.rpc('resolve_scan_conflict', { scan: id, note: note || null }),
    );
  }

  async bookings(): Promise<readonly SiteBooking[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('cinema_booking')
        .select(
          'id, code, screening_id, seats, people, total_millimes, name, phone, source, status, staff_note, created_at, pay_by, paid_at, lang',
        )
        .order('created_at', { ascending: false })
        .limit(500),
    )) as {
      id: string;
      code: string;
      screening_id: string;
      seats: string[];
      people: number;
      total_millimes: number | null;
      name: string;
      phone: string | null;
      source: 'online' | 'printed';
      status: BookingStatus;
      staff_note: string | null;
      created_at: string;
      pay_by: string | null;
      paid_at: string | null;
      lang: Lang | null;
    }[];
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      screeningId: r.screening_id,
      seats: r.seats,
      people: r.people,
      totalMillimes: r.total_millimes,
      name: r.name,
      phone: r.phone,
      source: r.source ?? 'online',
      status: r.status,
      staffNote: r.staff_note ?? '',
      createdAt: r.created_at,
      payBy: r.pay_by ?? null,
      paidAt: r.paid_at ?? null,
      lang: r.lang ?? 'fr',
    }));
  }

  async setBookingPaid(id: string, paid: boolean): Promise<string | null> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('set_booking_paid', { booking: id, paid }),
    )) as string | null;
  }

  async setBookingStatus(
    id: string,
    status: BookingStatus,
    staffNote: string,
  ): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('cinema_booking')
        .update({ status, staff_note: staffNote || null })
        .eq('id', id)
        .select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async requests(): Promise<readonly ReservationRequest[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('reservation_request')
        .select(
          'id, ref, kind, activities, day, slot, people, name, phone, note, lang, status, staff_note, created_at, nights, camp_id, agreed_time, source',
        )
        .order('created_at', { ascending: false })
        .limit(500),
    )) as {
      id: string;
      ref: string;
      kind: VisitKind;
      activities: string[];
      day: string;
      slot: DaySlot;
      people: number;
      name: string;
      phone: string | null;
      note: string;
      lang: Lang;
      status: RequestStatus;
      staff_note: string;
      created_at: string;
      nights: number | null;
      camp_id: string | null;
      agreed_time: string | null;
      source: 'online' | 'team';
    }[];
    return rows.map((r) => ({
      id: r.id,
      ref: r.ref,
      kind: r.kind,
      activities: r.activities,
      day: r.day,
      slot: r.slot,
      people: r.people,
      name: r.name,
      phone: r.phone,
      note: r.note,
      lang: r.lang,
      status: r.status,
      staffNote: r.staff_note,
      createdAt: r.created_at,
      ...(r.nights ? { nights: r.nights } : {}),
      campId: r.camp_id,
      agreedTime: r.agreed_time?.slice(0, 5) ?? null,
      source: r.source,
    }));
  }

  async setRequestStatus(
    id: string,
    status: RequestStatus,
    staffNote: string,
  ): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('reservation_request')
        .update({ status, staff_note: staffNote })
        .eq('id', id)
        .select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async openDaySignups(): Promise<readonly OpenDaySignup[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('open_day_signup')
        .select('id, ref, day, name, phone, people, lang, status, created_at')
        .order('created_at', { ascending: false })
        .limit(2000),
    )) as {
      id: string;
      ref: string;
      day: string;
      name: string;
      phone: string;
      people: number;
      lang: Lang;
      status: OpenDaySignupStatus;
      created_at: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      ref: r.ref,
      day: r.day,
      name: r.name,
      phone: r.phone,
      people: r.people,
      lang: r.lang,
      status: r.status,
      createdAt: r.created_at,
    }));
  }

  async setOpenDaySignupStatus(
    id: string,
    status: OpenDaySignupStatus,
  ): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('open_day_signup').update({ status }).eq('id', id).select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }
}

/**
 * The demo park's website, kept in this browser: edit, publish, see made-up
 * requests and bookings. DEMO PLACEHOLDERS: the people and nights below.
 */
export class DemoSiteAdmin implements SiteAdminRemote {
  readonly demo = true;
  private draft: SiteContent | null = null;
  private published: SiteContent | null = null;
  private version = 0;
  private draftAt: string | null = null;
  private publishedAt: string | null = null;
  private shows: SiteScreening[];
  private seatBookings: SiteBooking[];
  private visitorRequests: ReservationRequest[];
  private signups: OpenDaySignup[];
  private videoBytes = 0;
  /** The gate's scans, as `ticket_scan` keeps them (ADR-0045). */
  private scans: DemoScan[] = [];
  private usedAt = new Map<string, string>();
  /** What each of the park's nights shows on the site, by its id. */
  private publicOf = new Map<string, ScreeningPublicFields>();

  /**
   * `parkNights`: the demo park's own movie nights (its Soirées cinéma
   * page). Given, the website lists those, as the real database does: one
   * table, seen from both pages. Without it, two made-up nights.
   */
  constructor(
    now = new Date(),
    private readonly parkNights?: () => Promise<readonly Screening[]>,
  ) {
    const at = (days: number, hour = 20) => {
      const d = new Date(now.getTime() + days * 86_400_000);
      d.setUTCHours(hour, 0, 0, 0);
      return d.toISOString();
    };
    const day = (days: number) => at(days).slice(0, 10);
    this.shows = [
      {
        id: 'demo-night-1',
        title: 'Démo · Soirée sous les étoiles',
        startsAt: at(3),
        cancelled: false,
        licensed: true,
        capacity: 80,
        published: true,
        posterUrl: null,
        synopsis: null,
        trailerYoutube: null,
        trailerVideoUrl: null,
        seating: null,
        // Six hours to pay, so the demo shows paid and unpaid tickets.
        payWithinHours: 6,
        booked: 4,
      },
      {
        id: 'demo-night-2',
        title: 'Démo · Nuit du film d’aventure',
        startsAt: at(10),
        cancelled: false,
        licensed: false,
        capacity: 80,
        published: false,
        posterUrl: null,
        synopsis: null,
        trailerYoutube: null,
        trailerVideoUrl: null,
        seating: null,
        payWithinHours: null,
        booked: 0,
      },
    ];
    this.seatBookings = [
      {
        id: 'demo-b1',
        code: 'DEMQ4K7P',
        screeningId: 'demo-night-1',
        seats: ['chairs:B4', 'chairs:B5'],
        people: 2,
        totalMillimes: null,
        name: 'Démo · Famille Ben Salah',
        phone: '+21620000001',
        source: 'online',
        status: 'booked',
        staffNote: '',
        createdAt: at(-1, 9),
        payBy: new Date(now.getTime() + 3 * 3_600_000).toISOString(),
        paidAt: null,
        lang: 'fr',
      },
      {
        id: 'demo-b2',
        code: 'DEMX9H2R',
        screeningId: 'demo-night-1',
        seats: ['chairs:D6'],
        people: 1,
        totalMillimes: null,
        name: 'Démo · Sarra',
        phone: '+21620000002',
        source: 'online',
        status: 'booked',
        staffNote: '',
        createdAt: at(0, 8),
        payBy: new Date(now.getTime() + 5 * 3_600_000).toISOString(),
        paidAt: at(0, 9),
        lang: 'ar',
      },
    ];
    // DEMO PLACEHOLDERS: tickets for the demo park's film tonight
    // (`demo-screening-1`), so the gate has something to scan.
    this.seatBookings.push(
      {
        id: 'demo-g1',
        code: 'DEMG7TQ2',
        screeningId: 'demo-screening-1',
        seats: ['chairs:C1', 'chairs:C2'],
        people: 2,
        totalMillimes: 24000,
        name: 'Démo · Famille Gharbi',
        phone: '+21620000007',
        source: 'online',
        status: 'booked',
        staffNote: '',
        createdAt: at(-1, 10),
        payBy: null,
        paidAt: at(-1, 11),
        lang: 'fr',
      },
      {
        id: 'demo-g2',
        code: 'DEMG4WP8',
        screeningId: 'demo-screening-1',
        seats: ['chairs:C5'],
        people: 1,
        totalMillimes: 12000,
        name: 'Démo · Karim',
        phone: '+21620000008',
        source: 'online',
        status: 'booked',
        staffNote: '',
        createdAt: at(0, 8),
        payBy: null,
        paidAt: null,
        lang: 'ar',
      },
      {
        id: 'demo-g3',
        code: 'DEMG9KX3',
        screeningId: 'demo-screening-1',
        seats: ['chairs:D1'],
        people: 1,
        totalMillimes: 12000,
        name: 'Démo · Nour',
        phone: '+21620000009',
        source: 'online',
        status: 'cancelled',
        staffNote: '',
        createdAt: at(-2, 9),
        payBy: null,
        paidAt: null,
        lang: 'fr',
      },
    );
    this.visitorRequests = [
      {
        id: 'demo-r1',
        ref: 'DEMR3T5W',
        kind: 'team-building',
        activities: ['accrobranche', 'paintball'],
        day: day(12),
        slot: 'morning',
        people: 24,
        name: 'Démo · Société exemple',
        phone: '+21620000003',
        note: 'Démo : déjeuner sur place possible ?',
        lang: 'fr',
        status: 'new',
        staffNote: '',
        createdAt: at(0, 7),
        campId: null,
        agreedTime: null,
        source: 'online',
      },
      {
        id: 'demo-r2',
        ref: 'DEMR8Y2N',
        kind: 'birthday',
        activities: ['mini-golf'],
        day: day(5),
        slot: 'afternoon',
        people: 12,
        name: 'Démo · Amira',
        phone: '+21620000004',
        note: '',
        lang: 'ar',
        status: 'confirmed',
        staffNote: 'Démo : rappelée lundi',
        createdAt: at(-2, 10),
        campId: null,
        agreedTime: null,
        source: 'online',
      },
      {
        id: 'demo-r3',
        ref: 'DEMR6K9P',
        kind: 'school',
        activities: ['camping', 'accrobranche'],
        day: day(18),
        slot: 'any',
        people: 28,
        name: 'Démo · Lycée exemple',
        phone: '+21620000007',
        note: '',
        lang: 'fr',
        status: 'new',
        staffNote: '',
        createdAt: at(-1, 12),
        nights: 1,
        campId: null,
        agreedTime: null,
        source: 'online',
      },
    ];
    // DEMO PLACEHOLDERS: two made-up open-day sign-ups.
    this.signups = [
      {
        id: 'demo-o1',
        ref: 'DEMP4K7Q',
        day: day(20),
        name: 'Démo · Famille Trabelsi',
        phone: '+21620000005',
        people: 5,
        lang: 'fr',
        status: 'signed',
        createdAt: at(0, 9),
      },
      {
        id: 'demo-o2',
        ref: 'DEMP9W3X',
        day: day(20),
        name: 'Démo · Youssef',
        phone: '+21620000006',
        people: 2,
        lang: 'ar',
        status: 'signed',
        createdAt: at(-1, 18),
      },
    ];
  }

  async edition(): Promise<SiteEdition> {
    const base = this.published ?? DEFAULT_SITE_CONTENT;
    return {
      draft: this.draft ?? base,
      hasDraft: !!this.draft,
      draftSavedAt: this.draftAt,
      version: this.version,
      publishedAt: this.publishedAt,
    };
  }

  async saveDraft(content: SiteContent): Promise<void> {
    this.draft = content;
    this.draftAt = new Date().toISOString();
  }

  async publish(content: SiteContent): Promise<number> {
    await this.saveDraft(content);
    this.published = content;
    this.version += 1;
    this.publishedAt = new Date().toISOString();
    return this.version;
  }

  async uploadImage(bytes: ArrayBuffer): Promise<string> {
    // No server: the photo stays in this tab, as a local address.
    return URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  }

  async uploadVideo(file: Blob): Promise<string> {
    // No server: the video stays in this tab, as a local address.
    this.videoBytes += file.size;
    return URL.createObjectURL(file);
  }

  async storageUsed(): Promise<number> {
    // DEMO PLACEHOLDER: a park's photos so far, plus this tab's videos.
    return 180_000_000 + this.videoBytes;
  }

  async nightPlan(night: SiteScreening): Promise<SeatingPlan> {
    return night.seating ?? (this.published ?? DEFAULT_SITE_CONTENT).cinema;
  }

  async printChairTickets(
    screeningId: string,
    seats: readonly string[],
  ): Promise<PrintedTickets> {
    const taken = new Set(
      this.seatBookings
        .filter((b) => b.screeningId === screeningId && holdsSeats(b))
        .flatMap((b) => b.seats),
    );
    const skipped = seats.filter((s) => taken.has(s));
    const printed = seats
      .filter((s) => !taken.has(s))
      .map((seat) => ({ seat, code: demoCode(), totalMillimes: null }));
    const at = new Date().toISOString();
    this.seatBookings = [
      ...printed.map((p): SiteBooking => ({
        id: `demo-p-${p.code}`,
        code: p.code,
        screeningId,
        seats: [p.seat],
        people: 1,
        totalMillimes: null,
        name: 'Guichet',
        phone: null,
        source: 'printed',
        status: 'booked',
        staffNote: '',
        createdAt: at,
        payBy: null,
        paidAt: at,
        lang: 'fr',
      })),
      ...this.seatBookings,
    ];
    this.shows = this.shows.map((s) =>
      s.id === screeningId ? { ...s, booked: s.booked + printed.length } : s,
    );
    return { printed, skipped };
  }

  async screenings(): Promise<readonly SiteScreening[]> {
    if (!this.parkNights) return this.shows;
    const since = Date.now() - 2 * 86_400_000;
    const booked = new Map<string, number>();
    for (const b of this.seatBookings) {
      if (holdsSeats(b)) {
        booked.set(b.screeningId, (booked.get(b.screeningId) ?? 0) + b.people);
      }
    }
    return (await this.parkNights())
      .filter((s) => Date.parse(s.startsAt) >= since)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map((s) => ({
        id: s.id,
        title: s.title,
        startsAt: s.startsAt,
        cancelled: s.cancelled,
        licensed: !!s.licenceRef,
        capacity: s.capacity,
        published: false,
        posterUrl: null,
        synopsis: null,
        trailerYoutube: null,
        trailerVideoUrl: null,
        seating: null,
        payWithinHours: null,
        ...this.publicOf.get(s.id),
        booked: booked.get(s.id) ?? 0,
      }));
  }

  async setScreeningPublic(
    id: string,
    f: ScreeningPublicFields,
  ): Promise<void> {
    if (this.parkNights) {
      if (!(await this.parkNights()).some((s) => s.id === id)) {
        throw new RemoteError('rejected', 'not-found');
      }
      this.publicOf.set(id, f);
      return;
    }
    this.shows = this.shows.map((s) => (s.id === id ? { ...s, ...f } : s));
  }

  async bookings(): Promise<readonly SiteBooking[]> {
    return this.seatBookings;
  }

  async setBookingPaid(id: string, paid: boolean): Promise<string | null> {
    const b = this.seatBookings.find((x) => x.id === id);
    if (!b) throw new RemoteError('rejected', 'not-found');
    if (!holdsSeats(b)) throw new RemoteError('rejected', 'booking-expired');
    const paidAt = paid ? (b.paidAt ?? new Date().toISOString()) : null;
    this.seatBookings = this.seatBookings.map((x) =>
      x.id === id ? { ...x, paidAt } : x,
    );
    return paidAt;
  }

  async setBookingStatus(
    id: string,
    status: BookingStatus,
    staffNote: string,
  ): Promise<void> {
    this.seatBookings = this.seatBookings.map((b) =>
      b.id === id ? { ...b, status, staffNote } : b,
    );
  }

  async gateNight(screeningId: string): Promise<GateNight> {
    const show = (await this.screenings()).find((x) => x.id === screeningId);
    if (!show) throw new RemoteError('rejected', 'not-found');
    const now = Date.now();
    // As the database does before giving out the list.
    this.seatBookings = this.seatBookings.map((b) =>
      b.screeningId === screeningId &&
      b.status === 'booked' &&
      !holdsSeats(b, now)
        ? { ...b, status: 'expired' }
        : b,
    );
    return {
      screeningId,
      title: show.title,
      startsAt: show.startsAt,
      fetchedAt: new Date(now).toISOString(),
      tickets: this.seatBookings
        .filter((b) => b.screeningId === screeningId)
        .map((b): GateTicket => ({
          code: b.code,
          seats: b.seats,
          people: b.people,
          name: b.name,
          status: b.status,
          payBy: b.payBy,
          paid: b.paidAt !== null || b.source === 'printed',
          totalMillimes: b.totalMillimes,
          usedAt: this.usedAt.get(b.id) ?? null,
        }))
        .sort((a, b) => a.code.localeCompare(b.code)),
    };
  }

  async recordTicketScan(scan: TicketScan): Promise<ScanOutcome> {
    const seen = this.scans.find((x) => x.scan.id === scan.id);
    if (seen) return seen.outcome;
    const b = this.seatBookings.find(
      (x) => x.code === scan.code && x.screeningId === scan.screeningId,
    );
    if (!b) throw new RemoteError('rejected', 'not-found');
    const at = new Date(
      Math.min(Date.parse(scan.at), Date.now()),
    ).toISOString();
    const outcome: ScanOutcome =
      b.status === 'used'
        ? 'duplicate'
        : !holdsSeats(b)
          ? 'refused'
          : 'admitted';
    if (outcome === 'admitted') {
      this.usedAt.set(b.id, at);
      this.seatBookings = this.seatBookings.map((x) =>
        x.id === b.id ? { ...x, status: 'used', paidAt: x.paidAt ?? at } : x,
      );
    }
    this.scans.push({ scan: { ...scan, at }, outcome, resolved: false });
    return outcome;
  }

  async scanConflicts(): Promise<readonly ScanConflict[]> {
    const titles = new Map(
      (await this.screenings()).map((x) => [x.id, x.title]),
    );
    return this.scans
      .filter(
        (x): x is DemoScan & { outcome: 'duplicate' | 'refused' } =>
          x.outcome !== 'admitted' && !x.resolved,
      )
      .map((x) => {
        const b = this.seatBookings.find(
          (y) => y.code === x.scan.code && y.screeningId === x.scan.screeningId,
        );
        const first = this.scans.find(
          (y) => y.scan.code === x.scan.code && y.outcome === 'admitted',
        );
        return {
          id: x.scan.id,
          outcome: x.outcome,
          code: x.scan.code,
          screeningId: x.scan.screeningId,
          title: titles.get(x.scan.screeningId) ?? '',
          seats: b?.seats ?? [],
          people: b?.people ?? 0,
          name: b?.name ?? '',
          scannedAt: x.scan.at,
          scannedBy: DEMO_GATE_STAFF,
          device: x.scan.device,
          collectedMillimes: x.scan.collectedMillimes,
          firstAt: first?.scan.at ?? null,
          firstBy: first ? DEMO_GATE_STAFF : null,
          firstDevice: first?.scan.device ?? null,
        };
      })
      .reverse();
  }

  async resolveScanConflict(id: string, _note: string): Promise<void> {
    const x = this.scans.find(
      (y) => y.scan.id === id && y.outcome !== 'admitted' && !y.resolved,
    );
    if (!x) throw new RemoteError('rejected', 'not-found');
    x.resolved = true;
  }

  async requests(): Promise<readonly ReservationRequest[]> {
    return this.visitorRequests;
  }

  async setRequestStatus(
    id: string,
    status: RequestStatus,
    staffNote: string,
  ): Promise<void> {
    this.visitorRequests = this.visitorRequests.map((r) =>
      r.id === id ? { ...r, status, staffNote } : r,
    );
  }

  async openDaySignups(): Promise<readonly OpenDaySignup[]> {
    return this.signups;
  }

  async setOpenDaySignupStatus(
    id: string,
    status: OpenDaySignupStatus,
  ): Promise<void> {
    this.signups = this.signups.map((x) =>
      x.id === id ? { ...x, status } : x,
    );
  }
}

function demoCode(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (n) => TICKET_ALPHABET[n % TICKET_ALPHABET.length],
  ).join('');
}
