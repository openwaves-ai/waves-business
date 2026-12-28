#!/usr/bin/env node
// Draws every Waves Business icon from one set of numbers: the Waves "wi" mark,
// unchanged, plus a white "B" badge. Edit the numbers, run it, commit the PNGs.
//
//   node scripts/render-icons.mjs                  write the icons
//   node scripts/render-icons.mjs --preview a.png  also draw a preview sheet
//                    [--waves path/to/waves/icon.png]  (with the Waves icon beside it)
//
// `sharp` comes with Next.js, so nothing extra is installed.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fromWeb = createRequire(resolve(root, 'apps/business-web/package.json'));
const sharp = createRequire(fromWeb.resolve('next/package.json'))('sharp');

const BLUE = '#0A66C2'; // the same field as Waves and `adaptiveIcon.backgroundColor`
const S = 1024;

// The Waves mark on its 1024 square, exactly as in Waves' own icon.
const MARK = 'M262 420C285 640 385 700 450 590C505 495 565 480 600 580C640 695 715 650 772 400';
const STROKE = 88;
const DOT = { x: 790, y: 290, r: 46 };

// The badge, in the same coordinates. It sits below the "i", clear of the mark.
const BADGE = { x: 822, y: 848, r: 182 };
// "B" from Plus Jakarta Sans ExtraBold (OFL, assets/fonts), 1000 units per em, y up.
const B =
  'M66 0V745H381Q497 745 561.5 687.5Q626 630 626 527Q626 493 613.5 461.0Q601 429 573 402Q622 368 639.5 324.5Q657 281 657 232Q657 122 584.0 61.0Q511 0 381 0ZM221 465H392Q428 465 449.5 485.5Q471 506 471 540Q471 574 449.5 594.5Q428 615 392 615H221ZM221 135H399Q446 135 474.0 162.0Q502 189 502 232Q502 276 474.0 303.0Q446 330 399 330H221Z';
const B_BOX = { x: 66, w: 591, h: 745 };
const B_HEIGHT = 1.24; // cap height as a multiple of the badge radius

const k = (BADGE.r * B_HEIGHT) / B_BOX.h;
const B_TRANSFORM =
  `translate(${BADGE.x - (B_BOX.x + B_BOX.w / 2) * k} ${BADGE.y + (B_BOX.h * k) / 2}) ` +
  `scale(${k} ${-k})`;

/** The smallest circle round the whole drawing, by sampling its outline. */
function enclosing() {
  const pts = [];
  const ring = (x, y, r) => {
    for (let a = 0; a < 360; a += 5)
      pts.push([x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180)]);
  };
  const n = MARK.match(/-?\d+/g).map(Number);
  for (let i = 0; i + 7 < n.length; i += 6) {
    const p = n.slice(i, i + 8);
    for (let t = 0; t <= 1; t += 0.02) {
      const u = 1 - t;
      const at = (o) =>
        u ** 3 * p[o] + 3 * u * u * t * p[o + 2] + 3 * u * t * t * p[o + 4] + t ** 3 * p[o + 6];
      ring(at(0), at(1), STROKE / 2);
    }
  }
  ring(DOT.x, DOT.y, DOT.r);
  ring(BADGE.x, BADGE.y, BADGE.r);
  // Walk the centre towards the farthest point; converges to the smallest circle.
  let [cx, cy] = [S / 2, S / 2];
  const far = () =>
    pts.reduce(
      (m, p) => {
        const d = Math.hypot(p[0] - cx, p[1] - cy);
        return d > m.d ? { d, p } : m;
      },
      { d: 0 },
    );
  for (let step = 0.1; step > 1e-5; step *= 0.995) {
    const { p } = far();
    cx += (p[0] - cx) * step;
    cy += (p[1] - cy) * step;
  }
  return { cx, cy, r: far().d };
}
const RING = enclosing();

