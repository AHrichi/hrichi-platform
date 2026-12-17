import type { Lang, Localized } from '../models';
import { SAFETY_COLOURS } from './sign-colours';
import {
  type SignDesign,
  SIGNAL_COLOURS,
  type SignTheme,
  type SignType,
  themeOf,
} from './sign-model';
import {
  isRtlText,
  roughMeasure,
  type TextMeasure,
  wrapText,
} from './sign-text';

/**
 * Lays a design out on its sheet, in millimetres. Pure: the editor draws
 * the result as SVG, the exporters serialize that drawing, and the norm
 * checks read its sizes. Nothing is placed by hand, so a sign keeps its
 * proportions whatever its size, languages or text.
 */

export type SignPart =
  | 'signal'
  | 'title'
  | 'body'
  | 'steps'
  | 'footer'
  | 'symbols'
  | 'logo'
  | 'photo';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export type SignItem =
  | ({
      readonly kind: 'rect';
      readonly part: SignPart | null;
      readonly fill: string;
      readonly radius?: number;
    } & Box)
  | {
      readonly kind: 'text';
      readonly part: SignPart;
      /** For steps: which one. */
      readonly index?: number;
      readonly lang: Lang;
      readonly x: number;
      /** The baseline. */
      readonly y: number;
      readonly size: number;
      readonly bold: boolean;
      readonly fill: string;
      /** SVG `text-anchor`, read with `rtl` (start is the right end in RTL). */
      readonly anchor: 'start' | 'middle';
      readonly rtl: boolean;
      readonly text: string;
    }
  | {
      readonly kind: 'disc';
      readonly part: SignPart;
      readonly index?: number;
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly fill: string;
    }
  | ({
      readonly kind: 'symbol';
      readonly id: string;
      readonly index: number;
    } & Box)
  | ({ readonly kind: 'image'; readonly part: 'logo' | 'photo' } & Box)
  | ({
      readonly kind: 'alert';
      readonly fill: string;
      readonly ink: string;
    } & Box)
  | {
      readonly kind: 'rule';
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly stroke: string;
      readonly w: number;
    };

export interface SignMetrics {
  /** Font size (em) of body and step text, mm. */
  readonly bodyMm: number;
  /** Font size of the title (in the band, or the supplementary text), mm. */
  readonly titleMm: number;
  /** The signal word's font size, mm; 0 without a panel. */
  readonly signalMm: number;
  readonly footerMm: number;
  /** The side of the smallest symbol, mm; 0 without symbols. */
  readonly symbolMm: number;
  /** False when even the smallest text doesn't fit: too much for the size. */
  readonly fits: boolean;
}

export interface SignLayout {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly items: readonly SignItem[];
  /** Where each part sits, for picking it on the drawing. */
  readonly parts: Partial<Record<SignPart, Box>>;
  readonly metrics: SignMetrics;
}

/** Words the layout needs that live in the copy files, not in the design. */
export interface LayoutWords {
  /** The signal word in each language, when the design has one. */
  readonly signal?: Localized;
}

/** Types whose title sits in a coloured band across the top. */
const BAND_TYPES: ReadonlySet<SignType> = new Set([
  'how-to',
  'rules',
  'notice',
]);
/** Safety signs: the symbol leads and the text supplements it. */
const SAFETY_TYPES: ReadonlySet<SignType> = new Set([
  'prohibition',
  'mandatory',
  'warning',
  'hazard',
  'emergency',
  'fire',
]);

const LINE = 1.25;
const MIN_TEXT_MM = 1.5;

interface BlockLine {
  readonly text: string;
  readonly size: number;
  readonly bold: boolean;
  readonly part: SignPart;
  readonly index?: number;
  /** Space before it, mm. */
  readonly before: number;
  /** Indent for the number disc, mm. */
  readonly indent: number;
  /** Draw a numbered disc beside this (first line of a step). */
  readonly disc?: string;
}

interface Block {
  readonly lang: Lang;
  readonly lines: readonly BlockLine[];
  readonly height: number;
}

