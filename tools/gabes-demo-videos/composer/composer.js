// Draws the finished video, picture by picture, from what stage.mjs filmed,
// and encodes it with the browser's own H.264 and AAC encoders. Runs in
// Chrome, opened by compose.mjs.
import { writeMp4 } from '/mp4.js';

const W = 1920;
const H = 1080;
const FPS = 30;
const SOUND = 48000;

// The site's own colours: its ink, its sand, its amber and terracotta.
const INK = '#24152c';
const SAND = '#fbf5ea';
const AMBER = '#f2a93b';
const TERRA = '#c2532a';

/** Where each kind of screen sits in the picture. */
const PLACE = {
  desktop: { x: 160, y: 28, w: 1600, h: 900, r: 16 },
  phone: { x: 1240, y: 48, w: 455, h: 984, r: 44 },
};

const job = await (await fetch('/job.json')).json();
const { film, words, rtl } = job;
// In Arabic everything starts at the right: the phone goes to the left.
if (rtl) PLACE.phone.x = W - PLACE.phone.x - PLACE.phone.w;
/** A place counted from the side where the reading starts. */
const from = (x) => (rtl ? W - x : x);
const START = rtl ? 'right' : 'left';
/** Inter has no Arabic: Windows' own font writes it, as in the apps. */
const FONT = 'Film, "Segoe UI", sans-serif';
const canvas = new OffscreenCanvas(W, H);
const g = canvas.getContext('2d', { alpha: false });
if (rtl) g.direction = 'rtl';
await document.fonts.load('700 40px Film');
await document.fonts.load('500 40px Film');
const logo = await createImageBitmap(await (await fetch('/logo.png')).blob());

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const between = (a, b, k) => a + (b - a) * k;
/** The last thing in a list that has started by `t`. */
function lastBy(list, t, key = 't') {
  let found = null;
  for (const x of list) {
    if (x[key] > t) break;
    found = x;
  }
  return found;
}
/** Where a moving thing is: its last move, eased, or where that ended. */
function moving(list, t, start, mix) {
  const m = lastBy(list, t, 't0');
  if (!m) return start;
  const k = m.t1 > m.t0 ? ease(clamp((t - m.t0) / (m.t1 - m.t0))) : 1;
  return mix(m.from, m.to, k);
}

// ------------------------------------------------------------- pictures
const kept = new Map();
async function picture(page, file) {
  const key = `${page}/${file}`;
  if (!kept.has(key)) {
    kept.set(
      key,
      fetch(`/frames/${key}`)
        .then((r) => r.blob())
        .then((b) => createImageBitmap(b)),
    );
    // Only the last few are needed again.
    for (const [k, v] of kept) {
      if (kept.size <= 12) break;
      kept.delete(k);
      void v.then((p) => p.close());
    }
  }
  return kept.get(key);
}

