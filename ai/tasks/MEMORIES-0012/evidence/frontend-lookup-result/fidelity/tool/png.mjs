import { inflateSync } from 'node:zlib';

/**
 * Minimal PNG decoder for exactly what Chrome's `Page.captureScreenshot({format:'png'})` produces:
 * 8-bit depth, color type 2 (RGB) or 6 (RGBA), filter method 0, non-interlaced. No dependency on
 * an image-processing package (none is available in this workspace) — just `node:zlib`'s built-in
 * `inflateSync` plus a hand-rolled chunk reader and PNG's standard per-scanline unfilter (see the
 * PNG spec §9, "Filter Algorithms").  Deliberately does not support interlacing, palettes, or bit
 * depths other than 8 — Chrome screenshots never use them, so a decode failure here is itself a
 * useful signal that the capture pipeline changed in an unexpected way.
 */
export function decodePng(buffer) {
  const signature = buffer.subarray(0, 8);
  const expected = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!signature.equals(expected)) throw new Error('Not a PNG file (bad signature)');

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const data = buffer.subarray(dataStart, dataStart + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data.readUInt8(8);
      colorType = data.readUInt8(9);
      interlace = data.readUInt8(12);
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset = dataStart + length + 4; // skip CRC
  }

  if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth: ${bitDepth}`);
  if (interlace !== 0) throw new Error('Unsupported interlaced PNG');
  const channels = { 2: 3, 6: 4, 0: 1 }[colorType];
  if (!channels) throw new Error(`Unsupported PNG color type: ${colorType}`);

  const raw = inflateSync(Buffer.concat(idatChunks));
  const stride = width * channels;
  const pixels = new Uint8ClampedArray(width * height * channels);
  let rawOffset = 0;
  let previousRowStart = -1;
  for (let y = 0; y < height; y += 1) {
    const filterType = raw[rawOffset];
    rawOffset += 1;
    const rowStart = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const rawByte = raw[rawOffset + x];
      const a = x >= channels ? pixels[rowStart + x - channels] : 0;
      const b = previousRowStart >= 0 ? pixels[previousRowStart + x] : 0;
      const c = previousRowStart >= 0 && x >= channels ? pixels[previousRowStart + x - channels] : 0;
      let value;
      switch (filterType) {
        case 0:
          value = rawByte;
          break;
        case 1:
          value = rawByte + a;
          break;
        case 2:
          value = rawByte + b;
          break;
        case 3:
          value = rawByte + Math.floor((a + b) / 2);
          break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          const predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          value = rawByte + predictor;
          break;
        }
        default:
          throw new Error(`Unsupported PNG filter type: ${filterType}`);
      }
      pixels[rowStart + x] = value & 0xff;
    }
    rawOffset += stride;
    previousRowStart = rowStart;
  }

  return { width, height, channels, pixels };
}
