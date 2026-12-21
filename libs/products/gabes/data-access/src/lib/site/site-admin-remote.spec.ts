import { DEFAULT_SITE_CONTENT } from '@ah/products/gabes/domain/site';
import { describe, expect, it } from 'vitest';
import { DemoSiteAdmin, mediaPath } from './site-admin-remote';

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
