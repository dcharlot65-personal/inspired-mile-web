/**
 * Canonical `6×6 CF-TAG` Optical Fiducial Codec, Bradley-Roth Vision Detector,
 * Synthetic Paper Card Renderer, and `/theatre` `IMP1` Plinth Optical Scanner.
 *
 * Matches `inspiredmile.com/card` (`src/scripts/card.ts` lines 267–612) bit-for-bit.
 * Runs 100% locally in browser memory with zero network requests.
 */
import type { Imp1PlinthController, Imp1Rotation, Imp1Square } from './imp1-plinth';

export type CfRotationDeg = 0 | 90 | 180 | 270;

export const CF_PIECES: ReadonlyArray<readonly [piece: string, codename: string, slug: string]> = [
  ['Pawn', 'Vanguard', 'pawn'],
  ['Knight', 'Chevalye', 'knight'],
  ['King', 'Anperè', 'king'],
  ['Rook', 'Citadelle', 'rook'],
  ['Queen', 'Ezili', 'queen'],
  ['Bishop', 'Manbo', 'bishop'],
];

export const CF_STANCE_NAMES: Readonly<Record<CfRotationDeg, string>> = {
  0: '0° · Standard Guard',
  90: '90° · Sidestep Flank',
  180: '180° · Loa-Forge Reversal',
  270: '270° · Royal Parry',
};

const CFTAG_WAYSONG_WS1 = 'WS1-ARkgAGQNXAAwDCooHk5BOmQ4KEE';

export interface DecodedCfTag {
  team: 0 | 1;
  teamLabel: string;
  pieceKind: number;
  piece: string;
  codename: string;
  slug: string;
  cardSlot: number;
  rotationDeg: CfRotationDeg;
  stanceLabel: string;
  checksum: number;
  checksumOk: boolean;
}

export interface CfTagImageDetection extends DecodedCfTag {
  bbox: { x: number; y: number; width: number; height: number };
}

export interface RenderSyntheticCfTagOpts {
  team: 0 | 1;
  pieceKind: number;
  cardSlot: number;
  rotationDeg: CfRotationDeg;
  label?: string;
}

export function computeCfTagChecksum(team: number, pieceKind: number, cardSlot: number): number {
  return (((team & 1) * 7) ^ ((pieceKind & 7) * 3) ^ (cardSlot & 15) ^ 0xb) & 0xf;
}

/**
 * Encode the canonical `6×6` `CF-TAG` binary matrix (`1` = `#05060a`, `0` = `#ffffff`):
 * - Outer border (`ix == 0 || ix == 5 || iy == 0 || iy == 5`): all 20 cells are `1`.
 * - Inner `4×4` payload (`k = (iy - 1) * 4 + (ix - 1)` in `0..15`):
 *   - `k = 0`: `1`, `k = 3, 12, 15`: `0` (unique top-left black orientation finder corner)
 *   - `k = 1`: `team` (`0` = Blue / House Citadelle, `1` = Red / House Loa-Forge)
 *   - `k = 2, 4, 5`: `piece_kind` (`3` bits MSB->LSB, `0..5`)
 *   - `k = 6, 7, 8, 9`: `card_slot` (`4` bits MSB->LSB, `0..15`)
 *   - `k = 10, 11, 13, 14`: `checksum` (`4` bits MSB->LSB)
 */
