import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const buildDir = path.join(process.cwd(), 'build');
fs.mkdirSync(buildDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#142321"/>
      <stop offset="100%" stop-color="#0D1615"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#80CBC4"/>
      <stop offset="100%" stop-color="#4DB6AC"/>
    </linearGradient>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#bg)"/>
  <rect x="24" y="24" width="464" height="464" rx="112" fill="none" stroke="#80CBC4" stroke-opacity="0.22" stroke-width="4"/>
  <rect x="116" y="132" width="280" height="248" rx="44" fill="#1D2E2C" stroke="#80CBC4" stroke-opacity="0.35" stroke-width="6"/>
  <path d="M174 218 L224 256 L174 294" fill="none" stroke="url(#accent)" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="252" y1="294" x2="338" y2="294" stroke="#B2DFDB" stroke-width="22" stroke-linecap="round"/>
  <circle cx="330" cy="186" r="14" fill="#80CBC4"/>
</svg>
`;
fs.writeFileSync(path.join(buildDir, 'icon.svg'), svg, 'utf8');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function roundedRectSdf(px, py, x, y, w, h, r) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const hx = w / 2 - r;
  const hy = h / 2 - r;
  const qx = Math.abs(px - cx) - hx;
  const qy = Math.abs(py - cy) - hy;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function blend(dst, r, g, b, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  dst[0] = dst[0] * (1 - a) + r * a;
  dst[1] = dst[1] * (1 - a) + g * a;
  dst[2] = dst[2] * (1 - a) + b * a;
  dst[3] = 255 * (1 - (1 - dst[3] / 255) * (1 - a));
}

function renderIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = size / 512;
  const aa = 1.25 / scale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / scale;
      const py = (y + 0.5) / scale;
      const pixel = [0, 0, 0, 0];

      const outer = roundedRectSdf(px, py, 24, 24, 464, 464, 112);
      if (outer < aa) {
        const alpha = Math.max(0, Math.min(1, (aa - outer) / (2 * aa)));
        const t = (px + py) / 1024;
        const bgR = 20 * (1 - t) + 13 * t;
        const bgG = 35 * (1 - t) + 22 * t;
        const bgB = 33 * (1 - t) + 21 * t;
        blend(pixel, bgR, bgG, bgB, alpha);

        if (Math.abs(outer) < 3.5) {
          const borderAlpha = Math.max(0, 1 - Math.abs(outer) / 3.5) * 0.24 * alpha;
          blend(pixel, 128, 203, 196, borderAlpha);
        }
      }

      const inner = roundedRectSdf(px, py, 116, 132, 280, 248, 44);
      if (inner < aa) {
        const a = Math.max(0, Math.min(1, (aa - inner) / (2 * aa)));
        blend(pixel, 29, 46, 44, a);
        if (Math.abs(inner) < 4) {
          const ba = Math.max(0, 1 - Math.abs(inner) / 4) * 0.36;
          blend(pixel, 128, 203, 196, ba);
        }
      }

      const d1 = distToSegment(px, py, 174, 218, 224, 256);
      const d2 = distToSegment(px, py, 224, 256, 174, 294);
      const dChevron = Math.min(d1, d2) - 12;
      if (dChevron < aa) {
        const a = Math.max(0, Math.min(1, (aa - dChevron) / (2 * aa)));
        blend(pixel, 128, 203, 196, a);
      }

      const dLine = distToSegment(px, py, 252, 294, 338, 294) - 11;
      if (dLine < aa) {
        const a = Math.max(0, Math.min(1, (aa - dLine) / (2 * aa)));
        blend(pixel, 178, 223, 219, a);
      }

      const dDot = Math.hypot(px - 330, py - 186) - 14;
      if (dDot < aa) {
        const a = Math.max(0, Math.min(1, (aa - dDot) / (2 * aa)));
        blend(pixel, 128, 203, 196, a);
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(pixel[0]);
      buf[idx + 1] = Math.round(pixel[1]);
      buf[idx + 2] = Math.round(pixel[2]);
      buf[idx + 3] = Math.round(pixel[3]);
    }
  }
  return buf;
}

function encodePng(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // filter none
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function encodeIco(pngBuffersWithSizes) {
  const count = pngBuffersWithSizes.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of pngBuffersWithSizes) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirEntries, ...pngBuffersWithSizes.map((x) => x.png)]);
}

const png512 = encodePng(512, renderIconRgba(512));
fs.writeFileSync(path.join(buildDir, 'icon.png'), png512);

const icoSizes = [16, 32, 48, 64, 128, 256];
const icoEntries = icoSizes.map((size) => ({
  size,
  png: encodePng(size, renderIconRgba(size))
}));
fs.writeFileSync(path.join(buildDir, 'icon.ico'), encodeIco(icoEntries));

console.log('Generated build/icon.svg, build/icon.png, build/icon.ico');
