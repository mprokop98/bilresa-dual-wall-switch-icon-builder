// SVG path -> flattened polygons -> triangulated, extruded mesh.
import earcut from './earcut.js';

/* ------------------------------------------------------------------ */
/* 1. path parsing                                                     */
/* ------------------------------------------------------------------ */

const NUM = /[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g;

function tokenize(d) {
  const out = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?)/g;
  let m;
  while ((m = re.exec(d)) !== null) {
    if (m[1]) out.push({ cmd: m[1] });
    else out.push({ num: parseFloat(m[2]) });
  }
  return out;
}

const ARGC = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 4 - 2, A: 7, Z: 0 };

/** Parse a path `d` into subpaths of flattened points. tol in user units. */
export function flattenPath(d, tol = 0.03) {
  const toks = tokenize(d);
  const subs = [];
  let pts = null;
  let x = 0, y = 0, sx = 0, sy = 0;
  let prevCtrl = null, prevQCtrl = null, prevCmd = '';
  let i = 0;

  const push = (px, py) => {
    if (!pts) return;
    const n = pts.length;
    if (n >= 2 && Math.abs(pts[n - 2] - px) < 1e-9 && Math.abs(pts[n - 1] - py) < 1e-9) return;
    pts.push(px, py);
  };
  const open = (px, py) => {
    if (pts && pts.length >= 6) subs.push(pts);
    pts = [px, py];
    sx = px; sy = py;
  };
  const close = () => {
    if (pts) {
      // rings are implicitly closed: drop a trailing point identical to the first
      while (pts.length >= 4 &&
        Math.abs(pts[pts.length - 2] - pts[0]) < 1e-9 &&
        Math.abs(pts[pts.length - 1] - pts[1]) < 1e-9) pts.length -= 2;
      if (pts.length >= 6) subs.push(pts);
    }
    pts = null;
  };

  let cmd = '';
  while (i < toks.length) {
    if (toks[i].cmd !== undefined) { cmd = toks[i].cmd; i++; }
    else if (!cmd) { i++; continue; }
    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    const need = up === 'T' ? 2 : (ARGC[up] ?? 0);
    const a = [];
    for (let k = 0; k < need; k++) {
      while (i < toks.length && toks[i].cmd !== undefined) break;
      if (i >= toks.length || toks[i].num === undefined) break;
      a.push(toks[i].num); i++;
    }
    if (a.length < need) { if (up !== 'Z') break; }

    if (up === 'M') {
      const nx = rel ? x + a[0] : a[0], ny = rel ? y + a[1] : a[1];
      close(); open(nx, ny); x = nx; y = ny;
      cmd = rel ? 'l' : 'L';
      prevCtrl = prevQCtrl = null;
    } else if (up === 'L') {
      x = rel ? x + a[0] : a[0]; y = rel ? y + a[1] : a[1];
      push(x, y); prevCtrl = prevQCtrl = null;
    } else if (up === 'H') {
      x = rel ? x + a[0] : a[0]; push(x, y); prevCtrl = prevQCtrl = null;
    } else if (up === 'V') {
      y = rel ? y + a[0] : a[0]; push(x, y); prevCtrl = prevQCtrl = null;
    } else if (up === 'C' || up === 'S') {
      let c1x, c1y, c2x, c2y, ex, ey;
      if (up === 'C') {
        c1x = rel ? x + a[0] : a[0]; c1y = rel ? y + a[1] : a[1];
        c2x = rel ? x + a[2] : a[2]; c2y = rel ? y + a[3] : a[3];
        ex = rel ? x + a[4] : a[4]; ey = rel ? y + a[5] : a[5];
      } else {
        const r = prevCtrl && 'CS'.includes(prevCmd) ? [2 * x - prevCtrl[0], 2 * y - prevCtrl[1]] : [x, y];
        c1x = r[0]; c1y = r[1];
        c2x = rel ? x + a[0] : a[0]; c2y = rel ? y + a[1] : a[1];
        ex = rel ? x + a[2] : a[2]; ey = rel ? y + a[3] : a[3];
      }
      cubic(push, x, y, c1x, c1y, c2x, c2y, ex, ey, tol);
      prevCtrl = [c2x, c2y]; prevQCtrl = null; x = ex; y = ey;
    } else if (up === 'Q' || up === 'T') {
      let qx, qy, ex, ey;
      if (up === 'Q') {
        qx = rel ? x + a[0] : a[0]; qy = rel ? y + a[1] : a[1];
        ex = rel ? x + a[2] : a[2]; ey = rel ? y + a[3] : a[3];
      } else {
        const r = prevQCtrl && 'QT'.includes(prevCmd) ? [2 * x - prevQCtrl[0], 2 * y - prevQCtrl[1]] : [x, y];
        qx = r[0]; qy = r[1];
        ex = rel ? x + a[0] : a[0]; ey = rel ? y + a[1] : a[1];
      }
      cubic(push, x, y, x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y),
        ex + 2 / 3 * (qx - ex), ey + 2 / 3 * (qy - ey), ex, ey, tol);
      prevQCtrl = [qx, qy]; prevCtrl = null; x = ex; y = ey;
    } else if (up === 'A') {
      const ex = rel ? x + a[5] : a[5], ey = rel ? y + a[6] : a[6];
      arc(push, x, y, a[0], a[1], a[2], !!a[3], !!a[4], ex, ey, tol);
      x = ex; y = ey; prevCtrl = prevQCtrl = null;
    } else if (up === 'Z') {
      push(sx, sy); close(); x = sx; y = sy;
      prevCtrl = prevQCtrl = null;
    }
    prevCmd = up;
  }
  close();
  return subs;
}

