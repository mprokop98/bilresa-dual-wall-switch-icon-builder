// Text -> closed polygon rings, in millimetres, y up.
import { flattenPath, groupRings, ringsBBox } from './geom.js';
import { FONT } from './font-data.js';

const cache = new Map();
function glyphRings(ch) {
  if (cache.has(ch)) return cache.get(ch);
  const g = FONT.glyphs[ch];
  const r = g && g.d ? flattenPath(g.d, 25) : [];
  cache.set(ch, r);
  return r;
}

/** Width of a string in em units (1000 = em). */
export function textWidth(str, tracking = 0) {
  let w = 0;
  for (const ch of str) {
    const g = FONT.glyphs[ch] || FONT.glyphs[' '];
    if (g) w += g.w + tracking;
  }
  return w - (str.length ? tracking : 0);
}

/**
 * Rings for `str`, cap height scaled to `capMM`, centred on (0,0).
 * Whitespace starts a new line, so a long code can be split in two.
 * Unsupported characters are skipped.
 */
export function textRings(str, capMM, tracking = 40) {
  const s = capMM / FONT.cap;
  const lines = String(str).split(/\s+/).filter(Boolean);
  if (!lines.length) return { rings: [], polys: [], w: 0, h: 0 };
  const lineGap = capMM * 1.42;
  const rings = [];
  const spans = [];                       // ring ranges per glyph, for grouping

  lines.forEach((line, li) => {
    const wEm = textWidth(line, tracking);
    let x = -wEm / 2;
    const y = -li * (lineGap / s) + (lines.length - 1) * (lineGap / s) / 2;
    for (const ch of line) {
      const g = FONT.glyphs[ch];
      if (!g) continue;
      const start = rings.length;
      for (const r of glyphRings(ch)) {
        const o = new Array(r.length);
        for (let i = 0; i < r.length; i += 2) { o[i] = (r[i] + x) * s; o[i + 1] = (r[i + 1] + y) * s; }
        rings.push(o);
      }
      if (rings.length > start) spans.push([start, rings.length]);
      x += g.w + tracking;
    }
  });
  if (!rings.length) return { rings: [], polys: [], w: 0, h: 0 };

  // centre on the cap box of the whole block
  const bb = ringsBBox(rings);
  const blockH = (lines.length - 1) * lineGap + capMM;
  const dx = -(bb.x0 + bb.w / 2), dy = -(bb.y0 + bb.h / 2);
  for (const r of rings) for (let i = 0; i < r.length; i += 2) { r[i] += dx; r[i + 1] += dy; }

  const polys = [];
  for (const [a, b] of spans) polys.push(...groupRings(rings.slice(a, b)));
  const bb2 = ringsBBox(rings);
  return { rings, polys, w: bb2.w, h: Math.max(bb2.h, blockH) };
}

export const SUPPORTED = Object.keys(FONT.glyphs).join('');