export function encodeCfTag(team: 0 | 1 | number, pieceKind: number, cardSlot: number): number[][] {
  if (team !== 0 && team !== 1) {
    throw new Error(`CF-TAG team must be 0 or 1 (got ${team}).`);
  }
  if (!Number.isInteger(pieceKind) || pieceKind < 0 || pieceKind > 5) {
    throw new Error(`CF-TAG pieceKind must be in 0..5 (got ${pieceKind}).`);
  }
  if (!Number.isInteger(cardSlot) || cardSlot < 0 || cardSlot > 15) {
    throw new Error(`CF-TAG cardSlot must be in 0..15 (got ${cardSlot}).`);
  }

  const checksum = computeCfTagChecksum(team, pieceKind, cardSlot);
  const inner = new Array<number>(16).fill(0);
  inner[0] = 1;
  inner[3] = 0;
  inner[12] = 0;
  inner[15] = 0;

  inner[1] = team & 1;
  inner[2] = (pieceKind >> 2) & 1;
  inner[4] = (pieceKind >> 1) & 1;
  inner[5] = pieceKind & 1;

  inner[6] = (cardSlot >> 3) & 1;
  inner[7] = (cardSlot >> 2) & 1;
  inner[8] = (cardSlot >> 1) & 1;
  inner[9] = cardSlot & 1;

  inner[10] = (checksum >> 3) & 1;
  inner[11] = (checksum >> 2) & 1;
  inner[13] = (checksum >> 1) & 1;
  inner[14] = checksum & 1;

  const grid: number[][] = Array.from({ length: 6 }, () => new Array<number>(6).fill(1));
  for (let iy = 1; iy <= 4; iy++) {
    for (let ix = 1; ix <= 4; ix++) {
      grid[iy][ix] = inner[(iy - 1) * 4 + (ix - 1)];
    }
  }
  return grid;
}

export function rotateCfTagGrid(grid: ReadonlyArray<ReadonlyArray<number>>, degreesCw: number): number[][] {
  const steps = (((Math.round(degreesCw / 90) % 4) + 4) % 4);
  let cur = grid.map((row) => [...row]);
  for (let s = 0; s < steps; s++) {
    const next: number[][] = Array.from({ length: 6 }, () => new Array<number>(6).fill(0));
    for (let iy = 0; iy < 6; iy++) {
      for (let ix = 0; ix < 6; ix++) {
        next[iy][ix] = cur[5 - ix][iy];
      }
    }
    cur = next;
  }
  return cur;
}

export function decodeCfTag(grid: ReadonlyArray<ReadonlyArray<number>>): DecodedCfTag | null {
  if (grid.length !== 6 || grid.some((r) => r.length !== 6)) return null;
  for (let iy = 0; iy < 6; iy++) {
    for (let ix = 0; ix < 6; ix++) {
      if (ix === 0 || ix === 5 || iy === 0 || iy === 5) {
        if (grid[iy][ix] !== 1) return null;
      }
    }
  }

  // Unique inner finder corner (`1` at k=0 in canonical 0° orientation):
  // 0° CW -> (ix=1, iy=1); 90° CW -> (ix=4, iy=1); 180° CW -> (ix=4, iy=4); 270° CW -> (ix=1, iy=4).
  const finderCandidates: Array<[CfRotationDeg, number]> = [
    [0, grid[1][1]],
    [90, grid[1][4]],
    [180, grid[4][4]],
    [270, grid[4][1]],
  ];
  const blackCorners = finderCandidates.filter(([, bit]) => bit === 1);
  if (blackCorners.length !== 1) return null;

  const rotationDeg = blackCorners[0][0];
  const canonical = rotateCfTagGrid(grid, (360 - rotationDeg) % 360);
  const p: number[] = [];
  for (let iy = 1; iy <= 4; iy++) {
    for (let ix = 1; ix <= 4; ix++) {
      p.push(canonical[iy][ix] ? 1 : 0);
    }
  }

  const team = (p[1] & 1) as 0 | 1;
  const pieceKind = (p[2] << 2) | (p[4] << 1) | p[5];
  const cardSlot = (p[6] << 3) | (p[7] << 2) | (p[8] << 1) | p[9];
  const gotChecksum = (p[10] << 3) | (p[11] << 2) | (p[13] << 1) | p[14];
  const expectedChecksum = computeCfTagChecksum(team, pieceKind, cardSlot);

  if (gotChecksum !== expectedChecksum || pieceKind < 0 || pieceKind >= CF_PIECES.length) {
    return null;
  }

  const [piece, codename, slug] = CF_PIECES[pieceKind];
  return {
    team,
    teamLabel: team === 0 ? 'Blue · House Citadelle' : 'Red · House Loa-Forge',
    pieceKind,
    piece,
    codename,
    slug,
    cardSlot,
    rotationDeg,
    stanceLabel: CF_STANCE_NAMES[rotationDeg],
    checksum: gotChecksum,
    checksumOk: true,
  };
}