function lines(text, width) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}
/** Splits in two lines of about the same length, never a word alone. */
function balanced(text, width) {
  let best = lines(text, width);
  for (let w = width; w > width * 0.45; w -= 24) {
    const l = lines(text, w);
    if (l.length > best.length) break;
    best = l;
  }
  return best;
}
function round(x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function pill(text, x, y, { bg, ink, size = 22 }) {
  g.font = `700 ${size}px ${FONT}`;
  const w = g.measureText(text).width + size * 1.5;
  if (rtl) x -= w;
  g.fillStyle = bg;
  round(x, y, w, size * 1.9, size);
  g.fill();
  g.fillStyle = ink;
  g.textBaseline = 'middle';
  g.textAlign = START;
  g.fillText(text, x + (rtl ? w - size * 0.75 : size * 0.75), y + size * 0.97);
  return w;
}

// ----------------------------------------------------------- background
const backdrop = new OffscreenCanvas(W, H);
{
  const b = backdrop.getContext('2d');
  const sky = b.createLinearGradient(0, 0, W * 0.35, H);
  sky.addColorStop(0, INK);
  sky.addColorStop(0.65, '#3a1f3a');
  sky.addColorStop(1, '#5a2b33');
  b.fillStyle = sky;
  b.fillRect(0, 0, W, H);
  const sun = b.createRadialGradient(W * 0.86, H * 1.05, 0, W * 0.86, H, 760);
  sun.addColorStop(0, 'rgba(242,169,59,.34)');
  sun.addColorStop(1, 'rgba(242,169,59,0)');
  b.fillStyle = sun;
  b.fillRect(0, 0, W, H);
}

// ------------------------------------------------------- pointer, rings
const ARROW = new Path2D(
  'M0 0 L0 17.2 L4.1 13.4 L6.9 19.7 L9.7 18.4 L6.9 12.3 L12.3 12.2 Z',
);
function drawPointer(film, t, at, to) {
  const touch = film.screen === 'phone';
  const p = to(at);
  for (const tap of film.taps) {
    const age = t - tap.t;
    if (age < 0 || age > 0.55) continue;
    const k = age / 0.55;
    const q = to(tap);
    g.beginPath();
    g.arc(q.x, q.y, between(10, touch ? 54 : 46, ease(k)), 0, Math.PI * 2);
    g.lineWidth = 5 * (1 - k) + 1;
    g.strokeStyle = `rgba(242,169,59,${1 - k})`;
    g.stroke();
  }
  if (touch) {
    // A fingertip, seen while it moves and taps.
    const near = Math.max(
      ...film.moves.map((m) => (t >= m.t0 - 0.1 ? m.t1 : -9)),
      ...film.taps.map((x) => (t >= x.t ? x.t : -9)),
      -9,
    );
    const seen = clamp(1 - (t - near - 0.35) / 0.3);
    if (seen <= 0) return;
    g.beginPath();
    g.arc(p.x, p.y, 23, 0, Math.PI * 2);
    g.fillStyle = `rgba(36,21,44,${0.32 * seen})`;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = `rgba(255,255,255,${0.9 * seen})`;
    g.stroke();
    return;
  }
  g.save();
  g.translate(p.x, p.y);
  g.scale(1.9, 1.9);
  g.shadowColor = 'rgba(0,0,0,.4)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 3;
  g.fillStyle = '#111';
  g.fill(ARROW);
  g.shadowColor = 'transparent';
  g.lineWidth = 1.5;
  g.strokeStyle = '#fff';
  g.stroke(ARROW);
  g.restore();
}
function drawMarks(film, t, to, k) {
  for (const m of film.marks) {
    const end = m.t1 ?? Infinity;
    const seen = Math.min(
      clamp((t - m.t0 - 0.1) / 0.25),
      clamp((end - t) / 0.2),
    );
    if (seen <= 0) continue;
    const a = to(m);
    const grow = (1 - ease(seen)) * 14;
    g.save();
    g.globalAlpha = seen;
    g.shadowColor = 'rgba(242,169,59,.85)';
    g.shadowBlur = 22;
    g.lineWidth = 5;
    g.strokeStyle = AMBER;
    round(a.x - grow, a.y - grow, m.w * k + grow * 2, m.h * k + grow * 2, 14);
    g.stroke();
    g.restore();
  }
}

// --------------------------------------------------------------- scenes
async function drawScreen(name, t, alpha) {
  const film_ = film.pages[name];
  const shot = lastBy(film_.frames, t) ?? film_.frames[0];
  if (!shot) return;
  const img = await picture(name, shot.file);
  const at = PLACE[film_.screen];
  const whole = { x: 0, y: 0, w: film_.width, h: film_.height };
  const cam = moving(film_.cams, t, whole, (a, b, k) => ({
    x: between(a.x, b.x, k),
    y: between(a.y, b.y, k),
    w: between(a.w, b.w, k),
    h: between(a.h, b.h, k),
  }));
  const px = img.width / film_.width;
  const k = at.w / cam.w;
  const to = (p) => ({
    x: at.x + (p.x - cam.x) * k,
    y: at.y + (p.y - cam.y) * k,
  });

  g.save();
  g.globalAlpha = alpha;
  // Its frame and shadow, then the screen itself, cut to its corners.
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = 50;
  g.shadowOffsetY = 18;
  g.fillStyle = film_.screen === 'phone' ? '#120a16' : SAND;
  const edge = film_.screen === 'phone' ? 13 : 0;
  round(
    at.x - edge,
    at.y - edge,
    at.w + edge * 2,
    at.h + edge * 2,
    at.r + edge,
  );
  g.fill();
  g.shadowColor = 'transparent';
  round(at.x, at.y, at.w, at.h, at.r);
  g.clip();
  g.imageSmoothingQuality = 'high';
  g.drawImage(
    img,
    cam.x * px,
    cam.y * px,
    cam.w * px,
    cam.h * px,
    at.x,
    at.y,
    at.w,
    at.h,
  );
  drawMarks(film_, t, to, k);
  const start = film_.moves[0]?.from ?? { x: -99, y: -99 };
  const p = moving(film_.moves, t, start, (a, b, q) => ({
    x: between(a.x, b.x, q),
    y: between(a.y, b.y, q),
  }));
  if (film_.moves.length && t >= film_.moves[0].t0 - 0.6)
    drawPointer(film_, t, p, to);
  g.restore();
}

function drawWords(screen, tag, t, alpha) {
  const c = film.captions.findLast((x) => x.t0 <= t && t < x.t1 + 0.05);
  const seen = c ? clamp((t - c.t0) / 0.25) * alpha : 0;
  const text = c ? words[c.id] : '';
  g.save();
  if (screen === 'desktop') {
    g.globalAlpha = alpha;
    pill(tag, from(160), 984, { bg: AMBER, ink: INK, size: 20 });
    g.globalAlpha = seen;
    g.textAlign = 'center';
    g.fillStyle = SAND;
    g.font = `600 36px ${FONT}`;
    const l = balanced(text, 1120);
    l.forEach((s, i) =>
      g.fillText(s, W / 2, 1004 + (i - (l.length - 1) / 2) * 48),
    );
  } else {
    g.globalAlpha = alpha;
    pill(tag, from(150), 150, { bg: AMBER, ink: INK, size: 26 });
    g.font = `600 26px ${FONT}`;
    g.textAlign = START;
    g.fillStyle = 'rgba(251,245,234,.72)';
    g.fillText(job.title, from(150), 236);
    g.globalAlpha = seen;
    g.fillStyle = SAND;
    g.font = `650 58px ${FONT}`;
    const l = balanced(text, 960);
    l.forEach((s, i) =>
      g.fillText(s, from(150), 560 + (i - (l.length - 1) / 2) * 78),
    );
  }
  g.restore();
}

function drawCard(card, t) {
  const seen = Math.min(
    card.kind === 'end' ? clamp((t - card.t0) / 0.35) : 1,
    card.kind === 'title' ? clamp((card.t1 - t) / 0.35) : 1,
  );
  if (seen <= 0) return;
  const rise = (from) => ease(clamp((t - card.t0 - from) / 0.6));
  g.save();
  g.globalAlpha = seen;
  g.drawImage(backdrop, 0, 0);
  g.textBaseline = 'middle';
  g.textAlign = START;
  const x = from(170);
  const show = (k, fn) => {
    g.save();
    g.globalAlpha = seen * k;
    g.translate(0, (1 - k) * 26);
    fn();
    g.restore();
  };
  show(rise(0), () => {
    const h = 150;
    const w = (logo.width / logo.height) * h;
    g.drawImage(logo, rtl ? x - w : x, 150, w, h);
    g.font = `600 34px ${FONT}`;
    g.fillStyle = 'rgba(251,245,234,.8)';
    g.fillText(card.series, from(170 + w + 34), 226);
  });
  show(rise(0.12), () => {
    g.font = `700 34px ${FONT}`;
    g.fillStyle = AMBER;
    g.fillText(card.over, x, 440);
    g.font = `800 104px ${FONT}`;
    g.fillStyle = SAND;
    balanced(card.title, 1560).forEach((s, i) =>
      g.fillText(s, x, 540 + i * 116),
    );
  });
  show(rise(0.28), () => {
    g.font = `800 104px ${FONT}`;
    const n = balanced(card.title, 1560).length;
    g.font = `500 44px ${FONT}`;
    g.fillStyle = 'rgba(251,245,234,.88)';
    balanced(card.lead, 1400).forEach((s, i) =>
      g.fillText(s, x, 550 + n * 116 + i * 62),
    );
    g.font = `500 26px ${FONT}`;
    g.fillStyle = 'rgba(251,245,234,.62)';
    g.fillText(card.note, x, 960);
  });
  g.restore();
}

async function draw(t) {
  const card = film.cards.find((c) => t >= c.t0 && t < c.t1);
  g.globalAlpha = 1;
  g.drawImage(backdrop, 0, 0);
  const i = film.scenes.findLastIndex((s) => s.t <= t);
  const scene = film.scenes[Math.max(0, i)];
  if (scene && !(card && card.kind === 'title' && t < card.t1 - 0.4)) {
    const before = i > 0 ? film.scenes[i - 1] : null;
    const k = before ? clamp((t - scene.t) / 0.35) : 1;
    const page = film.pages[scene.page];
    if (before && k < 1) {
      const old = film.pages[before.page];
      await drawScreen(before.page, scene.t, 1 - k);
      if (old.screen !== page.screen)
        drawWords(old.screen, old.tag, scene.t - 0.1, 1 - k);
    }
    await drawScreen(scene.page, t, k);
    drawWords(page.screen, page.tag, t, k);
  }
  if (card) drawCard(card, t);
  // How far along the video is.
  g.fillStyle = 'rgba(251,245,234,.14)';
  g.fillRect(0, H - 6, W, 6);
  g.fillStyle = TERRA;
  g.fillRect(0, H - 6, (W * t) / film.seconds, 6);
}

// ---------------------------------------------------------------- sound
async function sound() {
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(film.seconds * SOUND),
    SOUND,
  );
  for (const a of film.audio) {
    const bytes = await (await fetch(`/voice/${a.id}.wav`)).arrayBuffer();
    const clip = await ctx.decodeAudioData(bytes);
    const top = clip
      .getChannelData(0)
      .reduce((n, v) => Math.max(n, Math.abs(v)), 0);
    const node = ctx.createBufferSource();
    node.buffer = clip;
    const level = ctx.createGain();
    level.gain.value = top > 0 ? 0.8 / top : 1;
    node.connect(level).connect(ctx.destination);
    node.start(a.t);
  }
  return (await ctx.startRendering()).getChannelData(0);
}

