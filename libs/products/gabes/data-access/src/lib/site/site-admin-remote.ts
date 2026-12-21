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
} from '@ah/products/gabes/domain/site';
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
  readonly booked: number;
}

export interface ScreeningPublicFields {
  readonly published: boolean;
  readonly posterUrl: string | null;
  readonly synopsis: Localized | null;
}

export interface SiteBooking {
  readonly id: string;
  readonly code: string;
  readonly screeningId: string;
  readonly seats: readonly string[];
  readonly people: number;
  readonly totalMillimes: number | null;
  readonly name: string;
  readonly phone: string;
  readonly status: BookingStatus;
  readonly staffNote: string;
  readonly createdAt: string;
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
  screenings(): Promise<readonly SiteScreening[]>;
  setScreeningPublic(id: string, fields: ScreeningPublicFields): Promise<void>;
  bookings(): Promise<readonly SiteBooking[]>;
  setBookingStatus(
    id: string,
    status: BookingStatus,
    staffNote: string,
  ): Promise<void>;
  requests(): Promise<readonly ReservationRequest[]>;
  setRequestStatus(
    id: string,
    status: RequestStatus,
    staffNote: string,
  ): Promise<void>;
}

export const SITE_MEDIA_BUCKET = 'site-media';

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

interface ContentRow {
  id: 'draft' | 'published';
  body: unknown;
  version: number;
  updated_at: string;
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

  async screenings(): Promise<readonly SiteScreening[]> {
    const db = await this.client();
    const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const shows = (await callPostgrest(
      db
        .from('screening')
        .select(
          'id, title, starts_at, cancelled, licence_ref, capacity, published, poster_url, synopsis',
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
    }[];
    const booked = new Map<string, number>();
    for (const b of await this.bookings()) {
      if (b.status !== 'cancelled') {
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
        })
        .eq('id', id)
        .select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async bookings(): Promise<readonly SiteBooking[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('cinema_booking')
        .select(
          'id, code, screening_id, seats, people, total_millimes, name, phone, status, staff_note, created_at',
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
      phone: string;
      status: BookingStatus;
      staff_note: string | null;
      created_at: string;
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
      status: r.status,
      staffNote: r.staff_note ?? '',
      createdAt: r.created_at,
    }));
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
          'id, ref, kind, activities, day, slot, people, name, phone, note, lang, status, staff_note, created_at',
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
      phone: string;
      note: string;
      lang: Lang;
      status: RequestStatus;
      staff_note: string;
      created_at: string;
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

  constructor(now = new Date()) {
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
        status: 'booked',
        staffNote: '',
        createdAt: at(-1, 9),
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
        status: 'booked',
        staffNote: '',
        createdAt: at(0, 8),
      },
    ];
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

  async screenings(): Promise<readonly SiteScreening[]> {
    return this.shows;
  }

  async setScreeningPublic(
    id: string,
    f: ScreeningPublicFields,
  ): Promise<void> {
    this.shows = this.shows.map((s) => (s.id === id ? { ...s, ...f } : s));
  }

  async bookings(): Promise<readonly SiteBooking[]> {
    return this.seatBookings;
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
}
