// Read a Bambu Studio 3MF, locate the icon buttons, swap the icon meshes back in.
import { unzipSync, zipSync, strToU8, strFromU8 } from './fflate.js';

/* -------------------------- small matrix helpers -------------------------- */

// 3MF stores a transform as "m00 m01 m02 m10 m11 m12 m20 m21 m22 t0 t1 t2",
// applied as row-vector * M + t.
export function parseXf(s) {
  const a = (s || '').trim().split(/\s+/).map(Number);
  if (a.length < 12 || a.some(v => !isFinite(v))) return { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
  return { m: a.slice(0, 9), t: a.slice(9, 12) };
}
export function applyXf(x, p) {
  const m = x.m, t = x.t;
  return [
    p[0] * m[0] + p[1] * m[3] + p[2] * m[6] + t[0],
    p[0] * m[1] + p[1] * m[4] + p[2] * m[7] + t[1],
    p[0] * m[2] + p[1] * m[5] + p[2] * m[8] + t[2],
  ];
}
export function detXf(x) {
  const m = x.m;
  return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
}
export function invXf(x) {
  const m = x.m, d = detXf(x);
  if (Math.abs(d) < 1e-12) return null;
  const i = [
    (m[4] * m[8] - m[5] * m[7]) / d, (m[2] * m[7] - m[1] * m[8]) / d, (m[1] * m[5] - m[2] * m[4]) / d,
    (m[5] * m[6] - m[3] * m[8]) / d, (m[0] * m[8] - m[2] * m[6]) / d, (m[2] * m[3] - m[0] * m[5]) / d,
    (m[3] * m[7] - m[4] * m[6]) / d, (m[1] * m[6] - m[0] * m[7]) / d, (m[0] * m[4] - m[1] * m[3]) / d,
  ];
  const t = x.t;
  const nt = [
    -(t[0] * i[0] + t[1] * i[3] + t[2] * i[6]),
    -(t[0] * i[1] + t[1] * i[4] + t[2] * i[7]),
    -(t[0] * i[2] + t[1] * i[5] + t[2] * i[8]),
  ];
  return { m: i, t: nt };
}

/* ------------------------------- 3MF reading ------------------------------ */

function readMesh(xml, objectId) {
  const re = new RegExp('<object[^>]*\\sid="' + objectId + '"[\\s\\S]*?</object>', '');
  const m = re.exec(xml);
  if (!m) return null;
  const block = m[0];
  const verts = [];
  for (const v of block.matchAll(/<vertex\s+x="([^"]*)"\s+y="([^"]*)"\s+z="([^"]*)"/g))
    verts.push(+v[1], +v[2], +v[3]);
  const tris = [];
  for (const t of block.matchAll(/<triangle\s+v1="(\d+)"\s+v2="(\d+)"\s+v3="(\d+)"/g))
    tris.push(+t[1], +t[2], +t[3]);
  return { verts, tris };
}

/**
 * Outlines of the highest flat face, as ordered loops of [x,y] points.
 * A face can fall into several loops: the four-button conversion has a
 * dividing groove that splits the top face into an upper and a lower half.
 */
function topOutlines(verts, tris, topZ, eps = 1e-3) {
  const onTop = i => Math.abs(verts[3 * i + 2] - topZ) < eps;
  const edges = new Map();
  for (let i = 0; i < tris.length; i += 3) {
    const t = [tris[i], tris[i + 1], tris[i + 2]];
    if (!t.every(onTop)) continue;
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3];
      const key = a < b ? a + ':' + b : b + ':' + a;
      const e = edges.get(key);
      if (e) e.n++; else edges.set(key, { a, b, n: 1 });
    }
  }
  const bnd = [...edges.values()].filter(e => e.n === 1);
  if (!bnd.length) return [];

  const next = new Map();
  for (const e of bnd) {
    let l = next.get(e.a); if (!l) next.set(e.a, l = []);
    l.push(e.b);
  }
  const unused = new Set(bnd.map(e => e.a + ':' + e.b));
  const loops = [];
  for (const start of bnd) {
    if (!unused.has(start.a + ':' + start.b)) continue;
    const loop = [];
    let cur = start.a;
    for (let guard = 0; guard <= bnd.length; guard++) {
      loop.push([verts[3 * cur], verts[3 * cur + 1]]);
      const outs = next.get(cur) || [];
      let nx = null;
      for (const o of outs) {
        const k = cur + ':' + o;
        if (unused.has(k)) { unused.delete(k); nx = o; break; }
      }
      if (nx === null || nx === start.a) break;
      cur = nx;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/**
 * Inspect a Bambu 3MF and describe every button that carries an SVG icon.
 * Everything is derived from the file itself, so a later model revision
 * with different ids or placement still works.
 */
/**
 * Inspect a Bambu 3MF and describe every button that carries SVG icons.
 * A button may hold several icon zones (the four-button conversion splits
 * each printed rocker into an upper and a lower pressable half), so every
 * button returns a list of zones rather than a single icon slot.
 * Everything is derived from the file itself, so a later model revision
 * with different ids or placement still works.
 */
export function analyze(files) {
  const settings = strFromU8(files['Metadata/model_settings.config']);
  const main = strFromU8(files['3D/3dmodel.model']);

  // object id -> list of components {path, objectid, xf}
  const objComponents = {};
  for (const om of main.matchAll(/<object[^>]*\sid="(\d+)"[\s\S]*?<\/object>/g)) {
    const id = /\sid="(\d+)"/.exec(om[0])[1];
    const comps = [];
    for (const c of om[0].matchAll(/<component\b[^>]*>/g)) {
      const path = (/p:path="([^"]*)"/.exec(c[0]) || [, ''])[1].replace(/^\//, '');
      const oid = (/objectid="(\d+)"/.exec(c[0]) || [, ''])[1];
      const xf = parseXf((/transform="([^"]*)"/.exec(c[0]) || [, ''])[1]);
      comps.push({ path, objectid: oid, xf, raw: c[0] });
    }
    if (comps.length) objComponents[id] = comps;
  }
  const buildXf = {};
  for (const it of main.matchAll(/<item\b[^>]*>/g)) {
    const oid = (/objectid="(\d+)"/.exec(it[0]) || [, ''])[1];
    buildXf[oid] = parseXf((/transform="([^"]*)"/.exec(it[0]) || [, ''])[1]);
  }

  const raw = [];
  for (const om of settings.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/g)) {
    const objId = om[1], body = om[2];
    const parts = [...body.matchAll(/<part id="(\d+)" subtype="(\w+)">([\s\S]*?)<\/part>/g)]
      .map(p => ({ id: p[1], subtype: p[2], name: (/<metadata key="name" value="([^"]*)"/.exec(p[3]) || [, ''])[1] }));
    // a pairing code the builder wrote earlier is a modifier too, but it is
    // not an icon zone - without this the base would count as a button
    const mods = parts.filter(p => p.subtype === 'modifier_part' && !/^Matter code/.test(p.name));
    const base = parts.find(p => p.subtype === 'normal_part');
    if (!mods.length || !base) continue;

    const comps = objComponents[objId] || [];
    const baseComp = comps.find(c => c.objectid === base.id);
    if (!baseComp) continue;
    const bm = readMesh(strFromU8(files[baseComp.path]), base.id);
    if (!bm) continue;

    const bv = [];
    for (let i = 0; i < bm.verts.length; i += 3) {
      const p = applyXf(baseComp.xf, [bm.verts[i], bm.verts[i + 1], bm.verts[i + 2]]);
      bv.push(p[0], p[1], p[2]);
    }
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < bv.length; i += 3) {
      x0 = Math.min(x0, bv[i]); x1 = Math.max(x1, bv[i]);
      y0 = Math.min(y0, bv[i + 1]); y1 = Math.max(y1, bv[i + 1]);
      z0 = Math.min(z0, bv[i + 2]); z1 = Math.max(z1, bv[i + 2]);
    }
    const topZ = z1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;

    // every modifier part is one icon zone; remember where it sat
    const zones = [];
    for (const mod of mods) {
      const modComp = comps.find(c => c.objectid === mod.id);
      if (!modComp) continue;
      const mm = readMesh(strFromU8(files[modComp.path]), mod.id);
      let objCY = cy;
      if (mm && mm.verts.length) {
        let a = Infinity, b = -Infinity;
        for (let i = 0; i < mm.verts.length; i += 3) {
          const p = applyXf(modComp.xf, [mm.verts[i], mm.verts[i + 1], mm.verts[i + 2]]);
          a = Math.min(a, p[1]); b = Math.max(b, p[1]);
        }
        objCY = (a + b) / 2;
      }
      zones.push({ modPartId: mod.id, subPath: modComp.path, modXf: modComp.xf, objCY });
    }
    if (!zones.length) continue;

    // one zone sitting off-centre tells us which way is "down" on the wall;
    // with several symmetric zones there is no such cue, so assume +y is down
    const downSign = zones.length === 1
      ? ((zones[0].objCY - cy) >= 0 ? 1 : -1)
      : 1;

    // the long edge with rounded corners faces away from the seam
    const outlines = topOutlines(bv, bm.tris, topZ);
    const pts = outlines.flat();
    const span = (sel) => {
      let a = Infinity, b = -Infinity;
      for (const p of pts) if (sel(p[0])) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
      return b - a;
    };
    const outerSign = (span(x => Math.abs(x - x1) < 0.05) < span(x => Math.abs(x - x0) < 0.05)) ? 1 : -1;
    const hand = Math.sign(detXf(buildXf[objId] || { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] }) * detXf(baseComp.xf)) || 1;

    raw.push({ objId, basePartId: base.id, basePath: baseComp.path, topZ, cx, cy,
               width: x1 - x0, height: y1 - y0, outerSign, downSign, hand, outlines, zones });
  }

  if (!raw.length) return [];

  // Two printed pieces make the switch front. Either they are mirror images
  // of each other (the dual conversion) or the very same part, with the one
  // on the right turned 180 degrees (the four-button conversion).
  const mirrored = raw.length < 2 || raw.some(b => b.hand !== raw[0].hand);
  raw.forEach((b, i) => {
    b.isLeft = mirrored ? (b.hand * b.outerSign * b.downSign > 0) : (i === 0);
    b.flipY = !mirrored && !b.isLeft;
  });
  raw.sort((a, b) => (a.isLeft === b.isLeft) ? 0 : (a.isLeft ? -1 : 1));

  for (const b of raw) {
    b.sx = (b.isLeft ? -1 : 1) * b.outerSign;
    b.sy = (b.flipY ? 1 : -1) * b.downSign;
    b.outlines = b.outlines.map(loop => loop.map(([x, y]) => [b.sx * (x - b.cx), b.sy * (y - b.cy)]));
    // split the face into one band per zone, top band first
    const n = b.zones.length, bandH = b.height / n;
    b.zones.forEach(z => { z.wallCY = b.sy * (z.objCY - b.cy); });
    b.zones.sort((p, q) => q.wallCY - p.wallCY);
    b.zones.forEach((z, i) => {
      z.index = i;
      z.bandH = bandH;
      z.bandCY = b.height / 2 - (i + 0.5) * bandH;
      z.button = b;
    });
  }
  return raw;
}