/**
 * Pure-TypeScript optical `CF-TAG` detector operating on raw `ImageData` (`RGBA` buffer).
 * Uses integral-image Bradley-Roth adaptive thresholding + 4-connected dark-ring component
 * segmentation + quiet-zone contrast verification + axis-aligned & quad bilinear cell sampling.
 */
export function decodeCfTagFromImageData(image: {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}): CfTagImageDetection | null {
  const w = image.width | 0;
  const h = image.height | 0;
  if (w < 16 || h < 16 || image.data.length < w * h * 4) return null;

  const lum = new Uint8Array(w * h);
  const rgba = image.data;
  for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
    lum[i] = (77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2]) >> 8;
  }

  // Integral image for O(1) local window mean luminance
  const stride = w + 1;
  const integral = new Uint32Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const dstOff = (y + 1) * stride;
    const prevOff = y * stride;
    const srcOff = y * w;
    for (let x = 0; x < w; x++) {
      rowSum += lum[srcOff + x];
      integral[dstOff + x + 1] = integral[prevOff + x + 1] + rowSum;
    }
  }

  const rectMean = (x0: number, y0: number, x1: number, y1: number): number => {
    const ax0 = Math.max(0, Math.min(w - 1, x0 | 0));
    const ay0 = Math.max(0, Math.min(h - 1, y0 | 0));
    const ax1 = Math.max(ax0 + 1, Math.min(w, x1 | 0));
    const ay1 = Math.max(ay0 + 1, Math.min(h, y1 | 0));
    const sum =
      integral[ay1 * stride + ax1] -
      integral[ay0 * stride + ax1] -
      integral[ay1 * stride + ax0] +
      integral[ay0 * stride + ax0];
    return sum / ((ax1 - ax0) * (ay1 - ay0));
  };

  // Adaptive binarization (`1` = dark, `0` = light)
  const rad = Math.max(10, Math.min(w, h) >> 3);
  const bin = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const wy0 = Math.max(0, y - rad);
    const wy1 = Math.min(h, y + rad + 1);
    for (let x = 0; x < w; x++) {
      const wx0 = Math.max(0, x - rad);
      const wx1 = Math.min(w, x + rad + 1);
      const localAvg = rectMean(wx0, wy0, wx1, wy1);
      const v = lum[y * w + x];
      bin[y * w + x] = v < localAvg * 0.82 && v < 150 ? 1 : 0;
    }
  }

  const visited = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);

  const sampleAxisAligned = (minX: number, minY: number, bw: number, bh: number, thresh: number): DecodedCfTag | null => {
    const grid: number[][] = Array.from({ length: 6 }, () => new Array<number>(6).fill(0));
    for (let iy = 0; iy < 6; iy++) {
      const cy0 = minY + ((iy + 0.28) * bh) / 6;
      const cy1 = minY + ((iy + 0.72) * bh) / 6;
      for (let ix = 0; ix < 6; ix++) {
        const cx0 = minX + ((ix + 0.28) * bw) / 6;
        const cx1 = minX + ((ix + 0.72) * bw) / 6;
        const m = rectMean(Math.floor(cx0), Math.floor(cy0), Math.ceil(cx1), Math.ceil(cy1));
        grid[iy][ix] = m < thresh ? 1 : 0;
      }
    }
    return decodeCfTag(grid);
  };

  const sampleQuad = (
    c0: [number, number],
    c1: [number, number],
    c2: [number, number],
    c3: [number, number],
    thresh: number,
  ): DecodedCfTag | null => {
    const grid: number[][] = Array.from({ length: 6 }, () => new Array<number>(6).fill(0));
    for (let iy = 0; iy < 6; iy++) {
      for (let ix = 0; ix < 6; ix++) {
        let sum = 0;
        let cnt = 0;
        for (const dv of [-0.12, 0, 0.12]) {
          for (const du of [-0.12, 0, 0.12]) {
            const u = (ix + 0.5 + du) / 6;
            const v = (iy + 0.5 + dv) / 6;
            const px = Math.round(
              (1 - u) * (1 - v) * c0[0] + u * (1 - v) * c1[0] + u * v * c2[0] + (1 - u) * v * c3[0],
            );
            const py = Math.round(
              (1 - u) * (1 - v) * c0[1] + u * (1 - v) * c1[1] + u * v * c2[1] + (1 - u) * v * c3[1],
            );
            if (px >= 0 && px < w && py >= 0 && py < h) {
              sum += lum[py * w + px];
              cnt++;
            }
          }
        }
        grid[iy][ix] = cnt > 0 && sum / cnt < thresh ? 1 : 0;
      }
    }
    return decodeCfTag(grid);
  };

  let best: { area: number; hit: CfTagImageDetection } | null = null;

  for (let startIdx = 0; startIdx < bin.length; startIdx++) {
    if (bin[startIdx] === 0 || visited[startIdx] !== 0) continue;

    let sp = 0;
    stack[sp++] = startIdx;
    visited[startIdx] = 1;

    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;
    let count = 0;
    let lumSum = 0;

    let tlSum = Infinity;
    let brSum = -Infinity;
    let trDiff = -Infinity;
    let blDiff = Infinity;
    let cTL: [number, number] = [0, 0];
    let cTR: [number, number] = [0, 0];
    let cBR: [number, number] = [0, 0];
    let cBL: [number, number] = [0, 0];

    while (sp > 0) {
      const cur = stack[--sp];
      const cx = cur % w;
      const cy = (cur / w) | 0;
      count++;
      lumSum += lum[cur];
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      const s = cx + cy;
      const d = cx - cy;
      if (s < tlSum) {
        tlSum = s;
        cTL = [cx, cy];
      }
      if (s > brSum) {
        brSum = s;
        cBR = [cx, cy];
      }
      if (d > trDiff) {
        trDiff = d;
        cTR = [cx, cy];
      }
      if (d < blDiff) {
        blDiff = d;
        cBL = [cx, cy];
      }

      if (cx > 0 && bin[cur - 1] === 1 && visited[cur - 1] === 0) {
        visited[cur - 1] = 1;
        stack[sp++] = cur - 1;
      }
      if (cx + 1 < w && bin[cur + 1] === 1 && visited[cur + 1] === 0) {
        visited[cur + 1] = 1;
        stack[sp++] = cur + 1;
      }
      if (cy > 0 && bin[cur - w] === 1 && visited[cur - w] === 0) {
        visited[cur - w] = 1;
        stack[sp++] = cur - w;
      }
      if (cy + 1 < h && bin[cur + w] === 1 && visited[cur + w] === 0) {
        visited[cur + w] = 1;
        stack[sp++] = cur + w;
      }
    }

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw < 14 || bh < 14) continue;
    const aspect = bw / bh;
    if (aspect < 0.62 || aspect > 1.62) continue;
    const area = bw * bh;
    const fillRatio = count / area;
    if (fillRatio < 0.22 || fillRatio > 0.95) continue;

    const darkMean = lumSum / count;
    const pad = Math.max(2, Math.round(Math.min(bw, bh) / 7));
    const outerMean = rectMean(minX - pad, minY - pad, maxX + 1 + pad, maxY + 1 + pad);
    const thresh = Math.min(185, Math.max(darkMean + 28, (darkMean + Math.max(outerMean, 190)) * 0.5));

    const decoded =
      sampleAxisAligned(minX, minY, bw, bh, thresh) ?? sampleQuad(cTL, cTR, cBR, cBL, thresh);

    if (decoded && (!best || area > best.area)) {
      best = {
        area,
        hit: {
          ...decoded,
          bbox: { x: minX, y: minY, width: bw, height: bh },
        },
      };
    }
  }

  return best ? best.hit : null;
}

