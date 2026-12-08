import { describe, expect, it } from 'vitest';
import { SKILLS } from './plan.data';
import {
  canAttachPdf,
  STUDYLM_DOMAINS,
  studyLmLink,
  youtubeEmbed,
} from './library';
import { MATERIALS } from './materials.data';
import { applyParts, changedParts, STUDY_SYNC, studyParts } from './sync';
import { blankState, normalizeState, parseBackup } from './state';

describe('youtubeEmbed', () => {
  it('plays videos and playlists in the nocookie player', () => {
    expect(youtubeEmbed('https://www.youtube.com/watch?v=0sOvCWFmrtA')).toBe(
      'https://www.youtube-nocookie.com/embed/0sOvCWFmrtA?rel=0',
    );
    expect(youtubeEmbed('https://youtu.be/0sOvCWFmrtA?t=90')).toBe(
      'https://www.youtube-nocookie.com/embed/0sOvCWFmrtA?rel=0',
    );
    expect(
      youtubeEmbed(
        'https://youtube.com/playlist?list=PLEt8Tae2spYnHy378vMlPH--87cfeh33P',
      ),
    ).toBe(
      'https://www.youtube-nocookie.com/embed/videoseries?list=PLEt8Tae2spYnHy378vMlPH--87cfeh33P&rel=0',
    );
    expect(
      youtubeEmbed(
        'https://m.youtube.com/watch?v=0sOvCWFmrtA&list=PLEt8Tae2spYnHy378vMlPH--87cfeh33P',
      ),
    ).toBe(
      'https://www.youtube-nocookie.com/embed/0sOvCWFmrtA?list=PLEt8Tae2spYnHy378vMlPH--87cfeh33P&rel=0',
    );
  });

  it('refuses what is not a YouTube video', () => {
    for (const url of [
      'https://docs.python.org/3/tutorial/',
      'https://www.youtube.com/@somechannel',
      'https://www.youtube.com/watch?v=short',
      'https://evil.example/watch?v=0sOvCWFmrtA',
      'https://www.youtube.com.evil.example/watch?v=0sOvCWFmrtA',
      'http://www.youtube.com/watch?v=0sOvCWFmrtA',
      'javascript:alert(1)',
      '',
    ]) {
      expect(youtubeEmbed(url), url).toBeNull();
    }
  });

  it('finds a player for every YouTube material in the plan', () => {
    for (const m of MATERIALS.filter((m) => m.type === 'yt')) {
      expect(youtubeEmbed(m.url), m.title).not.toBeNull();
    }
  });
});

describe('canAttachPdf', () => {
  it('takes a PDF for books, articles and your own, never for videos', () => {
    const fluent = MATERIALS.find((m) => m.id === 'fluent');
    const video = MATERIALS.find((m) => m.type === 'yt');
    expect(fluent && canAttachPdf(fluent)).toBe(true);
    expect(video && canAttachPdf(video)).toBe(false);
    expect(canAttachPdf({ type: 'docs' })).toBe(false);
    expect(canAttachPdf({ type: 'course', mine: true })).toBe(true);
    expect(canAttachPdf({ type: 'yt', mine: true })).toBe(false);
  });
});

describe('studyLmLink', () => {
  it('gives every skill a StudyLM domain', () => {
    for (const skill of SKILLS) {
      expect(STUDYLM_DOMAINS[skill.n], skill.name).toBeTruthy();
    }
  });

  it('hands StudyLM the skill, its domain and its materials, and nothing else', () => {
    const url = new URL(
      studyLmLink('https://studylm.example', 1, [
        'Fluent Python, 2nd edition',
        'The Python Tutorial',
      ]),
    );
    expect(url.origin + url.pathname).toBe('https://studylm.example/roadmap');
    expect(url.searchParams.get('new')).toBe('Python for backend');
    expect(url.searchParams.get('domain')).toBe('languages-runtimes');
    expect(url.searchParams.get('from')).toBe('studytrack');
    const focus = url.searchParams.get('focus') ?? '';
    expect(focus).toContain('Fluent Python, 2nd edition');
    expect(focus).toContain('Phase 1');
  });

  it('keeps the focus notes short', () => {
    const many = Array.from({ length: 80 }, (_, i) => `A long material ${i}`);
    const focus =
      new URL(
        studyLmLink('https://studylm.example', 10, many),
      ).searchParams.get('focus') ?? '';
    expect(focus.length).toBeLessThanOrEqual(500);
  });
});

describe('the page you are on', () => {
  it('is kept, checked and synced as a place record', () => {
    const state = blankState();
    const next = normalizeState({ ...state, pl: { fluent: 42 } });
    expect(next.pl).toEqual({ fluent: 42 });
    expect(
      normalizeState({ pl: { fluent: 0, ok: 3, 'bad key!': 2, x: 1.5 } }).pl,
    ).toEqual({ ok: 3 });

    expect(STUDY_SYNC.kinds.place.maxBytes).toBeGreaterThan(0);
    expect(studyParts(next)).toContainEqual({
      kind: 'place',
      key: 'fluent',
      data: { p: 42 },
    });
    expect(changedParts(state, next)).toEqual([
      { kind: 'place', key: 'fluent', data: { p: 42 } },
    ]);

    const pulled = applyParts(state, [
      { kind: 'place', key: 'fluent', data: { p: 7 } },
      { kind: 'place', key: 'ddia', data: { p: -1 } },
    ]);
    expect(pulled.pl).toEqual({ fluent: 7 });
    expect(
      applyParts(pulled, [{ kind: 'place', key: 'fluent', deleted: true }]).pl,
    ).toEqual({});
  });

  it('is empty in a backup from the single-page tracker, which had none', () => {
    const backup = parseBackup(JSON.stringify({ v: 1, logs: [] }));
    expect(backup?.pl).toEqual({});
  });
});
