import {
  buildOf,
  deviceOf,
  type ErrorReport,
  fingerprint,
  groupErrors,
  routeShape,
  scrub,
  shortStack,
} from './errors';

describe('scrub', () => {
  it('takes out emails, phone numbers, tokens, ids, query strings and keys', () => {
    expect(scrub('Failed for ines@example.com')).toBe('Failed for [email]');
    expect(scrub('Call +216 75 000 000 now')).toBe('Call [number] now');
    expect(
      scrub('Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcDEF123_-x'),
    ).toBe('Bearer [token]');
    expect(scrub('Row a0000000-0000-4000-8000-0000000000a1 not found')).toBe(
      'Row :id not found',
    );
    expect(
      scrub(
        'GET https://x.supabase.co/rest/v1/staff?apikey=sb_secret_123 failed',
      ),
    ).toBe('GET https://x.supabase.co/rest/v1/staff failed');
    expect(scrub(`key ${'a1'.repeat(20)} leaked`)).toBe('key [code] leaked');
  });

  it('keeps an ordinary message, and bounds a long one', () => {
    expect(scrub('Cannot read properties of undefined')).toBe(
      'Cannot read properties of undefined',
    );
    expect(scrub('x '.repeat(400)).length).toBeLessThanOrEqual(501);
  });
});

describe('routeShape', () => {
  it('replaces ids so one screen reads as one', () => {
    expect(
      routeShape('/incidents/d560b8c1-36fe-48fc-b8f8-f68d6618b749?x=1'),
    ).toBe('/incidents/:id');
    expect(routeShape('/checklist/demo-zipline/opening')).toBe(
      '/checklist/:id/opening',
    );
    expect(routeShape('/')).toBe('/');
  });
});

describe('fingerprint', () => {
  it('groups the same error whatever the numbers in it', () => {
    const stack = 'TypeError: x\n    at Board.load (main.js:1:2345)';
    expect(fingerprint('TypeError', 'Item 12 missing', stack)).toBe(
      fingerprint('TypeError', 'Item 99 missing', stack.replace('2345', '999')),
    );
    expect(fingerprint('TypeError', 'Item missing', stack)).not.toBe(
      fingerprint('RangeError', 'Item missing', stack),
    );
    expect(fingerprint('E', 'm', null)).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('shortStack', () => {
  it('keeps the first lines, cleaned', () => {
    const stack = [
      'Error: boom',
      ...Array.from(
        { length: 20 },
        (_, i) => `    at f${i} (https://app.example/main.js?v=abc:1:${i})`,
      ),
    ].join('\n');
    const short = shortStack(stack) ?? '';
    expect(short.split('\n')).toHaveLength(8);
    expect(short).not.toContain('?v=abc');
    expect(shortStack(undefined)).toBeNull();
  });
});

describe('deviceOf', () => {
  it('names the browser and system, nothing more', () => {
    expect(
      deviceOf(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome 131 · Android');
    expect(
      deviceOf(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari 18 · iOS');
    expect(deviceOf('curl/8')).toBe('Unknown browser · Unknown system');
  });
});

describe('groupErrors', () => {
  const report = (
    id: string,
    fp: string,
    at: string,
    device = 'A',
    build: string | null = null,
  ): ErrorReport => ({
    id,
    at,
    fingerprint: fp,
    name: 'TypeError',
    message: `m-${fp}`,
    stack: null,
    route: '/',
    device,
    build,
  });

  it('counts the same error once per group, the latest group first', () => {
    const groups = groupErrors([
      report('1', 'a', '2026-12-01T08:00:00Z', 'Chrome'),
      report('2', 'b', '2026-12-01T09:00:00Z'),
      report('3', 'a', '2026-12-01T10:00:00Z', 'Safari'),
    ]);
    expect(groups.map((g) => [g.fingerprint, g.count])).toEqual([
      ['a', 2],
      ['b', 1],
    ]);
    expect(groups[0]?.devices).toEqual(['Chrome', 'Safari']);
    expect(groups[0]?.lastAt).toBe('2026-12-01T10:00:00Z');
  });

  it('lists the builds an error was seen in, by day, old reports left out', () => {
    const [group] = groupErrors([
      report('1', 'a', '2026-12-02T08:00:00Z', 'A', 'b2c3d4e 2026-12-02'),
      report('2', 'a', '2026-12-01T08:00:00Z', 'A', 'f00ba12 2026-11-30'),
      report('3', 'a', '2026-12-01T09:00:00Z', 'A', null),
      report('4', 'a', '2026-12-02T09:00:00Z', 'A', 'b2c3d4e 2026-12-02'),
    ]);
    expect(group?.builds).toEqual(['f00ba12 2026-11-30', 'b2c3d4e 2026-12-02']);
  });
});

describe('buildOf', () => {
  it('reads the stamp written after the build, and dev without one', () => {
    expect(buildOf('efdb672 2026-12-01')).toBe('efdb672 2026-12-01');
    expect(buildOf('efdb672+ 2026-12-01')).toBe('efdb672+ 2026-12-01');
    expect(buildOf('__GABES_BUILD_STAMP__')).toBe('dev');
    expect(buildOf('<script>')).toBe('dev');
    expect(buildOf('x'.repeat(41))).toBe('dev');
  });
});