function cubic(push, x0, y0, x1, y1, x2, y2, x3, y3, tol, depth = 0) {
  // flatness test
  const dx = x3 - x0, dy = y3 - y0;
  let d1 = Math.abs((x1 - x3) * dy - (y1 - y3) * dx);
  let d2 = Math.abs((x2 - x3) * dy - (y2 - y3) * dx);
  const dd = (d1 + d2) * (d1 + d2);
  if (depth > 18 || dd < tol * (dx * dx + dy * dy)) { push(x3, y3); return; }
  const x01 = (x0 + x1) / 2, y01 = (y0 + y1) / 2;
  const x12 = (x1 + x2) / 2, y12 = (y1 + y2) / 2;
  const x23 = (x2 + x3) / 2, y23 = (y2 + y3) / 2;
  const a = (x01 + x12) / 2, b = (y01 + y12) / 2;
  const c = (x12 + x23) / 2, e = (y12 + y23) / 2;
  const mx = (a + c) / 2, my = (b + e) / 2;
  cubic(push, x0, y0, x01, y01, a, b, mx, my, tol, depth + 1);
  cubic(push, mx, my, c, e, x23, y23, x3, y3, tol, depth + 1);
}

function arc(push, x0, y0, rx, ry, rot, largeArc, sweep, x1, y1, tol) {
  if (rx === 0 || ry === 0) { push(x1, y1); return; }
  rx = Math.abs(rx); ry = Math.abs(ry);
  const phi = rot * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  const dx2 = (x0 - x1) / 2, dy2 = (y0 - y1) / 2;
  const x1p = cp * dx2 + sp * dy2, y1p = -sp * dx2 + cp * dy2;
  let lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  let num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  let den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num / den));
  if (largeArc === sweep) co = -co;
  const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
  const cx = cp * cxp - sp * cyp + (x0 + x1) / 2;
  const cy = sp * cxp + cp * cyp + (y0 + y1) / 2;
  const ang = (ux, uy, vx, vy) => {
    const d = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    let t = Math.acos(Math.min(1, Math.max(-1, (ux * vx + uy * vy) / d)));
    if (ux * vy - uy * vx < 0) t = -t;
    return t;
  };
  const th0 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dth > 0) dth -= 2 * Math.PI;
  if (sweep && dth < 0) dth += 2 * Math.PI;
  const n = Math.max(2, Math.ceil(Math.abs(dth) / (Math.PI / 2) * 4 + Math.sqrt(Math.max(rx, ry) / Math.max(tol, 1e-4))));
  for (let k = 1; k <= n; k++) {
    const t = th0 + dth * k / n;
    const ex = cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp;
    const ey = cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp;
    push(ex, ey);
  }
}

