import {
  type CinemaTicket,
  type OpenDaySignupInput,
  type PublicSite,
  readPublicSite,
  readRequestState,
  type RequestState,
  type ReservationInput,
} from '@ah/products/gabes/domain/site';
import {
  type Booked,
  type BookSeats,
  errorKindOf,
  type SignedUp,
  SiteError,
  type SiteApi,
} from './site-api';

/**
 * The venue's Supabase project, through PostgREST's RPC endpoint with the
 * publishable key: plain fetch, no client library in the visitor's
 * download.
 */
export class LiveSiteApi implements SiteApi {
  constructor(
    private readonly url: string,
    private readonly key: string,
  ) {}

  async publicSite(): Promise<PublicSite | null> {
    try {
      return readPublicSite(await this.rpc<unknown>('public_site', {}));
    } catch {
      return null;
    }
  }

  takenSeats(screeningId: string): Promise<string[]> {
    return this.rpc<string[]>('taken_seats', { screening: screeningId });
  }

  async bookSeats(b: BookSeats): Promise<Booked> {
    const r = await this.rpc<Booked>('book_seats', {
      screening: b.screeningId,
      seats: b.seats,
      name: b.name,
      phone: b.phone,
      lang: b.lang,
    });
    return { ...r, payBy: r.payBy ?? null };
  }

  requestReservation(input: ReservationInput): Promise<string> {
    return this.rpc<string>('request_reservation', { payload: input });
  }

  async ticket(code: string): Promise<CinemaTicket | null> {
    const t = await this.rpc<CinemaTicket | null>('get_ticket', { code });
    return t ? { ...t, payBy: t.payBy ?? null, paid: t.paid ?? false } : null;
  }

  async requestStatus(ref: string): Promise<RequestState | null> {
    return readRequestState(await this.rpc<unknown>('request_status', { ref }));
  }

  signUpOpenDay(input: OpenDaySignupInput): Promise<SignedUp> {
    return this.rpc<SignedUp>('sign_up_open_day', {
      name: input.name,
      phone: input.phone,
      people: input.people,
      lang: input.lang,
    });
  }

  private async rpc<T>(fn: string, body: object): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.url}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: {
          apikey: this.key,
          authorization: `Bearer ${this.key}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch (error) {
      throw new SiteError('offline', String(error));
    }
    if (res.ok) return (await res.json()) as T;
    // 404: the function isn't there (not migrated yet); 5xx: the server.
    if (res.status === 404 || res.status >= 500) {
      throw new SiteError('unavailable', `HTTP ${res.status}`);
    }
    let message = `HTTP ${res.status}`;
    try {
      message = ((await res.json()) as { message?: string }).message ?? message;
    } catch {
      // Not JSON: keep the status.
    }
    throw new SiteError(errorKindOf(message), message);
  }
}
