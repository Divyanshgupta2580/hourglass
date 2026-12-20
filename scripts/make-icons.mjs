// Draws the toolbar icon (a cream hourglass on a sage tile) into icons/*.png.
// No dependencies: rasterises with 4x supersampling and writes PNG with zlib.
//   node scripts/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [61, 90, 74];
const FG = [247, 245, 240];
const SS = 4;

// Shape test in unit coordinates (0..1).
function inTile(x, y) {
  const r = 0.22;
  const cx = Math.min(Math.max(x, r), 1 - r);
  const cy = Math.min(Math.max(y, r), 1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function inGlass(x, y) {
  const top = 0.22, bot = 0.78, mid = 0.5, half = 0.2, neck = 0.035, cap = 0.045;
  if (y < top - cap || y > bot + cap) return false;
  if (y < top || y > bot) return Math.abs(x - 0.5) <= half + 0.05; // caps
  const t = Math.abs(y - mid) / (mid - top); // 0 at neck, 1 at caps
  const w = neck + (half - neck) * t;
  const outer = Math.abs(x - 0.5) <= w;
  const inner = Math.abs(x - 0.5) <= w - 0.045;
  // Sand: the lower bulb is filled up to a level, the upper is hollow.
  const sand = y > 0.62;
  return outer && (!inner || sand);
}

function png(size) {
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = [0];
    for (let px = 0; px < size; px++) {
      let tile = 0, glass = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          if (inTile(x, y)) {
            tile++;
            if (inGlass(x, y)) glass++;
          }
        }
      const n = SS * SS;
      const g = tile ? glass / tile : 0;
      for (let c = 0; c < 3; c++) row.push(Math.round(BG[c] * (1 - g) + FG[c] * g));
      row.push(Math.round((tile / n) * 255));
    }
    rows.push(Buffer.from(row));
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../icons/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const size of [16, 32, 48, 128]) writeFileSync(new URL(`${size}.png`, out), png(size));
console.log('icons written');