/** The drawing, scaled so everything fits a centred circle of radius `radius`. */
function art(radius, { mono = false } = {}) {
  const s = radius / RING.r;
  const place = `translate(${S / 2} ${S / 2}) scale(${s}) translate(${-RING.cx} ${-RING.cy})`;
  // On Android's one-colour layer the B is a hole, so it still reads.
  const badge = mono
    ? `<mask id="b" maskUnits="userSpaceOnUse" x="0" y="0" width="${S * 2}" height="${S * 2}">` +
      `<rect width="${S * 2}" height="${S * 2}" fill="#fff"/>` +
      `<path transform="${B_TRANSFORM}" d="${B}" fill="#000"/></mask>` +
      `<circle cx="${BADGE.x}" cy="${BADGE.y}" r="${BADGE.r}" fill="#fff" mask="url(#b)"/>`
    : `<circle cx="${BADGE.x}" cy="${BADGE.y}" r="${BADGE.r}" fill="#fff"/>` +
      `<path transform="${B_TRANSFORM}" d="${B}" fill="${BLUE}"/>`;
  return (
    `<g transform="${place}">` +
    `<path d="${MARK}" fill="none" stroke="#fff" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${DOT.x}" cy="${DOT.y}" r="${DOT.r}" fill="#fff"/>${badge}</g>`
  );
}
const field = (rx = 0) => `<rect width="${S}" height="${S}" rx="${rx}" fill="${BLUE}"/>`;
const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${body}</svg>`;

// Android shows the middle 72 of 108 units and promises only a 66-unit circle.
const SAFE = ((S * 66) / 108 / 2) * 0.96;
const ANDROID = art(SAFE);
const MONO = art(SAFE, { mono: true });
const FULL = art(S * 0.42); // iOS, Play and the web: no crop beyond rounded corners

const png = (markup, size, { opaque = false } = {}) => {
  const image = sharp(Buffer.from(svg(markup)), { density: 144 }).resize(size, size);
  // iOS rejects an icon that even has an alpha channel.
  return (opaque ? image.flatten({ background: BLUE }).removeAlpha() : image)
    .png({ compressionLevel: 9 })
    .toBuffer();
};

const app = 'apps/business/assets/images';
const web = 'apps/business-web';
const files = {
  [`${app}/icon.png`]: await png(field() + FULL, 1024, { opaque: true }),
  [`${app}/android-icon-background.png`]: await png(field(), 1024, { opaque: true }),
  [`${app}/android-icon-foreground.png`]: await png(ANDROID, 1024),
  [`${app}/android-icon-monochrome.png`]: await png(MONO, 1024),
  [`${app}/favicon.png`]: await png(field(224) + FULL, 48),
  'apps/business/store/play-icon-512.png': await png(field() + FULL, 512, { opaque: true }),
  [`${web}/src/app/icon.svg`]: `${svg(field(224) + FULL)}\n`,
  [`${web}/src/app/apple-icon.png`]: await png(field() + FULL, 180, { opaque: true }),
  [`${web}/public/icon-192.png`]: await png(field(224) + FULL, 192),
  [`${web}/public/icon-512.png`]: await png(field(224) + FULL, 512),
  [`${web}/public/icon-maskable-512.png`]: await png(field() + art(S * 0.38), 512, {
    opaque: true,
  }),
};
for (const [file, data] of Object.entries(files)) {
  mkdirSync(dirname(resolve(root, file)), { recursive: true });
  writeFileSync(resolve(root, file), data);
  console.log(file);
}

const { values } = parseArgs({
  options: { preview: { type: 'string' }, waves: { type: 'string' } },
});
if (values.preview) await preview(values.preview, values.waves);

/** Launcher masks, small sizes and light/dark, the way a phone would show them. */
async function preview(out, wavesIcon) {
  const crop = (S * 72) / 108;
  const at = (S - crop) / 2;
  const masks = {
    circle: `<circle cx="${S / 2}" cy="${S / 2}" r="${crop / 2}"/>`,
    squircle: `<rect x="${at}" y="${at}" width="${crop}" height="${crop}" rx="${crop * 0.3}"/>`,
    square: `<rect x="${at}" y="${at}" width="${crop}" height="${crop}" rx="${crop * 0.08}"/>`,
  };
  const masked = (body, shape) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${at} ${at} ${crop} ${crop}" width="${S}" height="${S}">` +
    `<clipPath id="c">${shape}</clipPath><g clip-path="url(#c)">${body}</g></svg>`;
  const rounded = (inner) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">` +
    `<clipPath id="c"><rect width="${S}" height="${S}" rx="224"/></clipPath><g clip-path="url(#c)">${inner}</g></svg>`;

  const rows = [
    ...Object.entries(masks).map(([name, m]) => [`Android ${name}`, masked(field() + ANDROID, m)]),
    ['Themed (one colour)', masked(field().replace(BLUE, '#24405f') + MONO, masks.circle)],
    ['iOS and web', rounded(field() + FULL)],
  ];
  if (wavesIcon) {
    const data = readFileSync(resolve(wavesIcon)).toString('base64');
    rows.push([
      'Waves, to compare',
      rounded(`<image href="data:image/png;base64,${data}" width="${S}" height="${S}"/>`),
    ]);
  }
  const sizes = [48, 96, 192];
  const half = 460;
  const rowH = 216;
  const layers = [];
  for (const [r, [, markup]] of rows.entries()) {
    for (const side of [0, 1]) {
      let x = 150 + side * half + (side ? 60 : 60);
      for (const size of sizes) {
        layers.push({
          input: await sharp(Buffer.from(markup)).resize(size, size).png().toBuffer(),
          left: x,
          top: r * rowH + Math.round((rowH - size) / 2),
        });
        x += size + 20;
      }
    }
  }
  const w = 200 + half * 2;
  const h = rows.length * rowH;
  const labels = rows
    .map(
      ([name], r) =>
        `<text x="12" y="${r * rowH + rowH / 2}" font-family="Arial" font-size="17" fill="#222">${name}</text>`,
    )
    .join('');
  const sheet =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
    `<rect width="${w}" height="${h}" fill="#F4F5F7"/>` +
    `<rect x="${200 + half - 10}" width="${half + 10}" height="${h}" fill="#101418"/>${labels}</svg>`;
  await sharp(Buffer.from(sheet)).composite(layers).png().toFile(out);
  console.log(`preview: ${out}`);
}