/* ------------------------------------------------------------------ */
/* 2. SVG document -> rings                                            */
/* ------------------------------------------------------------------ */

/** Pull all <path d>/rect/circle geometry + viewBox out of an SVG string. */
export function svgToRings(svgText, tol = 0.03) {
  const vb = /viewBox\s*=\s*"([^"]+)"/i.exec(svgText);
  let box = [0, 0, 24, 24];
  if (vb) {
    const n = vb[1].trim().split(/[\s,]+/).map(Number);
    if (n.length === 4 && n.every(v => isFinite(v))) box = n;
  } else {
    const w = /\swidth\s*=\s*"([\d.]+)/i.exec(svgText), h = /\sheight\s*=\s*"([\d.]+)/i.exec(svgText);
    if (w && h) box = [0, 0, parseFloat(w[1]), parseFloat(h[1])];
  }
  let rings = [];
  for (const m of svgText.matchAll(/<path\b[^>]*\sd\s*=\s*"([^"]*)"/gi)) {
    rings = rings.concat(flattenPath(m[1], tol));
  }
  for (const m of svgText.matchAll(/<rect\b([^>]*)>/gi)) {
    const g = k => { const r = new RegExp(k + '\\s*=\\s*"([^"]*)"').exec(m[1]); return r ? parseFloat(r[1]) : 0; };
    const x = g('x'), y = g('y'), w = g('width'), h = g('height');
    if (w > 0 && h > 0) rings.push([x, y, x + w, y, x + w, y + h, x, y + h]);
  }
  for (const m of svgText.matchAll(/<circle\b([^>]*)>/gi)) {
    const g = k => { const r = new RegExp(k + '\\s*=\\s*"([^"]*)"').exec(m[1]); return r ? parseFloat(r[1]) : 0; };
    const cx = g('cx'), cy = g('cy'), r = g('r');
    if (r > 0) { const p = []; const n = Math.max(16, Math.ceil(r / Math.max(tol, 1e-3))); for (let k = 0; k < n; k++) { const t = k / n * 2 * Math.PI; p.push(cx + r * Math.cos(t), cy + r * Math.sin(t)); } rings.push(p); }
  }
  for (const m of svgText.matchAll(/<polygon\b[^>]*\spoints\s*=\s*"([^"]*)"/gi)) {
    const n = m[1].trim().split(/[\s,]+/).map(Number).filter(v => isFinite(v));
    if (n.length >= 6) rings.push(n);
  }
  return { rings, box };
}

/* ------------------------------------------------------------------ */
/* 3. ring nesting + triangulation                                     */
/* ------------------------------------------------------------------ */

function signedArea(p) {
  let a = 0;
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const j = (i + 1) % n;
    a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1];
  }
  return a / 2;
}

/**
 * Drop duplicate and collinear vertices. Earcut discards them internally,
 * so the side walls must use the same reduced vertex set, otherwise a cap
 * edge spans two wall edges and the mesh is no longer watertight.
 */
