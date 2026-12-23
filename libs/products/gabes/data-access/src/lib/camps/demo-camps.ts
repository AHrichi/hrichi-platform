import {
  addDays,
  type Camp,
  type CampBooking,
  type CampFields,
  type CampGuest,
  type CampPlan,
  EMPTY_CAMP_PLAN,
  readCampPlan,
  readyPlan,
  type RollCall,
} from '@ah/products/gabes/domain';
import {
  addPitches,
  type CampSettings,
  campTotal,
  DEFAULT_CAMP_SETTINGS,
  TICKET_ALPHABET,
} from '@ah/products/gabes/domain/site';
import { RemoteError } from '../remote-error';
import type {
  CampBookingChange,
  CampRemote,
  RollCallDraft,
} from './camp-remote';

/**
 * The demo park's camping, in this tab only. DEMO PLACEHOLDERS: made-up
 * camps, prices and people, so every page has something to show.
 */
export const DEMO_CAMP_SETTINGS: CampSettings = {
  ...DEFAULT_CAMP_SETTINGS,
  published: true,
  capacity: 32,
  childUnder: 12,
  adultMillimes: 45_000,
  childMillimes: 30_000,
  windLimitKmh: 40,
  pitches: addPitches(
    addPitches(addPitches([], 'tent', 4, 4, 'T'), 'tent', 2, 6, 'F'),
    'own',
    3,
    4,
    'P',
  ),
  extras: [
    {
      id: 'sleeping-bag',
      name: { fr: 'Sac de couchage', ar: 'كيس نوم', en: 'Sleeping bag' },
      priceMillimes: 8_000,
    },
    {
      id: 'mattress',
      name: { fr: 'Matelas', ar: 'مرتبة', en: 'Mattress' },
      priceMillimes: 5_000,
    },
  ],
  facilities: ['toilets', 'water', 'fire', 'lights', 'parking', 'first-aid'],
};

const person = (
  id: string,
  campId: string,
  name: string,
  adults: number,
  children: number,
  over: Partial<CampBooking> = {},
): CampBooking => ({
  id,
  ref: `DEMC${id.replace(/\D/g, '').padStart(2, '2')}XY`.slice(0, 8),
  campId,
  name,
  phone: '+21620000000',
  adults,
  children,
  ownTent: false,
  extras: {},
  note: '',
  lang: 'fr',
  source: 'online',
  status: 'confirmed',
  totalMillimes: null,
  paidAt: null,
  pitches: [],
  staffNote: '',
  createdAt: '2026-12-20T10:00:00Z',
  ...over,
});

export class DemoCamps implements CampRemote {
  private site: CampSettings = DEMO_CAMP_SETTINGS;
  private list: Camp[];
  private people: CampBooking[];
  private calls: RollCall[] = [];
  private made = 0;

  constructor(now = new Date()) {
    const today = now.toISOString().slice(0, 10);
    const camp = (id: string, over: Partial<Camp>): Camp => ({
      id,
      title: '',
      kind: 'open',
      startsOn: today,
      nights: 1,
      arrive: '17:00',
      leave: '11:00',
      capacity: 24,
      adultMillimes: 45_000,
      childMillimes: 30_000,
      story: null,
      posterUrl: null,
      published: true,
      cancelled: false,
      plan: EMPTY_CAMP_PLAN,
      planVersion: 0,
      ...over,
    });
    const first = camp('demo-camp-1', {
      title: 'Démo · Nuit sous les palmiers',
      startsOn: addDays(today, 4),
      nights: 2,
      adultMillimes: 90_000,
      childMillimes: 60_000,
    });
    let row = 0;
    this.list = [
      camp('demo-camp-0', {
        title: 'Démo · Premier bivouac',
        startsOn: addDays(today, -20),
      }),
      {
        ...first,
        plan: readyPlan(first, this.site, 'fr', () => `demo-row-${++row}`),
      },
      camp('demo-camp-2', {
        title: 'Démo · Classe découverte',
        kind: 'group',
        published: false,
        startsOn: addDays(today, 24),
        capacity: 30,
      }),
    ];
    const priced = (b: CampBooking) => this.priced(b);
    this.people = [
      person('b1', 'demo-camp-1', 'Démo · Famille Ben Salah', 2, 2, {
        pitches: ['p1'],
        paidAt: '2026-12-21T09:00:00Z',
        extras: { 'sleeping-bag': 2 },
      }),
      person('b2', 'demo-camp-1', 'Démo · Yassine et ses amis', 5, 0, {
        note: 'Nous arriverons vers 18 h.',
      }),
      person('b3', 'demo-camp-1', 'Démo · Rim', 2, 0, {
        ownTent: true,
        pitches: ['p7'],
      }),
      person('b4', 'demo-camp-1', 'Démo · Famille Trabelsi', 2, 1, {
        status: 'new',
        lang: 'ar',
        extras: { mattress: 3 },
      }),
      person('b5', 'demo-camp-2', 'Démo · Collège', 3, 24, {
        source: 'team',
        phone: null,
      }),
    ].map(priced);
  }