/**
 * Map a decoded `CF-TAG` (`cardSlot`, `pieceKind`) onto its `/theatre` `IMP1` Plinth square:
 * - `cardSlot` `0, 1, 2` -> `'a1' | 'b1' | 'c1'` (Character lectern slots)
 * - `cardSlot === 3`     -> `'d1'` (Relic — Power Words)
 * - `cardSlot === 4`     -> `'c2'` (Waysong / Sovereign Brass-Gold Resonance)
 * - `cardSlot === 5`     -> `'b2'` (Potion — Curse)
 * - `cardSlot >= 6`      -> fallback by `pieceKind` (`0->a1`, `1->b1`, `2->c1`, `5->d1`, `4->c2`, `3->b2`)
 */
export function mapCfTagToImp1Square(cardSlot: number, pieceKind: number): Imp1Square {
  if (cardSlot === 0) return 'a1';
  if (cardSlot === 1) return 'b1';
  if (cardSlot === 2) return 'c1';
  if (cardSlot === 3) return 'd1';
  if (cardSlot === 4) return 'c2';
  if (cardSlot === 5) return 'b2';

  switch (pieceKind) {
    case 0:
      return 'a1';
    case 1:
      return 'b1';
    case 2:
      return 'c1';
    case 5:
      return 'd1';
    case 4:
      return 'c2';
    case 3:
    default:
      return 'b2';
  }
}

