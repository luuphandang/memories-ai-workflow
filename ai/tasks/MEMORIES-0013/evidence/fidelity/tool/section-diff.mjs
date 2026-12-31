/*
 * Compares two section screenshots on a grid of averaged colours. A raw pixel diff between a static
 * prototype and the app only measures glyph rasterisation, so cells are averaged first.
 *
 * score = share of cells whose average colour differs by more than the tolerance on any channel
 * (0 = same layout and colours, 1 = nothing matches).
 *
 * SURFACES is for areas made of cards and images. Its tolerance is below the distance between the
 * page's own surfaces (page #F7F1E7, card #FFFDFC, frame #EFE2CF: 21 to 45), so a missing card or
 * image frame is a mismatch. TEXT is for areas that hold only a few lines of text: in small cells
 * they hardly differ from a blank area, so cells are larger and the tolerance is lower.
 */
import { decodePng } from './png.mjs';

export const VERSION = '1.1.0';
export const SURFACES = { name: 'surfaces', columns: 24, rows: 16, tolerance: 12 };
export const TEXT = { name: 'text', columns: 6, rows: 4, tolerance: 8 };

export function grid(buffer, profile) {
  const { columns, rows } = profile;
  const { width, height, channels, pixels } = decodePng(buffer);
  const sums = new Float64Array(columns * rows * 4);
  for (let y = 0; y < height; y += 1) {
    const row = Math.floor((y * rows) / height);
    for (let x = 0; x < width; x += 1) {
      const cell = (row * columns + Math.floor((x * columns) / width)) * 4;
      const at = (y * width + x) * channels;
      for (let c = 0; c < 3; c += 1) sums[cell + c] += pixels[at + c];
      sums[cell + 3] += 1;
    }
  }
  const cells = [];
  for (let i = 0; i < sums.length; i += 4) {
    cells.push([0, 1, 2].map((c) => sums[i + c] / sums[i + 3]));
  }
  return { profile, height, cells, background: [...pixels.slice(0, 3)] };
}

const distance = (a, b) => Math.max(...a.map((value, c) => Math.abs(value - b[c])));

export function score(a, b) {
  const mismatched = a.cells.filter((cell, i) => distance(cell, b.cells[i]) > a.profile.tolerance);
  return Math.round((mismatched.length / a.cells.length) * 1000) / 1000;
}

/** Negative control: the same section with its content missing, i.e. only its background colour. */
export function blank(section) {
  return { ...section, cells: section.cells.map(() => section.background) };
}