function buildBlock(
  d: SignDesign,
  lang: Lang,
  width: number,
  k: number,
  withTitle: boolean,
  measure: TextMeasure,
): Block {
  const lines: BlockLine[] = [];
  const safety = SAFETY_TYPES.has(d.type) || d.type === 'wayfinding';
  const titleSize = safety ? k * 1.5 : k * 1.45;
  const push = (
    text: string,
    size: number,
    bold: boolean,
    part: SignPart,
    gapBefore: number,
    indent = 0,
    index?: number,
    disc?: string,
  ) => {
    const wrapped = wrapText(
      text,
      Math.max(1, width - indent),
      size,
      bold,
      measure,
    );
    wrapped.forEach((t, i) =>
      lines.push({
        text: t,
        size,
        bold,
        part,
        before: i === 0 ? gapBefore : 0,
        indent,
        ...(index !== undefined ? { index } : {}),
        ...(i === 0 && disc ? { disc } : {}),
      }),
    );
  };
  const title = d.title[lang].trim();
  if (withTitle && title) push(title, titleSize, true, 'title', 0);
  const body = d.body[lang].trim();
  if (body) push(body, k, false, 'body', lines.length ? k * 0.5 : 0);
  const disc = d.numbered ? k * 1.55 : 0;
  d.steps.forEach((step, i) => {
    const text = step.text[lang].trim();
    if (!text) return;
    const label = d.numbered ? String(i + 1) : '•';
    push(
      text,
      k,
      false,
      'steps',
      lines.length ? k * 0.55 : 0,
      disc + k * 0.6,
      i,
      label,
    );
  });
  const height = lines.reduce((h, l) => h + l.before + l.size * LINE, 0);
  return { lang, lines, height };
}

