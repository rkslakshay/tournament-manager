/**
 * Cuts Podium's logo files out of the official artwork, `public/brand/podium-original.webp`.
 * Nothing is redrawn: every picture is made of pixels of that file, on a navy tile for the icons.
 * Run with `node scripts/brand-assets.mjs` after the artwork changes.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const SOURCE = "public/brand/podium-original.webp";
const NAVY = "#0d1628";
const GOLD = "#e0a33c";

/** Parts of the 1024 px artwork. */
const LOGO = { left: 110, top: 162, width: 804, height: 778 };
/** Star, wings, cup and top step: everything above the outline under that step. */
const EMBLEM = { left: 110, top: 162, width: 804, height: 491 };
/** The row under the steps where the wordmark begins, and the row above its gold bar. */
const WORDMARK = { left: 225, top: 757, width: 580, height: 124 };
/** Navy outline around the letters, as thick as in the artwork. */
const OUTLINE = 13;

const { data, info } = await sharp(SOURCE)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const artwork = { width: info.width, height: info.height, channels: 4 };
// A faint sparkle left by the drawing tool, apart from the logo. The original file keeps it.
for (let y = 870; y < info.height; y++)
  data.fill(0, (y * info.width + 870) * 4, (y + 1) * info.width * 4);
const cut = (area) => sharp(data, { raw: artwork }).extract(area).png().toBuffer();

/** The gold letters of the wordmark with their own outline, without banner and podium behind it. */
async function wordmark() {
  const { left, top, width, height } = WORDMARK;
  const at = (x, y) => ((y + top) * info.width + x + left) * 4;
  const gold = (x, y) => data[at(x, y) + 3] > 128 && data[at(x, y)] > 110;
  const group = new Int32Array(width * height);
  const groups = [];
  for (let start = 0; start < group.length; start++) {
    if (group[start] || !gold(start % width, Math.floor(start / width))) continue;
    const id = groups.length + 1;
    const found = { size: 0, top: height, bottom: 0 };
    const queue = [start];
    group[start] = id;
    while (queue.length > 0) {
      const p = queue.pop();
      const [x, y] = [p % width, Math.floor(p / width)];
      found.size++;
      found.top = Math.min(found.top, y);
      found.bottom = Math.max(found.bottom, y);
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (group[next] || !gold(nx, ny)) continue;
        group[next] = id;
        queue.push(next);
      }
    }
    groups.push(found);
  }
  // Letters touch neither the steps above them nor the ornaments below.
  const letters = groups.map((g) => g.size > 800 && g.top > 4 && g.bottom < height - 1);
  if (letters.filter(Boolean).length !== 6) throw new Error("Expected the six letters of PODIUM");

  const pad = OUTLINE + 1;
  const out = { width: width + 2 * pad, height: height + 2 * pad, channels: 4 };
  const pixels = Buffer.alloc(out.width * out.height * 4);
  const navy = [13, 22, 40];
  for (let y = 0; y < out.height; y++)
    for (let x = 0; x < out.width; x++) {
      let nearest = Infinity;
      for (let dy = -pad; dy <= pad; dy++)
        for (let dx = -pad; dx <= pad; dx++) {
          const [lx, ly] = [x - pad + dx, y - pad + dy];
          if (lx < 0 || ly < 0 || lx >= width || ly >= height) continue;
          const id = group[ly * width + lx];
          if (id && letters[id - 1]) nearest = Math.min(nearest, Math.hypot(dx, dy));
        }
      const [sx, sy] = [x - pad, y - pad];
      // Up to two pixels out the artwork's own soft edge is kept; beyond that, plain navy.
      const own = nearest <= 2 && sx >= 0 && sy >= 0 && sx < width && sy < height;
      const i = (y * out.width + x) * 4;
      for (let c = 0; c < 3; c++) pixels[i + c] = own ? data[at(sx, sy) + c] : navy[c];
      pixels[i + 3] = Math.round(255 * Math.min(1, Math.max(0, OUTLINE + 0.5 - nearest)));
    }
  fillHoles(pixels, out, navy);
  return sharp(pixels, { raw: out }).trim().png().toBuffer();
}