/** Compute layout geometry for a synthetic paper collector card inside `(width, height)`. */
function computeSyntheticCardLayout(width: number, height: number) {
  const minDim = Math.min(width, height);
  const cellPx = Math.max(4, Math.floor((minDim * 0.48) / 6));
  const tagSize = cellPx * 6;
  const quietPad = Math.max(12, Math.round(cellPx * 1.9));
  const cardW = Math.min(width - 12, tagSize + quietPad * 2);
  const cardH = Math.min(height - 12, tagSize + quietPad * 2);
  const cardX = Math.floor((width - cardW) / 2);
  const cardY = Math.floor((height - cardH) / 2);
  const tagX = Math.floor((width - tagSize) / 2);
  const tagY = Math.floor((height - tagSize) / 2);
  return { cellPx, tagSize, cardW, cardH, cardX, cardY, tagX, tagY };
}

/**
 * Pure-TypeScript RGBA pixel renderer for a high-contrast paper collector card + rotated `6×6 CF-TAG`.
 * Enables deterministic pixel-level optical tests in Node/Vitest without DOM canvas dependencies.
 */
export function renderSyntheticCfTagCardPixels(
  width: number,
  height: number,
  opts: RenderSyntheticCfTagOpts,
): { data: Uint8ClampedArray; width: number; height: number } {
  const w = Math.max(64, width | 0);
  const h = Math.max(64, height | 0);
  const data = new Uint8ClampedArray(w * h * 4);

  const fillRect = (x0: number, y0: number, rw: number, rh: number, r: number, g: number, b: number) => {
    const sx = Math.max(0, x0 | 0);
    const sy = Math.max(0, y0 | 0);
    const ex = Math.min(w, (x0 + rw) | 0);
    const ey = Math.min(h, (y0 + rh) | 0);
    for (let y = sy; y < ey; y++) {
      let off = (y * w + sx) * 4;
      for (let x = sx; x < ex; x++, off += 4) {
        data[off] = r;
        data[off + 1] = g;
        data[off + 2] = b;
        data[off + 3] = 255;
      }
    }
  };

  // Stage tabletop backdrop
  fillRect(0, 0, w, h, 20, 17, 15);

  const { cellPx, tagSize, cardW, cardH, cardX, cardY, tagX, tagY } = computeSyntheticCardLayout(w, h);

  // Outer brass-gold trim + pure white paper collector card quiet-zone
  const trim = opts.team === 0 ? [232, 180, 32] : [225, 29, 72];
  fillRect(cardX - 2, cardY - 2, cardW + 4, cardH + 4, trim[0], trim[1], trim[2]);
  fillRect(cardX, cardY, cardW, cardH, 255, 255, 255);

  const grid = rotateCfTagGrid(encodeCfTag(opts.team, opts.pieceKind, opts.cardSlot), opts.rotationDeg);
  for (let iy = 0; iy < 6; iy++) {
    for (let ix = 0; ix < 6; ix++) {
      if (grid[iy][ix] === 1) {
        fillRect(tagX + ix * cellPx, tagY + iy * cellPx, cellPx, cellPx, 5, 6, 10);
      }
    }
  }

  return { data, width: w, height: h };
}

