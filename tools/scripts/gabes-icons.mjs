// Generates every icon of the two Gabès Adventure apps from the park's own
// logo (libs/products/gabes/site-ui/src/brand/gabes-adventure-logo.png), so
// the tab icon, the installed app's icon and the notices' icon can't drift
// apart from it. Run it after changing the logo.
//
// The file names carry a version: an installed app looks for a new icon by
// its address in the manifest, so changed pictures at the same address can
// stay unseen for good. Raise VERSION with each new drawing.
//
// Usage: node tools/scripts/gabes-icons.mjs
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const VERSION = 'v2';
/** The logo's paper: light enough for its brown palms on any home screen. */
const PAPER = '#fff8ec';
const LOGO = 'libs/products/gabes/site-ui/src/brand/gabes-adventure-logo.png';
const OPS = 'apps/products/gabes/ops/public';
const SITE = 'apps/products/gabes/site/public';

const logo = `data:image/png;base64,${readFileSync(LOGO).toString('base64')}`;
const browser = await chromium.launch();
const page = await browser.newPage();

/**
 * The logo on a square, as PNG bytes. `fit` is how far its outermost drop
 * of ink reaches from the centre, as a share of half the side: the logo is
 * centred on the smallest circle around it, so a round mask cuts nothing.
 * `paper`: none, a rounded tile, or the whole square (the phone cuts it).
 * `ink`: the drawing in one flat colour, for Android's status bar.
 */
async function draw({ size, fit, paper = 'none', ink = false }) {
  const url = await page.evaluate(
    async ({ logo, size, fit, paper, ink, PAPER }) => {
      const img = new Image();
      img.src = logo;
      await img.decode();
      const canvas = (w, h) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return [c, c.getContext('2d')];
      };
      const [source, s] = canvas(img.width, img.height);
      s.drawImage(img, 0, 0);
      const data = s.getImageData(0, 0, img.width, img.height);
      const edge = [];
      for (let y = 0; y < img.height; y++) {
        let first = -1;
        let last = -1;
        for (let x = 0; x < img.width; x++) {
          const i = (y * img.width + x) * 4;
          const [r, g, b, a] = data.data.slice(i, i + 4);
          if (ink) {
            // The palms, the roof and the riders: the dark drawing only.
            const dark = 1 - Math.max(r, g, b) / 255;
            data.data[i] = data.data[i + 1] = data.data[i + 2] = 255;
            data.data[i + 3] = a * Math.min(1, Math.max(0, (dark - 0.35) * 4));
          }
          if (a > 40) {
            if (first < 0) first = x;
            last = x;
          }
        }
        if (first >= 0) edge.push([first, y], [last, y]);
      }
      if (ink) s.putImageData(data, 0, 0);
      // The smallest circle around the drawing, near enough: walk towards
      // the farthest point in ever shorter steps.
      let cx = img.width / 2;
      let cy = img.height / 2;
      let radius = 0;
      for (let k = 0; k < 4000; k++) {
        let far = edge[0];
        radius = 0;
        for (const p of edge) {
          const d = Math.hypot(p[0] - cx, p[1] - cy);
          if (d > radius) [radius, far] = [d, p];
        }
        cx += (far[0] - cx) / (k + 2);
        cy += (far[1] - cy) / (k + 2);
      }
      const [out, o] = canvas(size, size);
      if (paper !== 'none') {
        o.fillStyle = PAPER;
        o.beginPath();
        o.roundRect(0, 0, size, size, paper === 'tile' ? size * 0.22 : 0);
        o.fill();
      }
      const scale = ((size / 2) * fit) / radius;
      o.imageSmoothingQuality = 'high';
      // Halving first keeps the riders' thin rope at small sizes.
      let step = source;
      let shrink = 1;
      while (scale * shrink < 0.5) {
        const [half, h] = canvas(step.width / 2, step.height / 2);
        h.imageSmoothingQuality = 'high';
        h.drawImage(step, 0, 0, half.width, half.height);
        step = half;
        shrink *= 2;
      }
      o.drawImage(
        step,
        size / 2 - cx * scale,
        size / 2 - cy * scale,
        img.width * scale,
        img.height * scale,
      );
      return out.toDataURL('image/png');
    },
    { logo, size, fit, paper, ink, PAPER },
  );
  return Buffer.from(url.split(',')[1], 'base64');
}

/** An .ico that embeds PNGs (every current browser and Windows read it). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

try {
  const tile = (size) => draw({ size, fit: 0.94, paper: 'tile' });
  const sizes = [];
  for (const size of [16, 32, 48]) sizes.push({ size, data: await tile(size) });
  const favicon = ico(sizes);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <title>Gabès Adventure</title>
  <image width="128" height="128" href="data:image/png;base64,${(await tile(128)).toString('base64')}" />
</svg>
`;
  const apple = await draw({ size: 180, fit: 0.88, paper: 'square' });
  const icons = {
    [`icon-192x192-${VERSION}.png`]: await tile(192),
    [`icon-512x512-${VERSION}.png`]: await tile(512),
    // Android may cut the icon to a circle 80% wide: all of the logo fits.
    [`maskable-512x512-${VERSION}.png`]: await draw({
      size: 512,
      fit: 0.8,
      paper: 'square',
    }),
    [`apple-touch-icon-${VERSION}.png`]: apple,
    // Android's status bar shows a notice's badge by its shape alone.
    [`badge-96x96-${VERSION}.png`]: await draw({ size: 96, fit: 1, ink: true }),
  };
  for (const [dir, files] of [
    [OPS, icons],
    [SITE, { [`apple-touch-icon-${VERSION}.png`]: apple }],
  ]) {
    writeFileSync(join(dir, 'favicon.svg'), svg);
    writeFileSync(join(dir, 'favicon.ico'), favicon);
    const folder = join(dir, 'icons');
    mkdirSync(folder, { recursive: true });
    for (const old of readdirSync(folder)) rmSync(join(folder, old));
    for (const [name, data] of Object.entries(files)) {
      writeFileSync(join(folder, name), data);
    }
  }
  console.log(`Icons ${VERSION} written to ${OPS} and ${SITE}`);
} finally {
  await browser.close();
}
