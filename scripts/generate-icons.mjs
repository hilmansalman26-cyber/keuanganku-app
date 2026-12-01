import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const outDir = path.resolve("public");
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  return Math.hypot(px - projX, py - projY);
}

function renderIcon(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const pad = size * 0.08;
  const rCorner = size * 0.24;
  const stroke = size * 0.105;

  // Koordinat huruf K modern
  const stemX = size * 0.31;
  const topY = size * 0.25;
  const botY = size * 0.75;
  const midY = size * 0.5;
  const armTipX = size * 0.71;
  const dotX = size * 0.72;
  const dotY = size * 0.5;
  const dotR = size * 0.052;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0

    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;

      // Gradien hijau sage lembut di latar
      const gradT = (x + y) / (size * 2);
      const bgR = Math.round(115 - gradT * 26);
      const bgG = Math.round(150 - gradT * 30);
      const bgB = Math.round(122 - gradT * 24);

      // Jarak ke garis vertikal kiri K
      const dStem = distToSegment(x, y, stemX, topY, stemX, botY);
      // Jarak ke lengan atas K
      const dUpper = distToSegment(x, y, stemX + size * 0.02, midY, armTipX, topY);
      // Jarak ke lengan bawah K
      const dLower = distToSegment(x, y, stemX + size * 0.02, midY, armTipX, botY);
      // Jarak ke titik aksen kanan K
      const dDot = Math.hypot(x - dotX, y - dotY);

      const onK =
        dStem <= stroke * 0.5 ||
        dUpper <= stroke * 0.46 ||
        dLower <= stroke * 0.46;

      if (onK) {
        raw[idx] = 255;
        raw[idx + 1] = 255;
        raw[idx + 2] = 255;
        raw[idx + 3] = 255;
      } else if (dDot <= dotR) {
        raw[idx] = 226;
        raw[idx + 1] = 240;
        raw[idx + 2] = 230;
        raw[idx + 3] = 255;
      } else {
        // Sudut membulat ringan di tepi ikon
        const dx = Math.max(pad - x, 0, x - (size - pad));
        const dy = Math.max(pad - y, 0, y - (size - pad));
        const outside = Math.hypot(dx, dy);
        if (x < pad || x > size - pad || y < pad || y > size - pad) {
          if (outside > rCorner) {
            raw[idx] = bgR;
            raw[idx + 1] = bgG;
            raw[idx + 2] = bgB;
            raw[idx + 3] = 0;
            continue;
          }
        }
        raw[idx] = bgR;
        raw[idx + 1] = bgG;
        raw[idx + 2] = bgB;
        raw[idx + 3] = 255;
      }
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(outDir, "icon-192.png"), renderIcon(192));
fs.writeFileSync(path.join(outDir, "icon-512.png"), renderIcon(512));
console.log("Berhasil membuat public/icon-192.png dan public/icon-512.png");