export function layoutSign(
  d: SignDesign,
  words: LayoutWords = {},
  measure: TextMeasure = roughMeasure,
): SignLayout {
  const W = d.widthMm;
  const H = d.heightMm;
  const short = Math.min(W, H);
  const landscape = W > H;
  const m = Math.min(60, Math.max(3, short * 0.055));
  const gap = m * 0.6;
  const theme: SignTheme = themeOf(d);
  const items: SignItem[] = [];
  const parts: Partial<Record<SignPart, Box>> = {};
  const langs = d.langs;
  items.push({
    kind: 'rect',
    part: null,
    x: 0,
    y: 0,
    w: W,
    h: H,
    fill: theme.paper,
  });

  let top = 0;
  let signalMm = 0;

  // 1. The signal word panel, edge to edge across the top (ISO 3864-2).
  if (d.signalWord) {
    const colours = SIGNAL_COLOURS[d.signalWord];
    const fill = SAFETY_COLOURS[colours.fill].hex;
    const ink = SAFETY_COLOURS[colours.ink].hex;
    const ph = H * (landscape ? 0.2 : 0.15);
    items.push({ kind: 'rect', part: 'signal', x: 0, y: 0, w: W, h: ph, fill });
    parts.signal = { x: 0, y: 0, w: W, h: ph };
    const texts = langs.map((l) =>
      (words.signal?.[l] ?? d.signalWord ?? '').trim(),
    );
    const alert = d.signalWord !== 'notice';
    let size = ph * 0.58;
    const wordGap = () => size * 0.9;
    const rowWidth = () =>
      texts.reduce((w, t) => w + measure(t, size, true), 0) +
      wordGap() * (texts.length - 1) +
      (alert ? size * 1.25 : 0);
    const room = W - 2 * m;
    if (rowWidth() > room) size *= room / rowWidth();
    signalMm = size;
    let x = (W - rowWidth()) / 2;
    const baseline = ph / 2 + size * 0.35;
    if (alert) {
      const a = size * 1.05;
      items.push({
        kind: 'alert',
        x,
        y: ph / 2 - a * 0.52,
        w: a,
        h: a,
        fill: ink === SAFETY_COLOURS.white.hex ? ink : SAFETY_COLOURS.black.hex,
        ink: fill,
      });
      x += size * 1.25;
    }
    texts.forEach((t, i) => {
      const lang = langs[i] as Lang;
      const w = measure(t, size, true);
      const rtl = isRtlText(t);
      items.push({
        kind: 'text',
        part: 'signal',
        lang,
        x: rtl ? x + w : x,
        y: baseline,
        size,
        bold: true,
        fill: ink,
        anchor: 'start',
        rtl,
        text: t,
      });
      x += w + wordGap();
    });
    top = ph;
  }

  // 2. The footer strip: footer text and a logo at the bottom.
  const footerTexts = langs
    .map((l) => d.footer[l].trim())
    .filter((t) => t !== '');
  const logoAtTop = d.logo !== null && d.logo.corner.startsWith('top');
  const logoAtFoot = d.logo !== null && !logoAtTop;
  const stripH = Math.max(6, short * 0.1);
  const footH = footerTexts.length > 0 || logoAtFoot ? stripH : 0;
  let footerMm = 0;
  const contentBottom = H - m - (footH > 0 ? footH + gap * 0.5 : 0);

  // 3. The title band, with the logo at its side when that is where it goes.
  const band = BAND_TYPES.has(d.type);
  let titleMm = 0;
  const logoBox = (y: number, h: number): Box | null => {
    if (!d.logo) return null;
    const lh = h;
    const lw = Math.min(
      lh * Math.max(0.3, Math.min(4, d.logo.aspect)),
      W * 0.3,
    );
    const start = d.logo.corner.endsWith('start');
    // "start" is the start of the first language shown.
    const firstRtl = langs[0] === 'ar';
    const left = start !== firstRtl;
    return { x: left ? m : W - m - lw, y, w: lw, h: lh };
  };
  if (band) {
    const titles = langs.map((l) => d.title[l].trim());
    const columns = d.arrangement === 'columns' && langs.length > 1;
    const bandPad = m * 0.7;
    let logoW = 0;
    let bandLogo: Box | null = null;
    // Size the band's title: one line per language where it fits.
    const maxSize = short * (landscape ? 0.085 : 0.07);
    let size = maxSize;
    const avail = () => {
      const lw = logoAtTop ? size * LINE * 2 : 0;
      return W - 2 * m - (lw > 0 ? lw + gap : 0);
    };
    const colW = (aw: number) =>
      columns ? (aw - gap * (langs.length - 1)) / langs.length : aw;
    for (let i = 0; i < 30; i++) {
      const cw = colW(avail());
      const widest = Math.max(
        ...titles.map((t) => (t ? measure(t, size, true) : 0)),
      );
      if (widest <= cw || size <= maxSize * 0.45) break;
      size *= 0.94;
    }
    const cw = colW(avail());
    const wrapped = titles.map((t) =>
      t ? wrapText(t, cw, size, true, measure) : [],
    );
    const lineCount = columns
      ? Math.max(1, ...wrapped.map((w) => w.length))
      : Math.max(
          1,
          wrapped.reduce((n, w) => n + w.length, 0),
        );
    const bandH = bandPad * 2 + lineCount * size * LINE;
    items.push({
      kind: 'rect',
      part: 'title',
      x: 0,
      y: top,
      w: W,
      h: bandH,
      fill: theme.band,
    });
    parts.title = { x: 0, y: top, w: W, h: bandH };
    if (logoAtTop) {
      bandLogo = logoBox(
        top + bandPad * 0.6,
        Math.min(bandH - bandPad * 1.2, size * LINE * 2),
      );
      logoW = bandLogo ? bandLogo.w + gap : 0;
    }
    titleMm = size;
    const logoOnLeft = bandLogo !== null && bandLogo.x < W / 2;
    const textX0 = m + (logoOnLeft ? logoW : 0);
    const textW = W - 2 * m - logoW;
    let y = top + bandPad;
    const colWidth = colW(textW);
    wrapped.forEach((lines, i) => {
      const lang = langs[i] as Lang;
      const x0 = columns ? textX0 + i * (colWidth + gap) : textX0;
      let ly = columns ? top + bandPad : y;
      for (const t of lines) {
        ly += size * LINE;
        items.push(
          textItem(
            t,
            'title',
            lang,
            x0,
            colWidth,
            ly - size * 0.3,
            size,
            true,
            theme.bandInk,
            d.align,
          ),
        );
      }
      if (!columns) y = ly;
    });
    if (bandLogo) {
      items.push({ kind: 'image', part: 'logo', ...bandLogo });
      parts.logo = bandLogo;
    }
    top += bandH;
  } else if (logoAtTop) {
    const lb = logoBox(top + m * 0.6, stripH);
    if (lb) {
      items.push({ kind: 'image', part: 'logo', ...lb });
      parts.logo = lb;
      top = lb.y + lb.h;
    }
  }

  // 4. The content: symbols (and photo), then the text in each language.
  const cx = m;
  const cy = top + m;
  const cw = W - 2 * m;
  const ch = Math.max(1, contentBottom - cy);
  const media = d.symbols.length + (d.photo ? 1 : 0);
  const safety = SAFETY_TYPES.has(d.type);
  const hasText = langs.some(
    (l) =>
      (!band && d.title[l].trim() !== '') ||
      d.body[l].trim() !== '' ||
      d.steps.some((s) => s.text[l].trim() !== ''),
  );
  let textBox: Box = { x: cx, y: cy, w: cw, h: ch };
  let symbolMm = 0;
  if (media > 0) {
    const share = !hasText ? 1 : safety || d.type === 'wayfinding' ? 0.5 : 0.3;
    const scale = d.symbolScale;
    const n = media;
    let region: Box;
    let size: number;
    if (d.symbolPlace === 'top') {
      const rh = Math.min(ch, ch * share * scale);
      size = Math.min(
        rh,
        (cw - gap * (n - 1)) / (n + (d.photo ? d.photo.aspect - 1 : 0)),
      );
      region = { x: cx, y: cy, w: cw, h: size };
      textBox = { x: cx, y: cy + size + gap, w: cw, h: ch - size - gap };
    } else {
      const rw = Math.min(cw, cw * (share === 1 ? 1 : share * 0.9) * scale);
      size = Math.min(rw, (ch - gap * (n - 1)) / n);
      const left = d.symbolPlace === 'left';
      region = { x: left ? cx : cx + cw - size, y: cy, w: size, h: ch };
      textBox = {
        x: left ? cx + size + gap : cx,
        y: cy,
        w: cw - size - gap,
        h: ch,
      };
    }
    size = Math.max(4, size);
    symbolMm = size;
    parts.symbols = region;
    // Lay the symbols (and the photo) out along the region, centred.
    const across = d.symbolPlace === 'top';
    const photoW = d.photo
      ? size * Math.min(2.5, Math.max(0.5, d.photo.aspect))
      : 0;
    const total =
      (across ? d.symbols.length * size + photoW : n * size) + gap * (n - 1);
    let p = across
      ? region.x + (region.w - total) / 2
      : region.y + (region.h - total) / 2;
    d.symbols.forEach((id, index) => {
      const box = across
        ? { x: p, y: region.y, w: size, h: size }
        : { x: region.x, y: p, w: size, h: size };
      items.push({ kind: 'symbol', id, index, ...box });
      p += size + gap;
    });
    if (d.photo) {
      const box = across
        ? { x: p, y: region.y, w: photoW, h: size }
        : {
            x: region.x,
            y: p,
            w: size,
            h: size / Math.max(0.5, d.photo.aspect),
          };
      items.push({ kind: 'image', part: 'photo', ...box });
      parts.photo = box;
    }
    if (!hasText) textBox = { ...textBox, h: 0 };
  }

  // 5. Text: the largest size at which every language fits.
  const columns = d.arrangement === 'columns' && langs.length > 1;
  const blockW = columns
    ? (textBox.w - gap * (langs.length - 1)) / langs.length
    : textBox.w;
  const sep = gap * 0.9;
  const blocksAt = (k: number) =>
    langs.map((l) => buildBlock(d, l, blockW, k, !band, measure));
  const heightAt = (k: number) => {
    const blocks = blocksAt(k).filter((b) => b.lines.length > 0);
    if (blocks.length === 0) return 0;
    return columns
      ? Math.max(...blocks.map((b) => b.height))
      : blocks.reduce((h, b) => h + b.height, 0) + sep * (blocks.length - 1);
  };
  const kMax = Math.max(MIN_TEXT_MM, short * (safety ? 0.075 : 0.05));
  let lo = MIN_TEXT_MM;
  let hi = kMax;
  let fits = true;
  if (textBox.h <= 0 || !hasText) {
    lo = 0;
  } else if (heightAt(hi) <= textBox.h) {
    lo = hi;
  } else if (heightAt(lo) > textBox.h) {
    fits = false;
  } else {
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (heightAt(mid) <= textBox.h) lo = mid;
      else hi = mid;
    }
  }
  const k = lo;
  let bodyMm = 0;
  if (k > 0) {
    const blocks = blocksAt(k);
    const used = heightAt(k);
    // Safety signs centre their text in its box; boards start at the top.
    let y0 =
      textBox.y +
      (safety || d.type === 'wayfinding'
        ? Math.max(0, (textBox.h - used) / 2)
        : 0);
    let firstBlock = true;
    blocks.forEach((b, i) => {
      if (b.lines.length === 0) return;
      const x0 = columns ? textBox.x + i * (blockW + gap) : textBox.x;
      let y = columns ? y0 : y0 + (firstBlock ? 0 : sep);
      if (!columns && !firstBlock) {
        items.push({
          kind: 'rule',
          x1: x0,
          x2: x0 + blockW,
          y1: y - sep / 2,
          y2: y - sep / 2,
          stroke: theme.ink,
          w: Math.max(0.2, k * 0.06),
        });
      }
      firstBlock = false;
      const rtl = b.lang === 'ar';
      for (const line of b.lines) {
        y += line.before + line.size * LINE;
        const base = y - line.size * 0.3;
        const tx = rtl ? x0 : x0 + line.indent;
        const tw = blockW - line.indent;
        if (line.disc !== undefined) {
          const r = (d.numbered ? k * 1.55 : k * 0.5) / 2;
          const dcx = rtl ? x0 + blockW - r : x0 + r;
          const dcy = base - line.size * 0.35;
          items.push({
            kind: 'disc',
            part: 'steps',
            index: line.index,
            cx: dcx,
            cy: dcy,
            r: d.numbered ? r : r * 0.55,
            fill: theme.accent,
          });
          if (d.numbered) {
            items.push({
              kind: 'text',
              part: 'steps',
              index: line.index,
              lang: b.lang,
              x: dcx,
              y: dcy + k * 0.36,
              size: k * 1.0,
              bold: true,
              fill: theme.accentInk,
              anchor: 'middle',
              rtl: false,
              text: line.disc,
            });
          }
        }
        items.push({
          ...textItem(
            line.text,
            line.part,
            b.lang,
            rtl ? tx : tx,
            tw,
            base,
            line.size,
            line.bold,
            theme.ink,
            line.part === 'steps' ? 'start' : d.align,
          ),
          ...(line.index !== undefined ? { index: line.index } : {}),
        });
      }
      if (!columns) y0 = y;
      if (!band && b.lines.some((l) => l.part === 'title')) {
        titleMm = Math.max(
          titleMm,
          b.lines.find((l) => l.part === 'title')?.size ?? 0,
        );
      }
    });
    bodyMm = k;
    parts.body = textBox;
  }

  // 6. The footer: text in the shown languages, and the logo.
  if (footH > 0) {
    const fy = H - m - footH;
    let fx = m;
    let fw = W - 2 * m;
    if (logoAtFoot) {
      const lb = logoBox(fy, footH);
      if (lb) {
        items.push({ kind: 'image', part: 'logo', ...lb });
        parts.logo = lb;
        fw -= lb.w + gap;
        if (lb.x < W / 2) fx += lb.w + gap;
      }
    }
    if (footerTexts.length > 0) {
      const joined = langs
        .map((l) => ({ l, t: d.footer[l].trim() }))
        .filter((x) => x.t !== '');
      let size = Math.min(
        footH / (joined.length * LINE),
        k > 0 ? Math.max(k * 0.9, MIN_TEXT_MM) : footH * 0.45,
      );
      const widest = Math.max(...joined.map((x) => measure(x.t, size, false)));
      if (widest > fw) size *= fw / widest;
      size = Math.max(MIN_TEXT_MM * 0.8, size);
      footerMm = size;
      const blockH = joined.length * size * LINE;
      let y = fy + (footH - blockH) / 2;
      for (const { l, t } of joined) {
        y += size * LINE;
        items.push(
          textItem(
            t,
            'footer',
            l,
            fx,
            fw,
            y - size * 0.3,
            size,
            false,
            theme.ink,
            d.align,
          ),
        );
      }
      parts.footer = { x: fx, y: fy, w: fw, h: footH };
    }
  }

  return {
    widthMm: W,
    heightMm: H,
    items,
    parts,
    metrics: { bodyMm, titleMm, signalMm, footerMm, symbolMm, fits },
  };
}

/** A line of text placed in a box of width `w` from `x`, aligned in its language. */
function textItem(
  text: string,
  part: SignPart,
  lang: Lang,
  x: number,
  w: number,
  baseline: number,
  size: number,
  bold: boolean,
  fill: string,
  align: 'start' | 'center',
): Extract<SignItem, { kind: 'text' }> {
  const rtl = lang === 'ar' || isRtlText(text);
  if (align === 'center') {
    return {
      kind: 'text',
      part,
      lang,
      x: x + w / 2,
      y: baseline,
      size,
      bold,
      fill,
      anchor: 'middle',
      rtl,
      text,
    };
  }
  // In RTL, the start of the line is its right end.
  return {
    kind: 'text',
    part,
    lang,
    x: rtl ? x + w : x,
    y: baseline,
    size,
    bold,
    fill,
    anchor: 'start',
    rtl,
    text,
  };
}
