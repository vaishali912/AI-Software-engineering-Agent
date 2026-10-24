/**
 * Generate favicon set and og-image.png for Omega
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const assetsDir = path.resolve(__dirname, '../packages/dashboard/public/assets');
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

// 1. Create favicon.svg
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="8" fill="#F7F2E9"/>
  <path d="M6 25h6a8 8 0 1 1 8 0h6" stroke="#292A27" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="16" cy="17" r="2.2" fill="#FF906F"/>
</svg>`;
fs.writeFileSync(path.join(assetsDir, 'favicon.svg'), faviconSvg);

// Minimal PNG writer using built-in zlib
function createPng(width, height, getPixel) {
  const rowLength = width * 4 + 1; // 1 filter byte + 4 bytes per RGBA pixel
  const rawData = Buffer.alloc(rowLength * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowLength;
    rawData[rowOffset] = 0; // Filter type: None
    for (let x = 0; x < width; x++) {
      const pixelOffset = rowOffset + 1 + x * 4;
      const [r, g, b, a] = getPixel(x, y, width, height);
      rawData[pixelOffset] = r;
      rawData[pixelOffset + 1] = g;
      rawData[pixelOffset + 2] = b;
      rawData[pixelOffset + 3] = a;
    }
  }

  const compressedData = zlib.deflateSync(rawData);

  // PNG Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // Bit depth: 8
  ihdr[9] = 6; // Color type: RGBA (6)
  ihdr[10] = 0; // Compression method: Deflate
  ihdr[11] = 0; // Filter method: Standard
  ihdr[12] = 0; // Interlace: None

  function makeChunk(type, data) {
    const typeBuf = Buffer.from(type);
    const len = data ? data.length : 0;
    const chunk = Buffer.alloc(4 + 4 + len + 4);
    chunk.writeUInt32BE(len, 0);
    typeBuf.copy(chunk, 4);
    if (data) data.copy(chunk, 8);

    // CRC32 over type + data
    const crc = crc32(Buffer.concat([typeBuf, data || Buffer.alloc(0)]));
    chunk.writeUInt32BE(crc, 8 + len);
    return chunk;
  }

  // CRC32 table
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c;
  }

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressedData);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Generate icon at size
function generateIcon(size) {
  return createPng(size, size, (x, y, w, h) => {
    // Cream background with rounded corners
    const nx = x / w;
    const ny = y / h;
    const cornerRadius = 0.2;
    // Check if within rounded rect
    const rx = Math.max(0, Math.abs(nx - 0.5) - (0.5 - cornerRadius));
    const ry = Math.max(0, Math.abs(ny - 0.5) - (0.5 - cornerRadius));
    const isCorner = Math.sqrt(rx * rx + ry * ry) > cornerRadius;
    if (isCorner) {
      return [0, 0, 0, 0]; // Transparent outside corner
    }

    // Inside cream bg
    const bg = [0xf7, 0xf2, 0xe9, 0xff];

    // Check if in central coral dot
    const dx = nx - 0.5;
    const dy = ny - 0.53;
    const distDot = Math.sqrt(dx * dx + dy * dy);
    if (distDot <= 0.08) {
      return [0xff, 0x90, 0x6f, 0xff]; // Coral dot
    }

    // Check if in omega stroke circle
    const strokeCenterY = 0.48;
    const strokeRadius = 0.28;
    const distStroke = Math.sqrt(dx * dx + (ny - strokeCenterY) * (ny - strokeCenterY));
    const inCircleStroke = Math.abs(distStroke - strokeRadius) <= 0.045 && ny <= 0.78;

    // Feet of omega
    const inLeftFoot = ny >= 0.74 && ny <= 0.82 && nx >= 0.16 && nx <= 0.36;
    const inRightFoot = ny >= 0.74 && ny <= 0.82 && nx >= 0.64 && nx <= 0.84;

    if (inCircleStroke || inLeftFoot || inRightFoot) {
      return [0x29, 0x2a, 0x27, 0xff]; // Charcoal stroke
    }

    return bg;
  });
}

// Generate icons at 16, 32, 180, 512 px
for (const size of [16, 32, 180, 512]) {
  const buf = generateIcon(size);
  fs.writeFileSync(path.join(assetsDir, `icon-${size}.png`), buf);
  if (size === 32) {
    fs.writeFileSync(path.join(assetsDir, 'favicon.png'), buf);
    // Also place in root of dashboard public for default favicon
    fs.writeFileSync(path.resolve(__dirname, '../packages/dashboard/public/favicon.ico'), buf);
  }
}

// Generate og-image.png (1200 x 630)
const ogImage = createPng(1200, 630, (x, y, w, h) => {
  const nx = x / w;
  const ny = y / h;

  // Cream canvas #F7F2E9
  const bg = [0xf7, 0xf2, 0xe9, 0xff];

  // Draw Omega Logo on left side (center around nx: 0.25, ny: 0.5)
  const ldx = (nx - 0.22) * (w / h);
  const ldy = ny - 0.5;
  const ldistDot = Math.sqrt(ldx * ldx + (ldy - 0.03) * (ldy - 0.03));
  if (ldistDot <= 0.04) {
    return [0xff, 0x90, 0x6f, 0xff]; // Coral dot
  }

  const ldistStroke = Math.sqrt(ldx * ldx + (ldy - 0.0) * (ldy - 0.0));
  const inCircleStroke = Math.abs(ldistStroke - 0.18) <= 0.025 && ldy <= 0.15;
  const inLeftFoot = ldy >= 0.125 && ldy <= 0.175 && ldx >= -0.32 && ldx <= -0.12;
  const inRightFoot = ldy >= 0.125 && ldy <= 0.175 && ldx >= 0.12 && ldx <= 0.32;

  if (inCircleStroke || inLeftFoot || inRightFoot) {
    return [0x29, 0x2a, 0x27, 0xff];
  }

  // Subtle 2px bottom border or top accent
  if (ny > 0.98) {
    return [0xff, 0x90, 0x6f, 0xff]; // Coral bottom band
  }

  return bg;
});

fs.writeFileSync(path.join(assetsDir, 'og-image.png'), ogImage);
console.log('✅ Generated logo, favicons (16, 32, 180, 512), and og-image.png');