function cleanRing(p) {
  let pts = [];
  for (let i = 0; i < p.length; i += 2) {
    const n = pts.length;
    if (n >= 2 && Math.hypot(pts[n - 2] - p[i], pts[n - 1] - p[i + 1]) < 1e-9) continue;
    pts.push(p[i], p[i + 1]);
  }
  while (pts.length >= 4 && Math.hypot(pts[pts.length - 2] - pts[0], pts[pts.length - 1] - pts[1]) < 1e-9) pts.length -= 2;

  let changed = true;
  while (changed && pts.length > 6) {
    changed = false;
    const out = [];
    const n = pts.length / 2;
    for (let i = 0; i < n; i++) {
      const pi = (i - 1 + n) % n, ni = (i + 1) % n;
      const ax = pts[2 * pi], ay = pts[2 * pi + 1];
      const bx = pts[2 * i], by = pts[2 * i + 1];
      const cx = pts[2 * ni], cy = pts[2 * ni + 1];
      const cross = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      const scale = Math.hypot(bx - ax, by - ay) * Math.hypot(cx - bx, cy - by);
      if (Math.abs(cross) <= 1e-9 * Math.max(scale, 1e-6)) { changed = true; continue; }
      out.push(bx, by);
    }
    if (out.length < 6) break;
    pts = out;
  }
  return pts;
}

function pointInRing(px, py, p) {
  let inside = false;
  for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) {
    const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** True only if every sampled vertex of `inner` lies inside `outer`. */
function ringInside(inner, outer) {
  const n = inner.length / 2;
  const step = Math.max(1, Math.floor(n / 40));
  for (let i = 0; i < n; i += step) {
    if (!pointInRing(inner[2 * i], inner[2 * i + 1], outer)) return false;
  }
  return true;
}

/**
 * Group rings into {outer, holes} polygons by nesting depth.
 * Containment is strict: rings that merely overlap stay separate solids,
 * which keeps every piece watertight (overlap is harmless for a modifier).
 */
export function groupRings(rings) {
  const keep = rings.filter(r => r.length >= 6 && Math.abs(signedArea(r)) > 1e-9);
  const inside = keep.map(() => []);
  for (let i = 0; i < keep.length; i++)
    for (let j = 0; j < keep.length; j++)
      if (i !== j && ringInside(keep[i], keep[j])) inside[i].push(j);
  const depth = inside.map(a => a.length);

  const polys = [];
  const slot = new Array(keep.length).fill(-1);
  keep.forEach((r, i) => {
    if (depth[i] % 2 === 0) { slot[i] = polys.length; polys.push({ outer: r, holes: [], idx: i }); }
  });
  keep.forEach((r, i) => {
    if (depth[i] % 2 === 0) return;
    let best = -1, bestD = -1;
    for (const j of inside[i]) {
      if (depth[j] % 2 === 0 && depth[j] > bestD) { best = j; bestD = depth[j]; }
    }
    if (best >= 0 && slot[best] >= 0) polys[slot[best]].holes.push(r);
  });
  return polys;
}

/* ------------------------------------------------------------------ */
/* 4. extrusion                                                        */
/* ------------------------------------------------------------------ */

/**
 * Build a solid prism mesh from grouped polygons.
 * map(x, y) -> [X, Y] places 2-D coordinates into the target plane.
 * Winding is corrected so faces point outwards even when map mirrors.
 */

/**
 * Split vertices where the cap triangulation pinches (two fans meeting at one
 * point, as in outline icons drawn with a zero-width slit). Without this the
 * side walls meet in a single edge used by four faces -- Bambu Studio reports
 * it as a non-manifold edge.
 */
function splitPinchVertices(flat, idx) {
  const nT = idx.length / 3;
  const inc = new Map(), em = new Map();
  for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
    const v = idx[3 * t + k];
    let a = inc.get(v); if (!a) inc.set(v, a = []); a.push(t);
    const b = idx[3 * t + (k + 1) % 3];
    const key = v < b ? v + ':' + b : b + ':' + v;
    let l = em.get(key); if (!l) em.set(key, l = []); l.push(t);
  }
  const out = Array.from(idx), verts = Array.from(flat);
  for (const [v, ts] of inc) {
    if (ts.length < 2) continue;
    const set = new Set(ts), seen = new Set(), comps = [];
    for (const s of ts) {
      if (seen.has(s)) continue;
      const comp = [], stack = [s]; seen.add(s);
      while (stack.length) {
        const t = stack.pop(); comp.push(t);
        for (let k = 0; k < 3; k++) {
          const a = idx[3 * t + k], b = idx[3 * t + (k + 1) % 3];
          if (a !== v && b !== v) continue;
          const w = a === v ? b : a;
          const key = v < w ? v + ':' + w : w + ':' + v;
          for (const t2 of (em.get(key) || []))
            if (!seen.has(t2) && set.has(t2)) { seen.add(t2); stack.push(t2); }
        }
      }
      comps.push(comp);
    }
    for (let c = 1; c < comps.length; c++) {
      const nv = verts.length / 2;
      verts.push(flat[2 * v], flat[2 * v + 1]);
      for (const t of comps[c]) for (let k = 0; k < 3; k++) if (out[3 * t + k] === v) out[3 * t + k] = nv;
    }
  }
  return { flat: verts, idx: out };
}