/** As in the artwork, the insides of P, O and D are navy: fill what the outside cannot reach. */
function fillHoles(pixels, { width, height }, navy) {
  const outside = new Uint8Array(width * height);
  const queue = [0];
  outside[0] = 1;
  while (queue.length > 0) {
    const p = queue.pop();
    const [x, y] = [p % width, Math.floor(p / width)];
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      const next = ny * width + nx;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || outside[next]) continue;
      if (pixels[next * 4 + 3] === 255) continue;
      outside[next] = 1;
      queue.push(next);
    }
  }
  for (let p = 0; p < outside.length; p++)
    if (!outside[p] && pixels[p * 4 + 3] < 255) pixels.set([...navy, 255], p * 4);
}

/** Emblem on the left, wordmark on the right, on a transparent background. */
async function horizontal() {
  const height = 400;
  const emblem = await sharp(await cut(EMBLEM))
    .trim()
    .resize({ height })
    .png()
    .toBuffer();
  const word = await sharp(await wordmark())
    .resize({ height: 208 })
    .png()
    .toBuffer();
  const [e, w] = [await sharp(emblem).metadata(), await sharp(word).metadata()];
  const gap = 28;
  return sharp({
    create: { width: e.width + gap + w.width, height, channels: 4, background: "#0000" },
  })
    .composite([
      { input: emblem, left: 0, top: 0 },
      { input: word, left: e.width + gap, top: 112 },
    ])
    .png()
    .toBuffer();
}

/**
 * The emblem on a navy tile. Small sizes leave out the gold border and the top step, and fill the
 * tile, so that cup, wings and star stay readable. At 16 px only cup and inner wings fit.
 */
async function icon(size, { small = false, square = false } = {}) {
  const big = 1024;
  const area =
    size <= 16
      ? { left: 222, top: 255, width: 580, height: 335 }
      : small
        ? { ...EMBLEM, height: 425 }
        : EMBLEM;
  const emblem = await sharp(await cut(area))
    .resize({ width: small ? 1000 : square ? 780 : 880 })
    .png()
    .toBuffer();
  const { width, height } = await sharp(emblem).metadata();
  const radius = square ? 0 : small ? 170 : 200;
  const border = small || square ? "" : `stroke="${GOLD}" stroke-width="28"`;
  const inset = border ? 14 : 0;
  const tile = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${big}" height="${big}"><rect x="${inset}" y="${inset}" width="${big - 2 * inset}" height="${big - 2 * inset}" rx="${radius}" fill="${NAVY}" ${border}/></svg>`,
  );
  const whole = await sharp(tile)
    .composite([
      {
        input: emblem,
        left: Math.round((big - width) / 2),
        top: Math.round((big - height) / 2),
      },
    ])
    .png()
    .toBuffer();
  return sharp(whole)
    .resize(size, size, { kernel: "lanczos3" })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** An .ico file holding PNG pictures. */
function ico(pictures) {
  const head = Buffer.alloc(6 + 16 * pictures.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pictures.length, 4);
  let offset = head.length;
  pictures.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...pictures.map((p) => p.png)]);
}

await mkdir("public/brand", { recursive: true });
const save = (buffer, path) => sharp(buffer).toFile(path);

const primary = await cut(LOGO);
await save(primary, "public/brand/podium-logo.png");
await sharp(primary).webp({ quality: 90 }).toFile("public/brand/podium-logo.webp");
const wide = await horizontal();
await save(wide, "public/brand/podium-horizontal.png");
await sharp(wide)
  .resize({ height: 160 })
  .webp({ quality: 92 })
  .toFile("public/brand/podium-horizontal.webp");
await save(
  await sharp(await cut(EMBLEM))
    .trim()
    .toBuffer(),
  "public/brand/podium-emblem.png",
);
for (const size of [16, 32, 48, 128, 192, 512])
  await save(await icon(size, { small: size <= 48 }), `public/brand/icon-${size}.png`);
await save(await icon(512, { square: true }), "public/brand/icon-maskable-512.png");
await save(await icon(180, { square: true }), "src/app/apple-icon.png");
await save(await icon(192), "src/app/icon.png");
// The picture shown when a link to the site is shared.
await sharp({ create: { width: 1200, height: 630, channels: 4, background: NAVY } })
  .composite([{ input: await sharp(primary).resize({ height: 540 }).png().toBuffer() }])
  .png({ palette: true })
  .toFile("src/app/opengraph-image.png");
// For link previews of tournaments, whose renderer cannot read WebP.
await sharp(wide)
  .resize({ height: 192 })
  .png({ palette: true })
  .toFile("public/brand/podium-horizontal-small.png");
const favicon = await Promise.all(
  [16, 32, 48].map(async (size) => ({ size, png: await icon(size, { small: true }) })),
);
await writeFile("src/app/favicon.ico", ico(favicon));
