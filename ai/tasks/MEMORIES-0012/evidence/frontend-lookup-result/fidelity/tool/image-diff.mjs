import { decodePng } from './png.mjs';

/** Grid resolution for the coarse region comparison below — chosen to be small enough that real
 * text/anti-aliasing/font-rendering differences between the static-HTML prototype and the Next.js
 * app average out within a block, but large enough that a genuine structural difference (a panel
 * with the wrong width, a canvas that's the wrong size or in the wrong place, a missing region)
 * still shows up as a block of visibly mismatched average color. */
export const GRID_COLUMNS = 24;
export const GRID_ROWS = 16;

/** A block's average RGB must be within this per-channel distance to count as "matching" — loose
 * enough to tolerate genuinely different brand colors/icons inside an otherwise-equivalent region,
 * tight enough that a materially different background/panel color still counts as a mismatch. */
export const CHANNEL_TOLERANCE = 40;

/** Bump whenever the grid, tolerance or scoring below changes, so a recorded matrix `comparison`
 * names exactly which algorithm revision produced its score. */
export const IMAGE_DIFF_VERSION = '1.0.0';

function averageBlockColor(image, blockX, blockY, blockWidth, blockHeight) {
  const { width, height, channels, pixels } = image;
  const startX = Math.floor(blockX * blockWidth);
  const endX = Math.min(width, Math.floor((blockX + 1) * blockWidth));
  const startY = Math.floor(blockY * blockHeight);
  const endY = Math.min(height, Math.floor((blockY + 1) * blockHeight));
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const index = (y * width + x) * channels;
      r += pixels[index];
      g += pixels[index + 1];
      b += pixels[index + 2];
      count += 1;
    }
  }
  if (count === 0) return null;
  return [r / count, g / count, b / count];
}

/**
 * Compares two same-purpose screenshots via a coarse `GRID_COLUMNS`x`GRID_ROWS` grid of averaged
 * block colors instead of a raw per-pixel diff — a raw per-pixel comparison between a static-HTML
 * prototype and a compiled Next.js app is dominated by incidental differences (font hinting,
 * anti-aliasing, exact glyph shapes) that do not represent a real material/layout difference, so it
 * would fail almost every cell regardless of actual fidelity. Block-averaging cancels that noise
 * out while still catching what actually matters for "material parity": a panel of the wrong color
 * or width, a missing region, a canvas that's the wrong size or in the wrong place, a background
 * that never renders. Returns an objective `matchRatio` (fraction of blocks within
 * `CHANNEL_TOLERANCE`) — deterministic and reproducible from a script re-run, not hand-typed.
 */
export function compareScreenshots(referenceBuffer, actualBuffer) {
  const reference = decodePng(referenceBuffer);
  const actual = decodePng(actualBuffer);
  const sameDimensions = reference.width === actual.width && reference.height === actual.height;

  const blockWidthRef = reference.width / GRID_COLUMNS;
  const blockHeightRef = reference.height / GRID_ROWS;
  const blockWidthActual = actual.width / GRID_COLUMNS;
  const blockHeightActual = actual.height / GRID_ROWS;

  let matchedBlocks = 0;
  let comparedBlocks = 0;
  const mismatchedBlocks = [];
  for (let by = 0; by < GRID_ROWS; by += 1) {
    for (let bx = 0; bx < GRID_COLUMNS; bx += 1) {
      const referenceColor = averageBlockColor(reference, bx, by, blockWidthRef, blockHeightRef);
      const actualColor = averageBlockColor(actual, bx, by, blockWidthActual, blockHeightActual);
      if (!referenceColor || !actualColor) continue;
      comparedBlocks += 1;
      const distance = Math.max(
        Math.abs(referenceColor[0] - actualColor[0]),
        Math.abs(referenceColor[1] - actualColor[1]),
        Math.abs(referenceColor[2] - actualColor[2]),
      );
      if (distance <= CHANNEL_TOLERANCE) {
        matchedBlocks += 1;
      } else {
        mismatchedBlocks.push({ column: bx, row: by, distance: Math.round(distance) });
      }
    }
  }

  const matchRatio = comparedBlocks === 0 ? 0 : matchedBlocks / comparedBlocks;
  return {
    sameDimensions,
    referenceSize: { width: reference.width, height: reference.height },
    actualSize: { width: actual.width, height: actual.height },
    gridColumns: GRID_COLUMNS,
    gridRows: GRID_ROWS,
    channelTolerance: CHANNEL_TOLERANCE,
    matchedBlocks,
    comparedBlocks,
    matchRatio: Math.round(matchRatio * 1000) / 1000,
    mismatchedBlockCount: mismatchedBlocks.length,
    // Cap the list so a badly-mismatched pair doesn't bloat the matrix JSON — the count above is
    // still the complete, honest total.
    sampleMismatchedBlocks: mismatchedBlocks.slice(0, 12),
  };
}
