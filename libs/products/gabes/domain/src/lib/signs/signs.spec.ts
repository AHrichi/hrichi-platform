import { describe, expect, it } from 'vitest';
import type { Lang } from '../models';
import {
  contrastRatio,
  looksLikeSafetyColour,
  LUMINANCE_RANGES,
  luminance,
  SAFETY_COLOURS,
  type SafetyColour,
} from './sign-colours';
import { GLYPHS } from './sign-glyphs';
import { layoutSign, type SignItem } from './sign-layout';
import {
  moveItem,
  normalizeDesign,
  RULE_TOPICS,
  type SignDesign,
  themeOf,
  TYPE_FRAMES,
  TYPE_THEMES,
} from './sign-model';
import {
  checkSign,
  hseLetterMm,
  symbolNeedMm,
  textLetterMm,
  worstCheck,
} from './sign-norms';
import { clampSide, presetOf, rasterFor, sizeIn } from './sign-sizes';
import { SIGN_SYMBOLS, signSymbol } from './sign-symbols';
import {
  designFromTemplate,
  SIGN_TEMPLATES,
  signTemplate,
  type TemplateText,
} from './sign-templates';
import { isRtlText, roughMeasure, wrapText } from './sign-text';

const words = (n: number, lang: Lang): TemplateText => {
  const w =
    lang === 'ar' ? 'اربط الحبل' : lang === 'fr' ? 'Attachez-vous' : 'Clip on';
  return {
    title: `${w} 1`,
    body: `${w} ${w}`,
    steps: Array.from({ length: n }, (_, i) => `${w} ${i + 1}`),
  };
};

function design(id: string, langs: Lang[] = ['ar', 'fr', 'en']): SignDesign {
  const t = signTemplate(id);
  if (!t) throw new Error(id);
  const n = t.topics?.length ?? 0;
  return designFromTemplate(
    t,
    { ar: words(n, 'ar'), fr: words(n, 'fr'), en: words(n, 'en') },
    { id: 'd1', now: '2026-12-16T10:00:00Z', name: 'Test', langs },
  );
}

const inside = (item: SignItem, w: number, h: number) => {
  if ('w' in item && 'x' in item) {
    return (
      item.x >= -0.01 &&
      item.y >= -0.01 &&
      item.x + item.w <= w + 0.01 &&
      item.y + item.h <= h + 0.01
    );
  }
  return true;
};

describe('sign sizes', () => {
  it('turns presets and recognises them either way round', () => {
    expect(sizeIn('a4', 'portrait')).toEqual({ widthMm: 210, heightMm: 297 });
    expect(sizeIn('a4', 'landscape')).toEqual({ widthMm: 297, heightMm: 210 });
    expect(sizeIn('p600x400', 'portrait')).toEqual({
      widthMm: 400,
      heightMm: 600,
    });
    expect(presetOf(297, 210)).toBe('a4');
    expect(presetOf(250, 250)).toBeNull();
    expect(clampSide(10)).toBe(50);
    expect(clampSide(99999)).toBe(3000);
  });

  it('keeps an image export within a phone’s pixel budget', () => {
    expect(rasterFor(210, 297).dpi).toBe(300);
    const big = rasterFor(900, 600);
    expect(big.widthPx * big.heightPx).toBeLessThanOrEqual(16_000_000);
    expect(big.dpi).toBeLessThan(300);
  });
});

describe('sign colours', () => {
  it('keeps each safety colour inside ISO 3864-4’s luminance range', () => {
    for (const [name, [lo, hi]] of Object.entries(LUMINANCE_RANGES)) {
      const l = luminance(SAFETY_COLOURS[name as SafetyColour].hex);
      expect(l, name).toBeGreaterThanOrEqual(lo);
      expect(l, name).toBeLessThanOrEqual(hi);
    }
  });

  it('measures contrast as WCAG does', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#fff', '#fff')).toBeCloseTo(1, 5);
    // White on signal green just passes 4.5:1.
    expect(contrastRatio(SAFETY_COLOURS.green.hex, '#ffffff')).toBeGreaterThan(
      4.5,
    );
  });

  it('spots a venue colour that looks like a safety colour', () => {
    expect(looksLikeSafetyColour('#d00000')).toBe('red');
    expect(looksLikeSafetyColour('#1060c0')).toBe('blue');
    expect(looksLikeSafetyColour('#6b4f3a')).toBeNull();
    expect(looksLikeSafetyColour('#777777')).toBeNull();
  });
});