/**
 * Draw a high-contrast paper collector card with white quiet-zone + rotated `6×6 CF-TAG` onto a `<canvas>`.
 * Used both for the built-in "Test Paper Card" preview inside `#plinth-drawer` and `<canvas>.captureStream` E2E tests.
 */
export function renderSyntheticCfTagCardFrame(
  ctx: CanvasRenderingContext2D,
  opts: RenderSyntheticCfTagOpts,
): void {
  const w = ctx.canvas.width || 320;
  const h = ctx.canvas.height || 220;
  const { cellPx, cardW, cardH, cardX, cardY, tagX, tagY } = computeSyntheticCardLayout(w, h);

  ctx.save();
  // Obsidian stage backdrop
  ctx.fillStyle = '#14110f';
  ctx.fillRect(0, 0, w, h);

  // Team / House gold-or-crimson card border outside the white quiet-zone
  ctx.fillStyle = opts.team === 0 ? '#e8b420' : '#e11d48';
  ctx.fillRect(cardX - 3, cardY - 3, cardW + 6, cardH + 6);

  // Pure white paper card face (wide quiet-zone around the 6×6 fiducial)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // Crisp integer-pixel 6×6 CF-TAG
  const grid = rotateCfTagGrid(encodeCfTag(opts.team, opts.pieceKind, opts.cardSlot), opts.rotationDeg);
  ctx.fillStyle = '#05060a';
  for (let iy = 0; iy < 6; iy++) {
    for (let ix = 0; ix < 6; ix++) {
      if (grid[iy][ix] === 1) {
        ctx.fillRect(tagX + ix * cellPx, tagY + iy * cellPx, cellPx, cellPx);
      }
    }
  }

  // Optional subtle caption in the outer stage margin (never inside the white quiet-zone)
  if (opts.label && cardY >= 14) {
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(opts.label, 8, 3);
  }
  ctx.restore();
}

/** Draw a glowing emerald/gold bounding-box reticle around a detected `CF-TAG` on the preview canvas. */
export function drawCfTagDetectionOverlay(
  ctx: CanvasRenderingContext2D,
  hit: CfTagImageDetection,
  mappedSquare?: Imp1Square,
): void {
  const { x, y, width, height } = hit.bbox;
  const sq = mappedSquare ?? mapCfTagToImp1Square(hit.cardSlot, hit.pieceKind);
  const corner = Math.max(8, Math.round(Math.min(width, height) * 0.22));

  ctx.save();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 4, y - 4, width + 8, height + 8);

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.beginPath();
  // Top-left bracket
  ctx.moveTo(x - 5, y - 5 + corner);
  ctx.lineTo(x - 5, y - 5);
  ctx.lineTo(x - 5 + corner, y - 5);
  // Top-right bracket
  ctx.moveTo(x + width + 5 - corner, y - 5);
  ctx.lineTo(x + width + 5, y - 5);
  ctx.lineTo(x + width + 5, y - 5 + corner);
  // Bottom-right bracket
  ctx.moveTo(x + width + 5, y + height + 5 - corner);
  ctx.lineTo(x + width + 5, y + height + 5);
  ctx.lineTo(x + width + 5 - corner, y + height + 5);
  // Bottom-left bracket
  ctx.moveTo(x - 5 + corner, y + height + 5);
  ctx.lineTo(x - 5, y + height + 5);
  ctx.lineTo(x - 5, y + height + 5 - corner);
  ctx.stroke();

  const tagText = `${sq} · ${hit.rotationDeg}° · #${hit.cardSlot}`;
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  const tw = Math.ceil(ctx.measureText(tagText).width) + 12;
  const bx = Math.max(4, Math.min((ctx.canvas.width || 320) - tw - 4, x));
  const by = y + height + 10 + 18 <= (ctx.canvas.height || 220) ? y + height + 8 : Math.max(4, y - 24);
  ctx.fillStyle = 'rgba(13, 11, 9, 0.9)';
  ctx.fillRect(bx, by, tw, 18);
  ctx.strokeStyle = '#e8b420';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, tw, 18);
  ctx.fillStyle = '#34d399';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, bx + 6, by + 9);
  ctx.restore();
}

