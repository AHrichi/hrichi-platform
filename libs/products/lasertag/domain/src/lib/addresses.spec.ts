import { addressIn, BARQ_ORIGINS, LOCAL_ORIGINS } from './addresses';

describe('addressIn', () => {
  it('names a page of the other app, live or on this computer', () => {
    expect(addressIn('team', '/arena/plan', 'product-lasertag.example')).toBe(
      `${BARQ_ORIGINS.team}/arena/plan`,
    );
    expect(addressIn('players', '/claim#code=ABC', 'localhost')).toBe(
      `${LOCAL_ORIGINS.players}/claim#code=ABC`,
    );
    expect(addressIn('team', '', 'localhost')).toBe(`${LOCAL_ORIGINS.team}/`);
  });

  it('never leaves the two apps, whatever the path holds', () => {
    for (const path of [
      '//evil.example',
      '/\\evil.example',
      '\\\\evil.example/x',
      'https://evil.example',
      '@evil.example',
      '.evil.example',
    ]) {
      expect(new URL(addressIn('team', path, 'live')).origin).toBe(
        BARQ_ORIGINS.team,
      );
    }
  });
});
