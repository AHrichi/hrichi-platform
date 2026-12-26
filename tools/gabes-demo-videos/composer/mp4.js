// Writes an MP4 from what the browser's own encoders give: one H.264 track,
// one AAC track, the index first so it plays while it downloads. Only what
// these videos need (ISO/IEC 14496-12 and -14): a fixed frame rate, no
// B-frames.

const text = (s) => [...s].map((c) => c.charCodeAt(0));
const u8 = (...n) => n;
const u16 = (...n) => n.flatMap((v) => [(v >>> 8) & 255, v & 255]);
const u32 = (...n) =>
  n.flatMap((v) => [
    (v >>> 24) & 255,
    (v >>> 16) & 255,
    (v >>> 8) & 255,
    v & 255,
  ]);

function join(parts) {
  const size = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const box = (type, ...parts) => {
  const body = join(parts.map((p) => Uint8Array.from(p)));
  return join([
    Uint8Array.from([...u32(body.length + 8), ...text(type)]),
    body,
  ]);
};
const full = (type, version, flags, ...parts) =>
  box(type, u32((version << 24) | flags), ...parts);

const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
const MOVIE_SCALE = 1000;

/** Runs of the same number, as the time-to-sample table wants them. */
function runs(values) {
  const out = [];
  for (const v of values) {
    const last = out.at(-1);
    if (last && last[1] === v) last[0]++;
    else out.push([1, v]);
  }
  return out;
}

/** Colour, as the encoder says it wrote it (ISO/IEC 23091-2 numbers). */
function colr(c) {
  if (!c?.matrix) return new Uint8Array();
  const primaries = { bt709: 1, bt470bg: 5, smpte170m: 6 }[c.primaries] ?? 1;
  const transfer =
    { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }[c.transfer] ?? 1;
  const matrix = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }[c.matrix] ?? 1;
  return box(
    'colr',
    text('nclx'),
    u16(primaries, transfer, matrix),
    u8(c.fullRange ? 0x80 : 0),
  );
}

/** An MPEG-4 descriptor, its length in the long form. */
const descriptor = (tag, ...parts) => {
  const body = parts.flat();
  const n = body.length;
  return [
    tag,
    0x80 | ((n >> 21) & 127),
    0x80 | ((n >> 14) & 127),
    0x80 | ((n >> 7) & 127),
    n & 127,
    ...body,
  ];
};

function sampleEntry(track) {
  if (track.kind === 'video') {
    return box(
      'avc1',
      u32(0),
      u16(0, 1, 0, 0),
      u32(0, 0, 0),
      u16(track.width, track.height),
      u32(0x480000, 0x480000, 0),
      u16(1),
      new Array(32).fill(0),
      u16(24, 0xffff),
      box('avcC', track.description),
      colr(track.colorSpace),
    );
  }
  const config = [...track.description];
  return box(
    'mp4a',
    u32(0),
    u16(0, 1),
    u32(0, 0),
    u16(track.channels, 16, 0, 0),
    u32(track.scale * 65536),
    full(
      'esds',
      0,
      0,
      descriptor(
        3,
        u16(1),
        u8(0),
        descriptor(
          4,
          u8(0x40, 0x15, 0, 0, 0),
          u32(track.bitrate, track.bitrate),
          descriptor(5, config),
        ),
        descriptor(6, u8(2)),
      ),
    ),
  );
}

function trak(track, id, offsets) {
  const { samples, scale } = track;
  const duration = samples.reduce((n, s) => n + s.duration, 0);
  const long = Math.round((duration / scale) * MOVIE_SCALE);
  const video = track.kind === 'video';
  const times = runs(samples.map((s) => s.duration));
  const perChunk = [];
  track.chunks.forEach((c, i) => {
    if (perChunk.at(-1)?.[1] !== c.length) perChunk.push([i + 1, c.length]);
  });
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));
  return box(
    'trak',
    full(
      'tkhd',
      0,
      3,
      u32(0, 0, id, 0, long, 0, 0),
      u16(0, 0, video ? 0 : 0x100, 0),
      MATRIX,
      u32(video ? track.width * 65536 : 0, video ? track.height * 65536 : 0),
    ),
    box(
      'mdia',
      full('mdhd', 0, 0, u32(0, 0, scale, duration), u16(0x55c4, 0)),
      full(
        'hdlr',
        0,
        0,
        u32(0),
        text(video ? 'vide' : 'soun'),
        u32(0, 0, 0),
        text(video ? 'Video' : 'Sound'),
        u8(0),
      ),
      box(
        'minf',
        video
          ? full('vmhd', 0, 1, u16(0, 0, 0, 0))
          : full('smhd', 0, 0, u32(0)),
        box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        box(
          'stbl',
          full('stsd', 0, 0, u32(1), sampleEntry(track)),
          full(
            'stts',
            0,
            0,
            u32(times.length),
            times.flatMap((r) => u32(...r)),
          ),
          ...(video
            ? [full('stss', 0, 0, u32(keys.length), u32(...keys))]
            : []),
          full(
            'stsc',
            0,
            0,
            u32(perChunk.length),
            perChunk.flatMap(([first, n]) => u32(first, n, 1)),
          ),
          full(
            'stsz',
            0,
            0,
            u32(0, samples.length),
            samples.flatMap((s) => u32(s.data.length)),
          ),
          full('stco', 0, 0, u32(offsets.length), u32(...offsets)),
        ),
      ),
    ),
  );
}

/**
 * @param tracks { kind, scale, description, samples: { data, key, duration }[] }
 *   durations are in the track's own `scale`
 */
export function writeMp4(tracks) {
  // One second of each track after the other, so a player reads forward.
  for (const t of tracks) {
    t.chunks = [];
    let time = 0;
    for (const s of t.samples) {
      const second = Math.floor(time / t.scale);
      (t.chunks[second] ??= []).push(s);
      time += s.duration;
    }
    t.chunks = t.chunks.filter(Boolean);
  }
  const order = [];
  const most = Math.max(...tracks.map((t) => t.chunks.length));
  for (let i = 0; i < most; i++) {
    for (const t of tracks) if (t.chunks[i]) order.push([t, t.chunks[i]]);
  }
  const ftyp = box('ftyp', text('isom'), u32(0x200), text('isomiso2avc1mp41'));
  const long = Math.max(
    ...tracks.map(
      (t) => t.samples.reduce((n, s) => n + s.duration, 0) / t.scale,
    ),
  );
  const moov = (start) => {
    const offsets = new Map(tracks.map((t) => [t, []]));
    let at = start;
    for (const [t, chunk] of order) {
      offsets.get(t).push(at);
      at += chunk.reduce((n, s) => n + s.data.length, 0);
    }
    return box(
      'moov',
      full(
        'mvhd',
        0,
        0,
        u32(0, 0, MOVIE_SCALE, Math.round(long * MOVIE_SCALE), 0x10000),
        u16(0x100, 0),
        u32(0, 0),
        MATRIX,
        u32(0, 0, 0, 0, 0, 0, tracks.length + 1),
      ),
      ...tracks.map((t, i) => trak(t, i + 1, offsets.get(t))),
    );
  };
  // Its size doesn't depend on where the data starts.
  const start = ftyp.length + moov(0).length + 8;
  const data = join(order.flatMap(([, chunk]) => chunk.map((s) => s.data)));
  return join([
    ftyp,
    moov(start),
    Uint8Array.from([...u32(data.length + 8), ...text('mdat')]),
    data,
  ]);
}