const samplesOf = (chunk) => {
  const data = new Uint8Array(chunk.byteLength);
  chunk.copyTo(data);
  return data;
};

async function encodeSound(pcm) {
  const samples = [];
  let description = null;
  const bitrate = 96000;
  const enc = new AudioEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description;
      if (d)
        description = new Uint8Array(
          ArrayBuffer.isView(d)
            ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)
            : d,
        );
      samples.push({ data: samplesOf(chunk), key: true, duration: 1024 });
    },
    error: (e) => {
      throw e;
    },
  });
  enc.configure({
    codec: 'mp4a.40.2',
    sampleRate: SOUND,
    numberOfChannels: 1,
    bitrate,
  });
  const step = SOUND / 2;
  for (let i = 0; i < pcm.length; i += step) {
    const part = pcm.slice(i, i + step);
    const data = new AudioData({
      format: 'f32-planar',
      sampleRate: SOUND,
      numberOfFrames: part.length,
      numberOfChannels: 1,
      timestamp: (i / SOUND) * 1e6,
      data: part,
    });
    enc.encode(data);
    data.close();
  }
  await enc.flush();
  return {
    kind: 'sound',
    scale: SOUND,
    channels: 1,
    bitrate,
    description,
    samples,
  };
}

async function encodeVideo() {
  const samples = [];
  let description = null;
  let colorSpace = null;
  let last = -1;
  let broken = null;
  const enc = new VideoEncoder({
    output: (chunk, meta) => {
      const c = meta?.decoderConfig;
      if (c?.description) {
        description = new Uint8Array(
          ArrayBuffer.isView(c.description)
            ? c.description.buffer.slice(
                c.description.byteOffset,
                c.description.byteOffset + c.description.byteLength,
              )
            : c.description,
        );
        colorSpace = c.colorSpace ?? null;
      }
      if (chunk.timestamp <= last) broken = new Error('Pictures out of order');
      last = chunk.timestamp;
      samples.push({
        data: samplesOf(chunk),
        key: chunk.type === 'key',
        duration: 1000,
      });
    },
    error: (e) => {
      broken = e;
    },
  });
  const config = {
    codec: 'avc1.640028',
    width: W,
    height: H,
    framerate: FPS,
    latencyMode: 'quality',
    avc: { format: 'avc' },
  };
  // The same quality all along, where the computer's encoder can: a bitrate
  // leaves the dark sky in blocks for a second after each cut.
  const even = {
    ...config,
    bitrateMode: 'quantizer',
    hardwareAcceleration: 'prefer-hardware',
  };
  const steady =
    !job.bitrate && (await VideoEncoder.isConfigSupported(even)).supported;
  enc.configure(
    steady
      ? even
      : { ...config, bitrateMode: 'variable', bitrate: job.bitrate || 6e6 },
  );
  const count = Math.round(film.seconds * FPS);
  for (let i = 0; i < count; i++) {
    if (broken) throw broken;
    await draw(i / FPS);
    const frame = new VideoFrame(canvas, {
      timestamp: Math.round((i * 1e6) / FPS),
      duration: Math.round(1e6 / FPS),
    });
    enc.encode(frame, {
      keyFrame: i % (FPS * 4) === 0,
      ...(steady ? { avc: { quantizer: job.quality } } : {}),
    });
    frame.close();
    while (enc.encodeQueueSize > 8)
      await new Promise((r) =>
        enc.addEventListener('dequeue', r, { once: true }),
      );
    if (i % 300 === 0) console.log(`${Math.round((100 * i) / count)}%`);
  }
  await enc.flush();
  if (broken) throw broken;
  return {
    kind: 'video',
    scale: FPS * 1000,
    width: W,
    height: H,
    description,
    colorSpace,
    samples,
  };
}

/** One picture as a PNG: to look at a moment without making the video. */
window.still = async (t) => {
  await draw(t);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  await fetch('/still', { method: 'POST', body: blob });
};
window.make = async () => {
  const pcm = await sound();
  const [video, voice] = await Promise.all([encodeVideo(), encodeSound(pcm)]);
  const file = writeMp4([video, voice]);
  await fetch('/out', { method: 'POST', body: file });
  return {
    bytes: file.length,
    seconds: film.seconds,
    pictures: video.samples.length,
    colour: video.colorSpace && {
      matrix: video.colorSpace.matrix,
      primaries: video.colorSpace.primaries,
      transfer: video.colorSpace.transfer,
      fullRange: video.colorSpace.fullRange,
    },
  };
};
window.ready = true;
