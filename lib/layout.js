// Arrange icons + gesture markers on a button face, in wall millimetres
// (origin = centre of the face, +x right, +y up as seen on the wall).
import { groupRings, ringsBBox, transformRings } from './geom.js';

const TAU = Math.PI * 2;

function circle(cx, cy, r, n = 28) {
  const p = [];
  for (let i = 0; i < n; i++) { const t = i / n * TAU; p.push(cx + r * Math.cos(t), cy + r * Math.sin(t)); }
  return p;
}
function capsule(cx, cy, len, h, n = 14) {
  const r = h / 2, a = Math.max(0, len / 2 - r), p = [];
  for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + i / n * Math.PI; p.push(cx + a + r * Math.cos(t), cy + r * Math.sin(t)); }
  for (let i = 0; i <= n; i++) { const t = Math.PI / 2 + i / n * Math.PI; p.push(cx - a + r * Math.cos(t), cy + r * Math.sin(t)); }
  return p;
}

export const MARKERS = {
  none: { label: 'none', dots: 0 },
  tap1: { label: 'single press', dots: 1 },
  tap2: { label: 'double press', dots: 2 },
  tap3: { label: 'triple press', dots: 3 },
  hold: { label: 'long press', dots: 0, bar: true },
};

/** Marker glyph as rings, centred on (0,0). */
export function markerRings(kind, s) {
  const r = s * 0.5, gap = s * 1.5;
  if (kind === 'hold') return [capsule(0, 0, s * 3.4, s * 0.95)];
  const n = MARKERS[kind] ? MARKERS[kind].dots : 0;
  if (!n) return [];
  const out = [];
  const x0 = -(n - 1) * gap / 2;
  for (let i = 0; i < n; i++) out.push(circle(x0 + i * gap, 0, r));
  return out;
}
export function markerWidth(kind, s) {
  if (kind === 'hold') return s * 3.4;
  const n = MARKERS[kind] ? MARKERS[kind].dots : 0;
  return n ? (n - 1) * s * 1.5 + s : 0;
}

/**
 * spec = {
 *   rows:[{icon:{rings,box}|null, marker:'tap1'|...}],
 *   iconSize, rowGap, offsetY, offsetX, markerSize, markerGap, outerSide(-1 left|+1 right)
 * }
 * Returns { groups:[rings...], polys, warnings }
 */
export function composeButton(spec) {
  const { rows, iconSize, rowGap, offsetY, offsetX, markerSize, markerGap, outerSide } = spec;
  const align = spec.align || 'bottom';
  const faceH = spec.faceH || 85.2;
  const edge = spec.margin == null ? 4 : spec.margin;
  const markerFil = spec.markerFilament || 0;   // 0 = same slot as the icon
  // every row keeps its slot, so an empty row holds the position open
  const groups = [];
  const warnings = [];
  if (!rows.length || !rows.some(r => r.icon || (r.marker && r.marker !== 'none')))
    return { groups, warnings };

  const n = rows.length;
  // Scale the whole block down when the zone is too small to hold it.
  // Keeps four-button zones usable without the user hunting for numbers.
  let iconS = iconSize, gapS = rowGap, markS = markerSize, gapM = markerGap;
  if (spec.autofit !== false) {
    const room = faceH - 2 * edge;
    const needed = (n - 1) * rowGap + iconSize;
    if (needed > room && needed > 0) {
      const k = Math.max(0.3, room / needed);
      iconS *= k; gapS *= k; markS *= k; gapM *= k;
    }
  }
  const mW = Math.max(0, ...rows.map(r => markerWidth(r.marker, markS)));
  const colW = mW > 0 ? mW + gapM + iconS : iconS;
  const mCenter = outerSide * (colW / 2 - mW / 2);
  const iCenter = -outerSide * (colW / 2 - iconS / 2);

  const totalH = (n - 1) * gapS;
  // where the block of rows sits before the manual nudge
  const half = iconS / 2;
  let baseY = 0;
  if (align === 'bottom') baseY = -(faceH / 2 - edge) + totalH / 2 + half;
  else if (align === 'top') baseY = (faceH / 2 - edge) - totalH / 2 - half;
  const originY = baseY + offsetY + (spec.zoneCY || 0);

  rows.forEach((row, i) => {
    const y = originY + totalH / 2 - i * rowGap;
    const fil = row.filament || 2;

    if (row.icon && row.icon.rings && row.icon.rings.length) {
      const bb = ringsBBox(row.icon.rings);
      if (bb && bb.w > 0 && bb.h > 0) {
        const s = iconS / Math.max(bb.w, bb.h);
        const flipped = row.icon.rings.map(r => {
          const o = new Array(r.length);
          for (let k = 0; k < r.length; k += 2) { o[k] = r[k]; o[k + 1] = -r[k + 1]; }
          return o;
        });
        const fb = ringsBBox(flipped);
        const placed = transformRings(flipped, s,
          iCenter + offsetX - (fb.x0 + fb.w / 2) * s,
          y - (fb.y0 + fb.h / 2) * s);
        groups.push({ rings: placed, polys: groupRings(placed), filament: fil });
        if (Math.min(bb.w, bb.h) * s < 1.0) warnings.push('One icon is very narrow - details below ~0.8 mm will not print well.');
      }
    }
    if (row.marker && row.marker !== 'none') {
      const mr = markerRings(row.marker, markS)
        .map(r => { const o = new Array(r.length); for (let k = 0; k < r.length; k += 2) { o[k] = r[k] + mCenter + offsetX; o[k + 1] = r[k + 1] + y; } return o; });
      if (mr.length) groups.push({ rings: mr, polys: groupRings(mr), filament: markerFil || fil });
    }
  });

  return { groups, warnings: [...new Set(warnings)] };
}

/** polys of every group that prints in the given filament slot */
export function polysFor(groups, filament) {
  const out = [];
  for (const g of groups) if (g.filament === filament) out.push(...g.polys);
  return out;
}

/** filament slots actually used, ascending */
export function usedFilaments(groups) {
  return [...new Set(groups.map(g => g.filament))].sort((a, b) => a - b);
}

/** Does any part of the layout stick out of the usable face area? */
export function checkBounds(groups, btnW, btnH, margin) {
  const all = groups.flatMap(g => g.rings);
  const bb = ringsBBox(all);
  if (!bb) return null;
  const hx = btnW / 2 - margin, hy = btnH / 2 - margin;
  if (bb.x0 < -hx || bb.x1 > hx || bb.y0 < -hy || bb.y1 > hy) return bb;
  return null;
}