/** Every icon zone of every button, in reading order (left top first). */
export function allZones(buttons) {
  const out = [];
  for (const b of buttons) for (const z of b.zones) out.push(z);
  return out;
}

/** wall coords (mm, origin = face centre, +x right, +y up) -> object space */
export function wallToObject(btn) {
  return (wx, wy) => [btn.sx * wx + btn.cx, btn.sy * wy + btn.cy];
}


/* --------------------------- base plate detection ------------------------- */

/**
 * The switch body ("base") objects: they carry no icon zones, and their part
 * is named like a base. Returns the mesh in object space so the page can draw
 * it and work out how high the surface is under a label.
 */
export function findBases(files) {
  const settings = strFromU8(files['Metadata/model_settings.config']);
  const main = strFromU8(files['3D/3dmodel.model']);
  const out = [];
  for (const om of settings.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/g)) {
    const objId = om[1], body = om[2];
    if (/subtype="modifier_part"/.test(body)) continue;
    const part = /<part id="(\d+)" subtype="normal_part">([\s\S]*?)<\/part>/.exec(body);
    if (!part) continue;
    const nameM = /<metadata key="name" value="([^"]*)"/.exec(part[2]) || /<metadata key="name" value="([^"]*)"/.exec(body);
    const name = nameM ? nameM[1] : '';
    if (!/base/i.test(name)) continue;

    const objBlk = new RegExp('<object[^>]*\\sid="' + objId + '"[^>]*>[\\s\\S]*?</object>').exec(main);
    if (!objBlk) continue;
    const comp = [...objBlk[0].matchAll(/<component\b[^>]*>/g)]
      .map(c => ({ raw: c[0], oid: (/objectid="(\d+)"/.exec(c[0]) || [, ''])[1],
                   path: (/p:path="([^"]*)"/.exec(c[0]) || [, ''])[1].replace(/^\//, ''),
                   xf: parseXf((/transform="([^"]*)"/.exec(c[0]) || [, ''])[1]) }))
      .find(c => c.oid === part[1]);
    if (!comp) continue;
    const mesh = readMesh(strFromU8(files[comp.path]), part[1]);
    if (!mesh) continue;

    const verts = new Float64Array(mesh.verts.length);
    for (let i = 0; i < mesh.verts.length; i += 3) {
      const p = applyXf(comp.xf, [mesh.verts[i], mesh.verts[i + 1], mesh.verts[i + 2]]);
      verts[i] = p[0]; verts[i + 1] = p[1]; verts[i + 2] = p[2];
    }
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < verts.length; i += 3) {
      x0 = Math.min(x0, verts[i]); x1 = Math.max(x1, verts[i]);
      y0 = Math.min(y0, verts[i + 1]); y1 = Math.max(y1, verts[i + 1]);
      z0 = Math.min(z0, verts[i + 2]); z1 = Math.max(z1, verts[i + 2]);
    }
    out.push({ objId, partId: part[1], subPath: comp.path, name,
               verts, tris: mesh.tris, x0, x1, y0, y1, z0, z1 });
  }
  return out;
}

/**
 * Rasterise the part seen from +Z into a height grid, so looking up the
 * surface under a label and hunting for a free flat area are both cheap.
 */
export function buildHeightMap(base, cell = 0.5, side = 'front') {
  const wantTop = side !== 'back';
  const x0 = base.x0, y0 = base.y0;
  const nx = Math.max(1, Math.ceil((base.x1 - x0) / cell));
  const ny = Math.max(1, Math.ceil((base.y1 - y0) / cell));
  const z = new Float32Array(nx * ny).fill(NaN);
  const V = base.verts, T = base.tris;
  for (let i = 0; i < T.length; i += 3) {
    const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
    const ax = V[a], ay = V[a + 1], az = V[a + 2];
    const bx = V[b], by = V[b + 1], bz = V[b + 2];
    const cx = V[c], cy = V[c + 1], cz = V[c + 2];
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-9) continue;                       // edge-on
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / cell));
    const j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - y0) / cell));
    for (let j = j0; j <= j1; j++) {
      const py = y0 + (j + 0.5) * cell;
      for (let ii = i0; ii <= i1; ii++) {
        const px = x0 + (ii + 0.5) * cell;
        const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
        if (u < -1e-6) continue;
        const v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
        if (v < -1e-6) continue;
        const w = 1 - u - v;
        if (w < -1e-6) continue;
        const zz = u * az + v * bz + w * cz;
        const k = j * nx + ii;
        if (wantTop ? !(z[k] >= zz) : !(z[k] <= zz)) z[k] = zz;
      }
    }
  }
  return { nx, ny, cell, x0, y0, z };
}

