import { unpackKept, withKept } from './carry';

/** Another address's storage: jsdom has one for the whole page. */
function storage(start: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(start));
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
  };
}

const ARENA = JSON.stringify({ name: 'Le cirque de Gabès · برق', walls: [1] });

describe('what the team kept on a device', () => {
  it('moves to the new address, and nothing else does', () => {
    const old = storage({
      'barq.team.arena.v1': ARENA,
      'barq.team.prices.v1': '{"esp32":30.5}',
      'barq.session.v1': '{"token":"secret"}',
      'barq.venue-now.v1': '{}',
    });
    const link = withKept('/venue#kits', old);
    expect(decodeURIComponent(link)).not.toContain('secret');

    const here = storage();
    // The section the link pointed at stays.
    expect(unpackKept(new URL(link, 'http://x').hash, here)).toBe('#kits');
    expect(here.getItem('barq.team.arena.v1')).toBe(ARENA);
    expect(here.getItem('barq.team.prices.v1')).toBe('{"esp32":30.5}');
    expect(here.getItem('barq.session.v1')).toBeNull();
    expect(here.getItem('barq.venue-now.v1')).toBeNull();
  });

  it('moves once: what is deleted later stays deleted', () => {
    const { hash } = new URL(
      withKept('/', storage({ 'barq.team.arena.v1': ARENA })),
      'http://x',
    );
    const here = storage();
    expect(unpackKept(hash, here)).toBe('');
    here.removeItem('barq.team.arena.v1');
    expect(unpackKept(hash, here)).toBe('');
    expect(here.getItem('barq.team.arena.v1')).toBeNull();
  });

  it('never replaces what is already there', () => {
    const link = withKept('', storage({ 'barq.team.arena.v1': ARENA }));
    const here = storage({ 'barq.team.arena.v1': '"newer"' });
    unpackKept(link, here);
    expect(here.getItem('barq.team.arena.v1')).toBe('"newer"');
  });

  it('adds nothing to a link when there is nothing to move', () => {
    expect(withKept('/a#b', storage({ 'barq.session.v1': 'x' }))).toBe('/a#b');
    expect(withKept('/a', null)).toBe('/a');
  });

  it('takes nothing from a made-up link that isn’t a team page’s', () => {
    const here = storage();
    const forged = { 'barq.session.v1': '{"token":"x"}', other: 'y' };
    unpackKept(`#kept=${encodeURIComponent(JSON.stringify(forged))}`, here);
    unpackKept('#kept=%7Bbroken', here);
    unpackKept('#kept=null', here);
    expect(unpackKept('#kits', here)).toBeNull();
    expect(here.length).toBe(0);
  });
});