describe('symbols and templates', () => {
  it('draws every symbol, each id once', () => {
    const ids = SIGN_SYMBOLS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SIGN_SYMBOLS) expect(GLYPHS[s.glyph]).toBeDefined();
    expect(signSymbol('nope')).toBeNull();
  });

  it('gives each template known symbols in frames its type allows, and a theme it allows', () => {
    const ids = SIGN_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of SIGN_TEMPLATES) {
      for (const id of t.symbols) {
        const s = signSymbol(id);
        expect(s, `${t.id}: ${id}`).not.toBeNull();
        expect(TYPE_FRAMES[t.type], `${t.id}: ${id}`).toContain(s?.frame);
      }
      expect(TYPE_THEMES[t.type], t.id).toContain(t.theme);
    }
  });

  it('has a template for each activity kind and each game kind', () => {
    for (const k of ['zipline', 'climbing', 'archery', 'mini-golf', 'cinema']) {
      expect(signTemplate(`activity-${k}`)).not.toBeNull();
    }
    expect(signTemplate('element-bridge')?.type).toBe('how-to');
    expect(signTemplate('element-ground-anchor')?.type).toBe('prohibition');
  });

  it('gives the rules board a line for each topic EN 15567-2 asks for', () => {
    const t = signTemplate('rules-board');
    expect([...(t?.topics ?? [])].sort()).toEqual([...RULE_TOPICS].sort());
  });
});

describe('text', () => {
  it('wraps at spaces and cuts a word too long for the line', () => {
    const lines = wrapText('one two three four', 40, 10, false, roughMeasure);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('one two three four');
    for (const l of lines)
      expect(roughMeasure(l, 10, false)).toBeLessThanOrEqual(40);
    const cut = wrapText(
      'Wwwwwwwwwwwwwwwwwwwwwww',
      30,
      10,
      false,
      roughMeasure,
    );
    expect(cut.length).toBeGreaterThan(1);
  });

  it('knows Arabic runs right to left', () => {
    expect(isRtlText('ممنوع التدخين')).toBe(true);
    expect(isRtlText('No smoking')).toBe(false);
  });
});

describe('the layout', () => {
  it('lays every template out inside its sheet, in all three languages', () => {
    for (const t of SIGN_TEMPLATES) {
      const d = design(t.id);
      const l = layoutSign(d, {
        signal: { ar: 'خطر', fr: 'DANGER', en: 'DANGER' },
      });
      expect(l.metrics.fits, t.id).toBe(true);
      for (const item of l.items)
        expect(inside(item, d.widthMm, d.heightMm), t.id).toBe(true);
      expect(l.items.filter((i) => i.kind === 'symbol')).toHaveLength(
        d.symbols.length,
      );
    }
  });

  it('sets Arabic from the right and Latin from the left', () => {
    const l = layoutSign(design('how-to'));
    const ar = l.items.find(
      (i) => i.kind === 'text' && i.lang === 'ar' && i.part === 'body',
    );
    const en = l.items.find(
      (i) => i.kind === 'text' && i.lang === 'en' && i.part === 'body',
    );
    expect(ar && ar.kind === 'text' && ar.rtl).toBe(true);
    expect(en && en.kind === 'text' && !en.rtl).toBe(true);
    if (ar?.kind === 'text' && en?.kind === 'text')
      expect(ar.x).toBeGreaterThan(en.x);
  });

  it('puts languages side by side in columns, in the order chosen', () => {
    const d = {
      ...design('wear-equipment', ['en', 'ar']),
      arrangement: 'columns' as const,
    };
    const l = layoutSign(d);
    const body = (lang: Lang) =>
      l.items.find(
        (i) => i.kind === 'text' && i.lang === lang && i.part === 'body',
      );
    const en = body('en');
    const ar = body('ar');
    expect(en?.kind === 'text' && ar?.kind === 'text' && en.x < ar.x).toBe(
      true,
    );
  });

  it('gives a bigger sign bigger text', () => {
    const small = layoutSign(design('rules-board')).metrics.bodyMm;
    const big = layoutSign({
      ...design('rules-board'),
      widthMm: 841,
      heightMm: 1189,
    }).metrics.bodyMm;
    expect(big).toBeGreaterThan(small);
  });

  it('says when the text no longer fits', () => {
    const long = 'word '.repeat(400);
    const d = {
      ...design('no-smoking'),
      widthMm: 60,
      heightMm: 60,
      body: { ar: long, fr: long, en: long },
    };
    expect(layoutSign(d).metrics.fits).toBe(false);
  });

  it('draws the signal word panel across the top', () => {
    const l = layoutSign(design('hazard-danger'), {
      signal: { ar: 'خطر', fr: 'DANGER', en: 'DANGER' },
    });
    const panel = l.parts.signal;
    expect(panel?.y).toBe(0);
    expect(panel?.w).toBe(design('hazard-danger').widthMm);
    expect(l.items.some((i) => i.kind === 'alert')).toBe(true);
  });
});