/** Surface height and flat coverage under a rectangle, from a height map. */
export function areaUnder(hm, cx, cy, w, h) {
  const i0 = Math.max(0, Math.floor((cx - w / 2 - hm.x0) / hm.cell));
  const i1 = Math.min(hm.nx - 1, Math.ceil((cx + w / 2 - hm.x0) / hm.cell));
  const j0 = Math.max(0, Math.floor((cy - h / 2 - hm.y0) / hm.cell));
  const j1 = Math.min(hm.ny - 1, Math.ceil((cy + h / 2 - hm.y0) / hm.cell));
  const bucket = new Map();
  let total = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    total++;
    const v = hm.z[j * hm.nx + i];
    if (Number.isNaN(v)) continue;
    const key = Math.round(v * 20) / 20;
    bucket.set(key, (bucket.get(key) || 0) + 1);
  }
  if (!total) return { z: null, cover: 0 };
  let bestK = null, bestN = 0;
  for (const [k, n] of bucket) if (n > bestN) { bestN = n; bestK = k; }
  return { z: bestK, cover: total ? bestN / total : 0 };
}

/** Best free spot for a w x h label: flat, and as exposed as possible. */
export function findSpot(hm, w, h, side = 'front', yLo = -Infinity, yHi = Infinity) {
  const step = Math.max(1, hm.cell * 2);
  let best = null;
  const cy0 = Math.max(hm.y0 + h / 2 + 2, yLo + h / 2);
  const cy1 = Math.min(hm.y0 + hm.ny * hm.cell - h / 2 - 2, yHi - h / 2);
  for (let cy = cy0; cy <= cy1; cy += step) {
    for (let cx = hm.x0 + w / 2 + 2; cx <= hm.x0 + hm.nx * hm.cell - w / 2 - 2; cx += step) {
      const a = areaUnder(hm, cx, cy, w + 1.2, h + 1.2);
      if (a.cover < 0.995 || a.z === null) continue;
      const score = (side === 'back' ? -a.z : a.z) * 10 - Math.abs(cx) * 0.05 - Math.abs(cy) * 0.02;
      if (!best || score > best.score) best = { x: cx, y: cy, z: a.z, score };
    }
  }
  return best;
}