  async settings(): Promise<CampSettings> {
    return this.site;
  }

  async saveSettings(settings: CampSettings): Promise<void> {
    this.site = settings;
  }

  async camps(): Promise<readonly Camp[]> {
    return [...this.list].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  }

  async addCamp(fields: CampFields): Promise<string> {
    const id = `demo-camp-new-${++this.made}`;
    this.list = [
      ...this.list,
      { ...fields, id, plan: EMPTY_CAMP_PLAN, planVersion: 0 },
    ];
    return id;
  }

  async saveCamp(id: string, fields: CampFields): Promise<void> {
    this.list = this.list.map((c) => (c.id === id ? { ...c, ...fields } : c));
  }

  async savePlan(id: string, plan: CampPlan, version: number): Promise<number> {
    const camp = this.list.find((c) => c.id === id);
    if (!camp || camp.planVersion !== version) {
      throw new RemoteError('rejected', 'plan-changed');
    }
    const planVersion = version + 1;
    this.list = this.list.map((c) =>
      c.id === id ? { ...c, plan: readCampPlan(plan), planVersion } : c,
    );
    return planVersion;
  }

  async bookings(): Promise<readonly CampBooking[]> {
    return this.people;
  }

  async addBooking(campId: string, guest: CampGuest): Promise<void> {
    const ref = Array.from(
      { length: 8 },
      () => TICKET_ALPHABET[Math.floor(Math.random() * TICKET_ALPHABET.length)],
    ).join('');
    const made = person(
      `n${++this.made}`,
      campId,
      guest.name,
      guest.adults,
      guest.children,
      {
        ...guest,
        ref,
        source: 'team',
        createdAt: new Date().toISOString(),
      },
    );
    this.people = [this.priced(made), ...this.people];
  }

  async changeBooking(id: string, change: CampBookingChange): Promise<void> {
    this.people = this.people.map((b) => {
      if (b.id !== id) return b;
      const next: CampBooking = {
        ...b,
        ...change,
        ...(change.status === 'cancelled' ? { pitches: [] } : {}),
      };
      const party =
        change.adults !== undefined ||
        change.children !== undefined ||
        change.extras !== undefined;
      return party && change.totalMillimes === undefined
        ? this.priced(next)
        : next;
    });
  }

  async rollCalls(campId: string): Promise<readonly RollCall[]> {
    return this.calls.filter((c) => c.campId === campId);
  }

  async addRollCall(call: RollCallDraft): Promise<void> {
    this.calls = [
      { ...call, at: new Date().toISOString(), byName: 'Démo · Équipe' },
      ...this.calls,
    ];
  }

  async fromRequest(
    _requestId: string,
    title: string,
    nights: number,
  ): Promise<string> {
    const today = new Date().toISOString().slice(0, 10);
    return this.addCamp({
      title,
      kind: 'group',
      startsOn: addDays(today, 14),
      nights,
      arrive: this.site.arrive,
      leave: this.site.leave,
      capacity: 20,
      adultMillimes: null,
      childMillimes: null,
      story: null,
      posterUrl: null,
      published: false,
      cancelled: false,
    });
  }

  /** As the database prices a booking. */
  private priced(b: CampBooking): CampBooking {
    const camp = this.list.find((c) => c.id === b.campId);
    return camp
      ? { ...b, totalMillimes: campTotal(camp, this.site.extras, b) }
      : b;
  }
}