export interface CfTagScannerCommit {
  event: 'place' | 'rotate';
  sq: Imp1Square;
  detection: CfTagImageDetection;
}

export interface CfTagOpticalScannerOptions {
  plinth: Imp1PlinthController;
  stabilityFrames?: number;
  onDetectionFrame?: (hit: CfTagImageDetection | null) => void;
  onCommit?: (commit: CfTagScannerCommit) => void;
}

/**
 * 2-Frame Stability-Debounced `CF-TAG` Optical Scanner bridged into `Imp1PlinthController`.
 *
 * Requires `>= 2` consecutive frames agreeing on `(team, pieceKind, cardSlot, rotationDeg)`
 * before emitting a synthetic `IMP1` `place` (when newly detected on that square) or `rotate`
 * (when the held card rotates `0° -> 90° -> 270° -> 180°`).
 */
export class CfTagOpticalScanner {
  private readonly requiredFrames: number;
  private candidateSig: string | null = null;
  private candidateCount = 0;
  private committedSig: string | null = null;
  private readonly seatedCardBySq = new Map<Imp1Square, string>();
  private readonly rotBySq = new Map<Imp1Square, CfRotationDeg>();

  private stream: MediaStream | null = null;
  private scanTimer: ReturnType<typeof setInterval> | null = null;
  private busy = false;

  constructor(private readonly opts: CfTagOpticalScannerOptions) {
    this.requiredFrames = Math.max(2, opts.stabilityFrames ?? 2);
  }

  get isCameraRunning(): boolean {
    return this.stream !== null;
  }

  resetDebounce(): void {
    this.candidateSig = null;
    this.candidateCount = 0;
    this.committedSig = null;
  }

  clearSeatedState(): void {
    this.resetDebounce();
    this.seatedCardBySq.clear();
    this.rotBySq.clear();
  }

  /** Decode a raw RGBA frame and run the 2-frame stability debounce against `Imp1PlinthController`. */
  async scanImageData(image: {
    data: Uint8ClampedArray | Uint8Array;
    width: number;
    height: number;
  }): Promise<{ hit: CfTagImageDetection | null; committed: CfTagScannerCommit | null }> {
    const hit = decodeCfTagFromImageData(image);
    this.opts.onDetectionFrame?.(hit);
    const committed = await this.ingestDetection(hit);
    return { hit, committed };
  }