/* ------------------------------ filament list ----------------------------- */

const SETTINGS = 'Metadata/project_settings.config';
// per-print-mode / per-extruder vectors that happen to have the same length
const NOT_PER_FILAMENT = /^(machine_|extruder_|start_end_points$|default_filament_profile$)/;

/** Colours of the filament slots defined in the project. */
export function readFilaments(files) {
  try {
    const cfg = JSON.parse(strFromU8(files[SETTINGS]));
    const c = cfg.filament_colour;
    if (Array.isArray(c) && c.length) return c.map(v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#cccccc');
  } catch (e) { }
  return ['#ffffff', '#a4aaac'];
}

/** Set the colours of slot 1..n, growing the project's filament list if needed. */
function writeFilaments(files, colors) {
  let cfg;
  try { cfg = JSON.parse(strFromU8(files[SETTINGS])); } catch (e) { return; }
  const old = Array.isArray(cfg.filament_colour) ? cfg.filament_colour.length : 0;
  if (!old) return;
  const n = Math.max(old, colors.length);

  if (n > old) {
    for (const k of Object.keys(cfg)) {
      const v = cfg[k];
      if (!Array.isArray(v) || v.length !== old || NOT_PER_FILAMENT.test(k)) continue;
      while (cfg[k].length < n) cfg[k].push(v[old - 1]);
    }
    // purge tables are n x n and 2n
    const fm = cfg.flush_volumes_matrix;
    if (Array.isArray(fm) && fm.length === old * old) {
      const out = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
        out.push(i === j ? '0' : (i < old && j < old ? fm[i * old + j] : '140'));
      cfg.flush_volumes_matrix = out;
    }
    const fv = cfg.flush_volumes_vector;
    if (Array.isArray(fv) && fv.length === old * 2) {
      const out = fv.slice();
      while (out.length < n * 2) out.push(fv[fv.length - 1]);
      cfg.flush_volumes_vector = out;
    }
  }
  for (let i = 0; i < n; i++) {
    const c = (colors[i] || cfg.filament_colour[i] || '#cccccc').toUpperCase();
    cfg.filament_colour[i] = c;
    if (Array.isArray(cfg.filament_multi_colour)) cfg.filament_multi_colour[i] = c;
  }
  files[SETTINGS] = strToU8(JSON.stringify(cfg, null, 4));

  // plate-level per-filament vectors in model_settings.config
  if (n > old) {
    let ms = strFromU8(files['Metadata/model_settings.config']);
    ms = ms.replace(/<metadata key="(filament_maps|filament_volume_maps)" value="([^"]*)"\/>/g, (m, key, val) => {
      const parts = val.trim().split(/\s+/);
      if (parts.length !== old) return m;
      while (parts.length < n) parts.push(parts[parts.length - 1]);
      return `<metadata key="${key}" value="${parts.join(' ')}"/>`;
    });
    files['Metadata/model_settings.config'] = strToU8(ms);
  }
}

