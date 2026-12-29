export interface ShareCardData {
  readonly handle: string;
  /** Under the name: a level, or a place in a game. */
  readonly level: string;
  /** The big number, and what it counts. */
  readonly overall: string;
  readonly overallLabel: string;
  readonly attributes: readonly {
    readonly label: string;
    readonly value: string;
  }[];
  /** The last line, at the bottom. */
  readonly badges: string;
  readonly rtl: boolean;
}

const W = 1080;
const H = 1350;

/** A design token's value on the page, so the picture matches the theme. */
function token(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

/**
 * A player's numbers as a PNG for stories and chats: drawn on a canvas, from
 * the player's own numbers only, never another player's. Null where the
 * browser can't draw (tests, very old phones).
 */
export async function drawShareCard(data: ShareCardData): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bg = token('--color-stage-bg', 'black');
  const text = token('--color-stage-text', 'white');
  const muted = token('--color-stage-muted', 'gray');
  const accent = token('--color-accent-default', 'gold');
  const font = token('--font-family-sans', 'system-ui, sans-serif');
  const mono = token('--font-family-mono', 'monospace');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.direction = data.rtl ? 'rtl' : 'ltr';
  const start = data.rtl ? W - 96 : 96;
  const end = data.rtl ? 96 : W - 96;
  ctx.textAlign = 'start';

  // A bolt across the corner: the brand without an image file.
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.moveTo(W * 0.62, 0);
  ctx.lineTo(W * 0.42, H * 0.36);
  ctx.lineTo(W * 0.56, H * 0.36);
  ctx.lineTo(W * 0.38, H * 0.7);
  ctx.lineTo(W * 0.78, H * 0.28);
  ctx.lineTo(W * 0.63, H * 0.28);
  ctx.lineTo(W * 0.82, 0);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = accent;
  ctx.font = `700 64px ${font}`;
  ctx.fillText('BARQ · برق', start, 150);

  ctx.fillStyle = text;
  ctx.font = `700 84px ${font}`;
  ctx.fillText(data.handle, start, 330);
  ctx.fillStyle = muted;
  ctx.font = `500 52px ${font}`;
  ctx.fillText(data.level, start, 410);

  ctx.fillStyle = accent;
  ctx.font = `700 300px ${mono}`;
  ctx.fillText(data.overall, start, 720);
  ctx.fillStyle = text;
  ctx.font = `600 48px ${font}`;
  ctx.fillText(data.overallLabel, start, 790);

  let y = 900;
  for (const a of data.attributes) {
    ctx.fillStyle = muted;
    ctx.font = `500 44px ${font}`;
    ctx.textAlign = 'start';
    ctx.fillText(a.label, start, y);
    ctx.fillStyle = text;
    ctx.font = `700 44px ${mono}`;
    ctx.textAlign = 'end';
    ctx.fillText(a.value, end, y);
    y += 70;
  }
  ctx.textAlign = 'start';
  ctx.fillStyle = accent;
  ctx.font = `600 40px ${font}`;
  ctx.fillText(data.badges, start, H - 70);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