  /** Process an already-decoded `CfTagImageDetection` through the 2-frame stability debounce. */
  async ingestDetection(hit: CfTagImageDetection | null): Promise<CfTagScannerCommit | null> {
    if (!hit) {
      this.candidateSig = null;
      this.candidateCount = 0;
      return null;
    }

    const sig = `${hit.team}:${hit.pieceKind}:${hit.cardSlot}:${hit.rotationDeg}`;
    if (sig === this.candidateSig) {
      this.candidateCount += 1;
    } else {
      this.candidateSig = sig;
      this.candidateCount = 1;
    }

    if (this.candidateCount < this.requiredFrames || sig === this.committedSig) {
      return null;
    }

    this.committedSig = sig;
    const sq = mapCfTagToImp1Square(hit.cardSlot, hit.pieceKind);
    const cardKey = `${hit.team}:${hit.pieceKind}:${hit.cardSlot}`;
    const uid = `04CFTAG${hit.team}${hit.pieceKind}${hit.cardSlot.toString(16).toUpperCase()}`;

    if (!this.opts.plinth.active) {
      this.opts.plinth.activateVirtualSync();
    }

    const snapSq = this.opts.plinth.snapshot().squares[sq];
    const alreadySameCard = snapSq.occupied && this.seatedCardBySq.get(sq) === cardKey;

    if (!alreadySameCard) {
      this.seatedCardBySq.set(sq, cardKey);
      this.rotBySq.set(sq, hit.rotationDeg);
      const imToken =
        sq === 'c2' || hit.cardSlot === 4
          ? CFTAG_WAYSONG_WS1
          : `IM1-CFTAG-T${hit.team}P${hit.pieceKind}S${hit.cardSlot}`;
      await this.opts.plinth.injectLine(
        JSON.stringify({
          imp: 1,
          ev: 'place',
          sq,
          uid,
          im: imToken,
          rot: hit.rotationDeg as Imp1Rotation,
        }),
      );
      const commit: CfTagScannerCommit = { event: 'place', sq, detection: hit };
      this.opts.onCommit?.(commit);
      return commit;
    }

    const prevRot = this.rotBySq.get(sq);
    if (prevRot !== hit.rotationDeg) {
      this.rotBySq.set(sq, hit.rotationDeg);
      await this.opts.plinth.injectLine(
        JSON.stringify({
          imp: 1,
          ev: 'rotate',
          sq,
          uid,
          rot: hit.rotationDeg as Imp1Rotation,
        }),
      );
      const commit: CfTagScannerCommit = { event: 'rotate', sq, detection: hit };
      this.opts.onCommit?.(commit);
      return commit;
    }

    return null;
  }

  /**
   * Render a synthetic paper collector card onto `canvas`, run real pixel-level
   * `decodeCfTagFromImageData` across `requiredFrames` passes, draw the reticle, and commit!
   */
  async scanSyntheticCardOnCanvas(
    canvas: HTMLCanvasElement,
    opts: RenderSyntheticCfTagOpts,
    commitToPlinth = true,
  ): Promise<CfTagImageDetection | null> {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    renderSyntheticCfTagCardFrame(ctx, opts);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const hit = decodeCfTagFromImageData(img);
    if (hit) {
      drawCfTagDetectionOverlay(ctx, hit);
    }
    this.opts.onDetectionFrame?.(hit);
    if (commitToPlinth && hit) {
      for (let i = 0; i < this.requiredFrames; i++) {
        await this.ingestDetection(hit);
      }
    }
    return hit;
  }

  /**
   * Start live local webcam scanning (`getUserMedia`, zero network requests).
   * Draws each video frame onto `canvas` and decodes `6×6 CF-TAG` markers in real time.
   */
  async startCamera(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    mediaDevicesOverride?: { getUserMedia: (c: MediaStreamConstraints) => Promise<MediaStream> },
  ): Promise<boolean> {
    const md =
      mediaDevicesOverride ??
      (typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined);
    if (!md || typeof md.getUserMedia !== 'function') {
      return false;
    }

    this.stopCamera(video);
    this.resetDebounce();

    const stream = await md.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });

    this.stream = stream;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      /* autoplay / headless stream settle */
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    this.scanTimer = setInterval(() => {
      if (this.busy || !this.stream || !ctx) return;
      if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) return;
      this.busy = true;
      void (async () => {
        try {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const { hit } = await this.scanImageData(frame);
          if (hit) {
            drawCfTagDetectionOverlay(ctx, hit);
          }
        } finally {
          this.busy = false;
        }
      })();
    }, 60);

    return true;
  }

  /** Stop all active webcam tracks and clear the frame scanner timer immediately. */
  stopCamera(video?: HTMLVideoElement | null): void {
    if (this.scanTimer !== null) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          /* ignore */
        }
      }
      this.stream = null;
    }
    if (video) {
      try {
        video.pause();
      } catch {
        /* ignore */
      }
      video.srcObject = null;
    }
    this.busy = false;
  }
}
