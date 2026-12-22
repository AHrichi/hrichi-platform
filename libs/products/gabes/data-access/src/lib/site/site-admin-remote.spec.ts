import { DEFAULT_SITE_CONTENT } from '@ah/products/gabes/domain/site';
import { describe, expect, it } from 'vitest';
import { DemoSiteAdmin, holdsSeats, mediaPath } from './site-admin-remote';

describe('mediaPath', () => {
  it('makes a safe, dated name, whatever the phone called the photo', () => {
    const path = mediaPath(
      'IMG_2041 Tyrolienne Été.HEIC',
      new Date('2026-12-20T10:00:00Z'),
      () => 0.5,
    );
    expect(path).toMatch(
      /^2026-12-20\/img-2041-tyrolienne-ete-[0-9a-z]{6}\.jpg$/,
    );
  });

  it('names a photo with no usable letters', () => {
    expect(
      mediaPath('صورة.jpg', new Date('2026-01-02T00:00:00Z'), () => 0),
    ).toBe('2026-01-02/photo-000000.jpg');
  });
});

describe('DemoSiteAdmin', () => {
  it('keeps a draft apart from what is published, and counts versions', async () => {
    const site = new DemoSiteAdmin();
    expect((await site.edition()).version).toBe(0);
    const draft = { ...DEFAULT_SITE_CONTENT, brandName: 'Démo' };
    await site.saveDraft(draft);
    let e = await site.edition();
    expect(e.hasDraft).toBe(true);
    expect(e.draft.brandName).toBe('Démo');
    expect(e.version).toBe(0);
    expect(await site.publish(draft)).toBe(1);
    expect(await site.publish(draft)).toBe(2);
    e = await site.edition();
    expect(e.version).toBe(2);
    expect(e.publishedAt).not.toBeNull();
  });

  it('marks requests and tickets', async () => {
    const site = new DemoSiteAdmin();
    const [r] = await site.requests();
    await site.setRequestStatus(r?.id ?? '', 'declined', 'full that day');
    const after = (await site.requests()).find((x) => x.id === r?.id);
    expect(after?.status).toBe('declined');
    expect(after?.staffNote).toBe('full that day');
    const [b] = await site.bookings();
    await site.setBookingStatus(b?.id ?? '', 'used', '');
    expect((await site.bookings())[0]?.status).toBe('used');
  });
});

describe('DemoSiteAdmin with the park’s own nights', () => {
  const night = (id: string, days: number, licenceRef: string | null) => ({
    id,
    title: `Film ${id}`,
    startsAt: new Date(Date.now() + days * 86_400_000).toISOString(),
    capacity: 60,
    licenceRef,
    licenceNote: null,
    cancelled: false,
  });

  it('lists every night the park planned, off the site until switched on', async () => {
    const park = [
      night('a', 3, 'L-1'),
      night('b', 1, null),
      night('c', 5, 'L-2'),
    ];
    const site = new DemoSiteAdmin(new Date(), async () => park);
    const list = await site.screenings();
    expect(list.map((n) => n.id)).toEqual(['b', 'a', 'c']);
    expect(list.every((n) => !n.published)).toBe(true);
    expect(list.find((n) => n.id === 'b')?.licensed).toBe(false);

    // Several films on at once: all of them stay on (the reported bug).
    for (const id of ['a', 'b', 'c']) {
      await site.setScreeningPublic(id, {
        published: true,
        posterUrl: null,
        synopsis: null,
        trailerYoutube: null,
        trailerVideoUrl: null,
        payWithinHours: null,
      });
    }
    expect((await site.screenings()).filter((n) => n.published)).toHaveLength(
      3,
    );
  });

  it('finds a night planned after it was made, and leaves old ones out', async () => {
    const park = [night('old', -5, 'L')];
    const site = new DemoSiteAdmin(new Date(), async () => park);
    expect(await site.screenings()).toEqual([]);
    park.push(night('new', 2, 'L'));
    expect((await site.screenings()).map((n) => n.id)).toEqual(['new']);
  });

  it('refuses a night the park does not have', async () => {
    const site = new DemoSiteAdmin(new Date(), async () => []);
    await expect(
      site.setScreeningPublic('nope', {
        published: true,
        posterUrl: null,
        synopsis: null,
        trailerYoutube: null,
        trailerVideoUrl: null,
        payWithinHours: null,
      }),
    ).rejects.toThrow();
  });

  it('marks a booking paid, and expires one past its time to pay', async () => {
    const site = new DemoSiteAdmin(new Date());
    const [unpaid] = (await site.bookings()).filter((b) => !b.paidAt);
    expect(unpaid).toBeDefined();
    const at = await site.setBookingPaid(unpaid!.id, true);
    expect(at).not.toBeNull();
    expect(
      (await site.bookings()).find((b) => b.id === unpaid!.id)?.paidAt,
    ).toBe(at);
    expect(await site.setBookingPaid(unpaid!.id, false)).toBeNull();
    const lapsed = {
      ...unpaid!,
      payBy: new Date(Date.now() - 60_000).toISOString(),
      paidAt: null,
    };
    expect(holdsSeats(lapsed)).toBe(false);
    expect(holdsSeats({ ...lapsed, paidAt: lapsed.payBy })).toBe(true);
    expect(holdsSeats({ ...lapsed, payBy: null })).toBe(true);
    expect(holdsSeats({ ...lapsed, payBy: null, status: 'expired' })).toBe(
      false,
    );
  });
});
