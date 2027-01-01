import { describe, expect, it } from 'vitest';
import { SKILLS } from './plan.data';
import {
  canAttachPdf,
  FOCUS_MAX,
  STUDYLM_DOMAINS,
  inStudyLm,
  studyLmFocus,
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

  it('starts where the learner stopped and reports to the page', () => {
    expect(
      youtubeEmbed('https://youtu.be/0sOvCWFmrtA', {
        start: 754,
        origin: 'https://study.example',
      }),
    ).toBe(
      'https://www.youtube-nocookie.com/embed/0sOvCWFmrtA?rel=0&start=754&enablejsapi=1&origin=https%3A%2F%2Fstudy.example',
    );
    // A bad start or origin is left out, never passed through.
    expect(
      youtubeEmbed('https://youtu.be/0sOvCWFmrtA', {
        start: 1.5,
        origin: 'https://x.example/"><script>',
      }),
    ).toBe('https://www.youtube-nocookie.com/embed/0sOvCWFmrtA?rel=0');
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
  it('gives every skill about software a StudyLM domain', () => {
    const none = SKILLS.filter((s) => !inStudyLm(s.n)).map((s) => s.n);
    // Languages to speak, and applications.
    expect(none).toEqual([40, 42]);
    expect(STUDYLM_DOMAINS[14]).toBe('languages-runtimes');
  });

  it('hands StudyLM the skill, its domain and the focus notes', () => {
    const url = new URL(
      studyLmLink(blankState(), 'https://studylm.example', 1, 'My notes'),
    );
    expect(url.origin + url.pathname).toBe('https://studylm.example/roadmap');
    expect(url.searchParams.get('new')).toBe('Python for backend');
    expect(url.searchParams.get('domain')).toBe('languages-runtimes');
    expect(url.searchParams.get('focus')).toBe('My notes');
    expect(url.searchParams.get('from')).toBe('studytrack');
  });
});

describe('studyLmFocus', () => {
  const fluent = MATERIALS.find((m) => m.id === 'fluent');

  it('says what the skill is for, its hours, goals, gate and materials', () => {
    const state = blankState();
    state.logs.push({ id: 'a', d: '2026-12-08', s: 1, h: 2.5, n: '', at: 1 });
    const focus = studyLmFocus(state, 1, { current: fluent, page: 42 });
    expect(focus).toContain('skill 7 of 15 in my plan, "Python for backend"');
    expect(focus).toContain('phase 3, AI edge');
    expect(focus).toContain('about 30 hours; I have logged 2.5 h so far');
    expect(focus).toContain('By the end I must be able to:');
    expect(focus).toContain('- Write a typed function and its tests');
    expect(focus).toContain('What to cover, in order: Python for someone');
    // Not what the plan dropped.
    expect(focus).not.toContain('Webhook classifier');
    expect(focus).toContain('I study from, in this order:');
    expect(focus).toContain('Fluent Python, 2nd edition');
    expect(focus).toContain(
      'Its chapters for this skill: 1 The Python Data Model',
    );
    expect(focus).toContain('Right now I am on "Fluent Python');
    expect(focus).toContain('at page 42');
    expect(focus).toContain('Make it practical');
  });

  it('names what comes next, and the gate, when there is room', () => {
    const focus = studyLmFocus(blankState(), 17);
    expect(focus).toContain('to August 2027');
    expect(focus).toContain('What I must have made by then:');
    expect(focus).toContain('The phase 4 gate checks:');
    expect(focus).not.toContain('Next in my plan');
    expect(studyLmFocus(blankState(), 39)).toContain(
      'Next in my plan: #7 Auth and web security.',
    );
  });

  it('says when a skill is weekly or set aside, with no gate', () => {
    const weekly = studyLmFocus(blankState(), 41);
    expect(weekly).toContain('one I practise every week beside my plan');
    expect(weekly).toContain('about 2 hours a week');
    const parked = studyLmFocus(blankState(), 24);
    expect(parked).toContain('is set aside in my plan for now');
    for (const focus of [weekly, parked]) {
      expect(focus).not.toContain('gate');
    }
  });

  it('leaves out materials marked done, and says when the skill is done', () => {
    const state = blankState();
    state.res['py-tut'] = 'done';
    state.done[1] = '2027-01-10';
    const focus = studyLmFocus(state, 1);
    expect(focus).not.toContain('The Python Tutorial');
    expect(focus).toContain('aim at review');
  });

  it('stays within the cap and keeps the essentials when it is cut', () => {
    const state = blankState();
    for (let i = 0; i < 40; i++) {
      state.myres.push({
        id: `u${i}`,
        s: 10,
        t: `A very long material title number ${i} `.repeat(3),
        u: 'https://example.com',
        k: 'article',
      });
    }
    for (const skill of SKILLS) {
      const focus = studyLmFocus(state, skill.n);
      expect(focus.length, skill.name).toBeLessThanOrEqual(FOCUS_MAX);
      expect(focus, skill.name).toContain(`"${skill.name}"`);
      expect(focus, skill.name).toContain('Make it practical');
    }
    const rag = studyLmFocus(state, 10);
    expect(rag).toContain('By the end I must be able to:');
    // A heading never stands alone.
    expect(rag.split('\n').at(-2)).not.toMatch(/:$/);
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