/* ------------------------------- 3MF writing ------------------------------ */

const hex = n => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
const uuid = () => `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;

function meshXml(verts, tris) {
  const v = [];
  for (let i = 0; i < verts.length; i += 3)
    v.push(`     <vertex x="${+verts[i].toFixed(6)}" y="${+verts[i + 1].toFixed(6)}" z="${+verts[i + 2].toFixed(6)}"/>`);
  const t = [];
  for (let i = 0; i < tris.length; i += 3)
    t.push(`     <triangle v1="${tris[i]}" v2="${tris[i + 1]}" v3="${tris[i + 2]}"/>`);
  return `   <mesh>\n    <vertices>\n${v.join('\n')}\n    </vertices>\n    <triangles>\n${t.join('\n')}\n    </triangles>\n   </mesh>`;
}

/** Highest object id used anywhere in the package. */
function maxObjectId(files) {
  let max = 0;
  for (const k of Object.keys(files)) {
    if (!/\.model$/.test(k)) continue;
    for (const m of strFromU8(files[k]).matchAll(/<object[^>]*\sid="(\d+)"/g)) max = Math.max(max, +m[1]);
  }
  return max;
}

/**
 * Write the icon geometry back into the archive.
 * jobs: [{ zone, parts: [{ filament, verts, tris }] }], verts in OBJECT space.
 * colors: optional array of filament colours (slot 1 first).
 */
/** A 0.1 mm tetrahedron - small enough to change nothing in the print. */
function speck(x, y, z, s = 0.05) {
  return {
    filament: 1, empty: true,
    verts: [x + s, y + s, z + s, x - s, y - s, z + s, x - s, y + s, z - s, x + s, y - s, z - s],
    tris: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3],
  };
}

export function patch(files, jobs, colors, labels) {
  const out = {};
  for (const k of Object.keys(files)) out[k] = files[k];

  let nextId = maxObjectId(out) + 1;
  let main = strFromU8(out['3D/3dmodel.model']);
  let settings = strFromU8(out['Metadata/model_settings.config']);

  for (const job of jobs) {
    const z = job.zone, b = z.button;
    const inv = invXf(z.modXf);
    const flip = inv ? detXf(inv) < 0 : false;

    // object space -> the modifier object's own space, keeping faces outward
    const toLocal = p => {
      const v = new Array(p.verts.length);
      for (let i = 0; i < p.verts.length; i += 3) {
        const q = inv ? applyXf(inv, [p.verts[i], p.verts[i + 1], p.verts[i + 2]])
                      : [p.verts[i], p.verts[i + 1], p.verts[i + 2]];
        v[i] = q[0]; v[i + 1] = q[1]; v[i + 2] = q[2];
      }
      let t = p.tris;
      if (flip) { t = new Array(p.tris.length); for (let i = 0; i < p.tris.length; i += 3) { t[i] = p.tris[i]; t[i + 1] = p.tris[i + 2]; t[i + 2] = p.tris[i + 1]; } }
      return { filament: p.filament, empty: p.empty, verts: v, tris: t };
    };
    const parts = job.parts.filter(p => p.tris.length).map(toLocal);
    // An empty zone keeps its placeholder: a speck in the button's own
    // filament, which prints as nothing but lets the builder find the zone
    // again when the exported file is loaded back in.
    if (!parts.length) parts.push(toLocal(speck(b.cx, z.objCY, b.topZ - 0.2)));

    let sub = strFromU8(out[z.subPath]);
    const objRe = new RegExp('(<object id="' + b.objId + '">[\\s\\S]*?</object>)');
    const partRe = new RegExp('<part id="' + z.modPartId + '" subtype="modifier_part">[\\s\\S]*?</part>');
    const partTpl = (partRe.exec(settings) || [])[0];
    const compRe = new RegExp('<component\\b[^>]*objectid="' + z.modPartId + '"[^>]*/>');
    const compTpl = (compRe.exec(main) || [])[0];
    if (!partTpl || !compTpl) throw new Error('Button ' + b.objId + ': icon placeholder not found.');

    const makePart = (id, p, i) => partTpl
      .replace(/<part id="\d+"/, `<part id="${id}"`)
      .replace(/\s*<BambuStudioShape\b[\s\S]*?\/>\s*/g, '\n      ')
      .replace(/(<metadata key="name" value=")[^"]*(")/,
        p.empty ? `$1Icons z${z.index + 1} (empty)$2`
                : `$1Icons z${z.index + 1}.${i + 1} (Filament ${p.filament})$2`)
      .replace(/(<metadata key="extruder" value=")\d+(")/, `$1${p.filament}$2`)
      .replace(/(<mesh_stat face_count=")\d+(")/, `$1${p.tris.length / 3}$2`);

    // first group reuses the existing modifier object/part/component
    const first = parts[0];
    const meshRe = new RegExp('(<object[^>]*\\sid="' + z.modPartId + '"[^>]*>)[\\s\\S]*?(</object>)');
    if (!meshRe.test(sub)) throw new Error('Icon object ' + z.modPartId + ' missing in ' + z.subPath);
    sub = sub.replace(meshRe, (_, open, close) => open + '\n' + meshXml(first.verts, first.tris) + '\n  ' + close);
    settings = settings.replace(objRe, blk => blk.replace(partRe, makePart(z.modPartId, first, 0)));

    // further groups: clone object + component + part with fresh ids
    const extraObjs = [], extraComps = [], extraParts = [];
    for (let i = 1; i < parts.length; i++) {
      const id = nextId++;
      extraObjs.push(`  <object id="${id}" p:UUID="${uuid()}" type="model">\n${meshXml(parts[i].verts, parts[i].tris)}\n  </object>`);
      extraComps.push(compTpl.replace(/objectid="\d+"/, `objectid="${id}"`).replace(/p:UUID="[^"]*"/, `p:UUID="${uuid()}"`));
      extraParts.push(makePart(id, parts[i], i));
    }
    if (extraObjs.length) {
      sub = sub.replace('</resources>', extraObjs.join('\n') + '\n </resources>');
      main = main.replace(compTpl, compTpl + '\n    ' + extraComps.join('\n    '));
      settings = settings.replace(objRe, blk => blk.replace(
        new RegExp('(<part id="' + z.modPartId + '" subtype="modifier_part">[\\s\\S]*?</part>)'),
        (_, keep) => keep + '\n    ' + extraParts.join('\n    ')));
    }
    out[z.subPath] = strToU8(sub);
  }

  // labels engraved into a base plate get a brand new modifier part
  for (const lab of labels || []) {
    const base = lab.base;
    const parts = (lab.parts || []).filter(p => p.tris.length);
    if (!parts.length) continue;

    const objBlkRe = new RegExp('(<object[^>]*\\sid="' + base.objId + '"[^>]*>[\\s\\S]*?)(</components>)');
    if (!objBlkRe.test(main)) continue;
    const anyComp = /<component\b[^>]*\/>/.exec(
      (new RegExp('<object[^>]*\\sid="' + base.objId + '"[^>]*>[\\s\\S]*?</object>').exec(main) || [''])[0]);
    const tplPart = /<part id="\d+" subtype="modifier_part">[\s\S]*?<\/part>/.exec(settings);
    if (!anyComp || !tplPart) continue;

    let sub = strFromU8(out[base.subPath]);
    const newObjs = [], newComps = [], newParts = [];
    parts.forEach((p, i) => {
      const id = nextId++;
      newObjs.push(`  <object id="${id}" p:UUID="${uuid()}" type="model">\n${meshXml(p.verts, p.tris)}\n  </object>`);
      newComps.push(anyComp[0]
        .replace(/objectid="\d+"/, `objectid="${id}"`)
        .replace(/p:UUID="[^"]*"/, `p:UUID="${uuid()}"`)
        .replace(/transform="[^"]*"/, 'transform="1 0 0 0 1 0 0 0 1 0 0 0"'));
      newParts.push(tplPart[0]
        .replace(/<part id="\d+"/, `<part id="${id}"`)
        .replace(/\s*<BambuStudioShape\b[\s\S]*?\/>\s*/g, '\n      ')
        .replace(/(<metadata key="name" value=")[^"]*(")/, `$1${lab.name || 'Label'}${parts.length > 1 ? ' ' + (i + 1) : ''}$2`)
        .replace(/(<metadata key="matrix" value=")[^"]*(")/, '$11 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1$2')
        .replace(/(<metadata key="extruder" value=")\d+(")/, `$1${p.filament}$2`)
        .replace(/(<mesh_stat face_count=")\d+(")/, `$1${p.tris.length / 3}$2`));
    });
    sub = sub.replace('</resources>', newObjs.join('\n') + '\n </resources>');
    out[base.subPath] = strToU8(sub);
    main = main.replace(objBlkRe, (_, head, close) => head + '    ' + newComps.join('\n    ') + '\n   ' + close);
    const objRe = new RegExp('(<object id="' + base.objId + '">[\\s\\S]*?)(</object>)');
    settings = settings.replace(objRe, (_, head, close) => head + '  ' + newParts.join('\n    ') + '\n  ' + close);
  }

  out['3D/3dmodel.model'] = strToU8(main);
  out['Metadata/model_settings.config'] = strToU8(settings);
  evenLayerRanges(out, settings);
  if (colors && colors.length) writeFilaments(out, colors);

  return zipSync(out, { level: 6 });
}

/**
 * Give every object the same height ranges.
 *
 * The model carries a height range modifier (finer layers, one wall) on some
 * objects but not on others. Bambu Studio reads that as different variable
 * layer heights and then refuses to build a prime tower, so a multi-colour
 * plate cannot hold the base and the buttons at once. Copy the ranges the
 * file already uses onto the objects that lack them, and drop the ones that
 * belong to objects the file no longer has.
 */
function evenLayerRanges(out, settings) {
  const path = 'Metadata/layer_config_ranges.xml';
  if (!out[path]) return;
  const xml = strFromU8(out[path]);
  const have = new Map();
  for (const m of xml.matchAll(/<object id="(\d+)"\s*>([\s\S]*?)<\/object>/g))
    have.set(m[1], m[2].replace(/^\s*\n|\s+$/g, ''));
  if (!have.size) return;

  const ids = [...settings.matchAll(/<object id="(\d+)"/g)].map(m => m[1]);
  if (!ids.length) return;

  // the block most objects already use wins
  const tally = new Map();
  for (const id of ids) {
    const b = have.get(id);
    if (b) tally.set(b, (tally.get(b) || 0) + 1);
  }
  if (!tally.size) return;
  const block = [...tally].sort((a, b) => b[1] - a[1])[0][0];
  if (ids.every(id => have.get(id) === block)) return;

  const body = ids.map(id => ' <object id="' + id + '">\n' + block + '\n </object>').join('\n');
  out[path] = strToU8('<?xml version="1.0" encoding="utf-8"?>\n<objects>\n' + body + '\n</objects>\n');
}

export { unzipSync, strFromU8, strToU8 };
