import {
  type CampBooked,
  type CampBookingInput,
  type CinemaTicket,
  type CourseAsked,
  type CourseRequestInput,
  type FormProof,
  FormProver,
  type OpenDaySignupInput,
  type ProofFailure,
  type PublicSite,
  readPublicSite,
  readRequestState,
  type RequestState,
  type ReservationInput,
  sendWithProof,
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
  /** The puzzle each form sends (ADR-0048), one at a time. */
  private readonly prover = new FormProver(() =>
    this.rpc<unknown>('form_challenge', {}),
  );

  constructor(
    private readonly url: string,
    private readonly key: string,
  ) {}

  prepareForm(): void {
    this.prover.warm();
  }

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
    const r = await this.guarded<Booked>('book_seats', {
      screening: b.screeningId,
      seats: b.seats,
      name: b.name,
      phone: b.phone,
      lang: b.lang,
    });
    return { ...r, payBy: r.payBy ?? null };
  }

  requestReservation(input: ReservationInput): Promise<string> {
    return this.guarded<string>('request_reservation', { payload: input });
  }

  async ticket(code: string): Promise<CinemaTicket | null> {
    const t = await this.rpc<CinemaTicket | null>('get_ticket', { code });
    return t ? { ...t, payBy: t.payBy ?? null, paid: t.paid ?? false } : null;
  }

  async requestStatus(ref: string): Promise<RequestState | null> {
    return readRequestState(await this.rpc<unknown>('request_status', { ref }));
  }

  signUpOpenDay(input: OpenDaySignupInput): Promise<SignedUp> {
    return this.guarded<SignedUp>('sign_up_open_day', {
      name: input.name,
      phone: input.phone,
      people: input.people,
      lang: input.lang,
    });
  }

  bookCamp(input: CampBookingInput): Promise<CampBooked> {
    return this.guarded<CampBooked>('book_camp', {
      camp: input.camp,
      adults: input.adults,
      children: input.children,
      own_tent: input.ownTent,
      extras: input.extras,
      name: input.name,
      phone: input.phone,
      note: input.note,
      lang: input.lang,
    });
  }

  requestCourse(input: CourseRequestInput): Promise<CourseAsked> {
    return this.guarded<CourseAsked>('request_course', { payload: input });
  }

  /**
   * A form, sent with its solved puzzle. A refused answer is tried once
   * more with a new one; refused again, the page offers the phone.
   */
  private async guarded<T>(fn: string, body: object): Promise<T> {
    try {
      return await sendWithProof(
        this.prover,
        (proof: FormProof | null) =>
          this.rpc<T>(fn, proof ? { ...body, proof } : body),
        proofFailure,
      );
    } catch (error) {
      if (proofFailure(error) === 'refused') {
        throw new SiteError('unavailable', 'check-failed');
      }
      throw error;
    }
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
    if (/check-failed/.test(message)) throw new ProofRefused();
    throw new SiteError(errorKindOf(message), message);
  }
}

/** The server refused the form's puzzle answer (ADR-0048). */
class ProofRefused extends Error {
  constructor() {
    super('check-failed');
  }
}

function proofFailure(error: unknown): ProofFailure {
  if (error instanceof ProofRefused) return 'refused';
  // PostgREST answers 404 for a function without a `proof` argument.
  if (error instanceof SiteError && error.message === 'HTTP 404') {
    return 'no-proof';
  }
  return 'other';
}
