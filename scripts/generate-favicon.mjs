// Regenerates app/favicon.ico from the same geometry as app/icon.svg, for
// browsers that do not use SVG favicons. Run: node scripts/generate-favicon.mjs
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const INK = [10, 10, 10];
const GREEN = [34, 197, 94];
// Painted back to front on a 64x64 grid: [x, y, width, height, radius, colour].
const SHAPES = [
  [0, 0, 64, 64, 12, INK],
  [17, 11, 30, 42, 5, GREEN],
  [25, 29, 14, 24, 2, INK],
];
const SAMPLES = 4;

function inside(px, py, [x, y, w, h, r]) {
  if (px < x || px > x + w || py < y || py > y + h) return false;
  const dx = Math.max(x + r - px, 0, px - (x + w - r));
  const dy = Math.max(y + r - py, 0, py - (y + h - r));
  return dx * dx + dy * dy <= r * r;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size) {
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let i = 0; i < SAMPLES * SAMPLES; i++) {
        const px = ((x + ((i % SAMPLES) + 0.5) / SAMPLES) * 64) / size;
        const py = ((y + (Math.floor(i / SAMPLES) + 0.5) / SAMPLES) * 64) / size;
        const shape = SHAPES.findLast((s) => inside(px, py, s));
        if (!shape) continue;
        hits++;
        shape[5].forEach((c, k) => (sum[k] += c));
      }
      const at = y * (size * 4 + 1) + 1 + x * 4;
      sum.forEach((c, k) => (rows[at + k] = hits ? Math.round(c / hits) : 0));
      rows[at + 3] = Math.round((255 * hits) / (SAMPLES * SAMPLES));
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const sizes = [16, 32, 48];
const images = sizes.map(png);
const directory = Buffer.alloc(6 + 16 * sizes.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  directory.set([size, size, 0, 0], at);
  directory.writeUInt16LE(1, at + 4);
  directory.writeUInt16LE(32, at + 6);
  directory.writeUInt32LE(images[i].length, at + 8);
  directory.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
writeFileSync(new URL("../app/favicon.ico", import.meta.url), Buffer.concat([directory, ...images]));