export function extrude(polys, z0, z1, map) {
  const verts = [];
  const tris = [];
  const addV = (x, y, z) => { verts.push(x, y, z); return verts.length / 3 - 1; };
  const addT = (a, b, c) => { tris.push(a, b, c); };

  for (const poly of polys) {
    // 1. map every ring into the target plane, then force orientation:
    //    outer CCW, holes CW -- so caps and walls end up facing outwards
    //    no matter what the SVG winding or a mirrored placement does.
    const mapRing = (p, wantPositive) => {
      const o = new Array(p.length);
      for (let i = 0; i < p.length; i += 2) {
        const [X, Y] = map(p[i], p[i + 1]);
        o[i] = X; o[i + 1] = Y;
      }
      const pos = signedArea(o) > 0;
      if (pos !== wantPositive) {
        const r = [];
        for (let i = o.length - 2; i >= 0; i -= 2) r.push(o[i], o[i + 1]);
        return r;
      }
      return o;
    };
    const ringPts = [mapRing(poly.outer, true), ...poly.holes.map(h => mapRing(h, false))]
      .map(cleanRing).filter(r => r.length >= 6);
    if (!ringPts.length) continue;

    let flat = [];
    const holeIdx = [];
    for (let r = 0; r < ringPts.length; r++) {
      if (r > 0) holeIdx.push(flat.length / 2);
      const p = ringPts[r];
      for (let i = 0; i < p.length; i += 2) flat.push(p[i], p[i + 1]);
    }
    let idx = earcut(flat, holeIdx, 2);
    if (!idx.length) continue;
    ({ flat, idx } = splitPinchVertices(flat, idx));

    const n = flat.length / 2;
    const bot = [], top = [];
    for (let i = 0; i < n; i++) {
      bot.push(addV(flat[2 * i], flat[2 * i + 1], z0));
      top.push(addV(flat[2 * i], flat[2 * i + 1], z1));
    }
    // caps: earcut preserves the (now CCW) input orientation
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      addT(top[a], top[b], top[c]);      // +Z
      addT(bot[a], bot[c], bot[b]);      // -Z
    }
    // walls: derive the outline from the triangulation itself, so the solid
    // closes even when the source path self-touches (slits, outline icons).
    const seen = new Map();
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]];
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3];
        const key = a < b ? a + ':' + b : b + ':' + a;
        const e = seen.get(key);
        if (e) e.n++; else seen.set(key, { a, b, n: 1 });
      }
    }
    for (const e of seen.values()) {
      if (e.n !== 1) continue;                 // interior edge
      const a = e.a, b = e.b;                  // cap edge runs a -> b on top
      addT(top[b], top[a], bot[a]);
      addT(top[b], bot[a], bot[b]);
    }
  }
  return { verts, tris };
}

/** Bounding box of a set of rings. */
export function ringsBBox(rings) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i];
    if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1];
  }
  if (!isFinite(x0)) return null;
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/** Translate + uniform-scale a list of rings. */
export function transformRings(rings, s, dx, dy) {
  return rings.map(r => {
    const o = new Array(r.length);
    for (let i = 0; i < r.length; i += 2) { o[i] = r[i] * s + dx; o[i + 1] = r[i + 1] * s + dy; }
    return o;
  });
}