describe('the norm checks', () => {
  const check = (d: SignDesign) =>
    checkSign(
      d,
      layoutSign(d, { signal: { ar: 'خطر', fr: 'DANGER', en: 'DANGER' } }),
      {
        signal: { ar: 'خطر', fr: 'DANGER', en: 'DANGER' },
      },
    );
  const level = (d: SignDesign, id: string) =>
    check(d).find((c) => c.id === id)?.level;

  it('follows the size rules', () => {
    expect(hseLetterMm(0.5)).toBe(5);
    expect(hseLetterMm(3)).toBe(18);
    expect(hseLetterMm(10)).toBe(50);
    expect(textLetterMm(3, false)).toBe(10);
    expect(symbolNeedMm('warning', 4, false)).toBe(100);
    expect(symbolNeedMm('emergency', 10, false)).toBe(100);
    expect(symbolNeedMm('warning', 4, true)).toBe(200);
  });

  it('fails a symbol too small for its distance, and passes it nearer', () => {
    const far = { ...design('no-smoking'), viewingDistanceM: 30 };
    expect(level(far, 'symbol-size')).toBe('fail');
    const near = { ...design('no-smoking'), viewingDistanceM: 2 };
    expect(level(near, 'symbol-size')).toBe('pass');
  });

  it('fails a symbol in the wrong frame for its type', () => {
    const d = { ...design('no-smoking'), symbols: ['p-smoking', 'm-helmet'] };
    expect(level(d, 'symbol-frame')).toBe('fail');
  });

  it('fails a safety sign with no symbol', () => {
    expect(
      level({ ...design('fall-hazard'), symbols: [] }, 'needs-symbol'),
    ).toBe('fail');
  });

  it('fails a venue colour too pale for either ink, and warns on a safety-like one', () => {
    // Mid grey: under 4.5:1 with black and with white, on a sign small
    // enough that its title is under 18 pt.
    const pale = {
      ...design('how-to'),
      theme: 'custom' as const,
      customColour: '#808080',
      widthMm: 80,
      heightMm: 80,
    };
    expect(level(pale, 'band-contrast')).not.toBe('pass');
    const red = {
      ...design('how-to'),
      theme: 'custom' as const,
      customColour: '#d00000',
    };
    expect(level(red, 'colour-meaning')).toBe('warn');
  });

  it('warns when the rules board drops a topic EN 15567-2 asks for', () => {
    const full = design('rules-board');
    expect(level(full, 'rules-topics')).toBe('pass');
    const fewer = {
      ...full,
      steps: full.steps.filter((s) => s.topic !== 'stay-clipped'),
    };
    const c = check(fewer).find((x) => x.id === 'rules-topics');
    expect(c?.level).toBe('warn');
    expect(c?.values['topics']).toBe('stay-clipped');
  });

  it('warns on an arrow on the wrong side of its symbol', () => {
    const d = design('emergency-exit');
    expect(level(d, 'arrow')).toBe('pass');
    const turned = { ...d, symbols: ['e-arrow-right', 'e-exit'] };
    expect(level(turned, 'arrow')).toBe('warn');
  });

  it('warns about a language left empty', () => {
    const d = design('no-smoking');
    const c = check({ ...d, title: { ...d.title, fr: '' } }).find(
      (x) => x.id === 'langs',
    );
    expect(c?.level).toBe('warn');
    expect(c?.values['langs']).toBe('fr');
  });

  it('needs a signal word on a hazard sign', () => {
    expect(
      level({ ...design('hazard-danger'), signalWord: null }, 'signal-word'),
    ).toBe('fail');
    expect(
      worstCheck(check({ ...design('hazard-danger'), signalWord: null })),
    ).toBe('fail');
  });
});

describe('designs', () => {
  it('makes a stored design safe to draw', () => {
    const d = normalizeDesign({
      ...design('how-to'),
      langs: ['en', 'en', 'xx' as Lang],
      symbols: ['nope', 'i-info'],
      theme: 'safety',
      widthMm: 5,
    });
    expect(d.langs).toEqual(['en']);
    expect(d.symbols).toEqual(['i-info']);
    expect(d.theme).toBe('blue');
    expect(d.widthMm).toBe(50);
  });

  it('moves a step or a language', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });

  it('colours a safety sign’s text panel in its safety colour', () => {
    const t = themeOf({ type: 'warning', theme: 'safety', customColour: '' });
    expect(t.paper).toBe(SAFETY_COLOURS.yellow.hex);
    expect(t.ink).toBe(SAFETY_COLOURS.black.hex);
  });
});
