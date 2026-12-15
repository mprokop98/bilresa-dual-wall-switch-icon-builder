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

/** Outline of the highest flat face, as an ordered loop of [x,y] points. */
function topOutline(verts, tris, topZ, eps = 1e-3) {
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
  if (!bnd.length) return null;
  const next = new Map();
  for (const e of bnd) next.set(e.a, e.b);
  const loop = [];
  let cur = bnd[0].a;
  for (let i = 0; i < bnd.length + 2; i++) {
    loop.push([verts[3 * cur], verts[3 * cur + 1]]);
    const nx = next.get(cur);
    if (nx === undefined || nx === bnd[0].a) break;
    cur = nx;
  }
  return loop.length >= 3 ? loop : null;
}

/**
 * Inspect a Bambu 3MF and describe every button that carries an SVG icon.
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
  // build items -> handedness of each placed object
  const buildXf = {};
  for (const it of main.matchAll(/<item\b[^>]*>/g)) {
    const oid = (/objectid="(\d+)"/.exec(it[0]) || [, ''])[1];
    buildXf[oid] = parseXf((/transform="([^"]*)"/.exec(it[0]) || [, ''])[1]);
  }

  const buttons = [];
  for (const om of settings.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/g)) {
    const objId = om[1], body = om[2];
    const parts = [...body.matchAll(/<part id="(\d+)" subtype="(\w+)">([\s\S]*?)<\/part>/g)]
      .map(p => ({ id: p[1], subtype: p[2], body: p[3], raw: p[0] }));
    const mod = parts.find(p => p.subtype === 'modifier_part');
    const base = parts.find(p => p.subtype === 'normal_part');
    if (!mod || !base) continue;

    const comps = objComponents[objId] || [];
    const baseComp = comps.find(c => c.objectid === base.id);
    const modComp = comps.find(c => c.objectid === mod.id);
    if (!baseComp || !modComp) continue;

    const subXml = strFromU8(files[baseComp.path]);
    const bm = readMesh(subXml, base.id);
    if (!bm) continue;

    // button mesh in object space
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

    // original icon position tells us which way is "down" on the wall
    const mmRaw = readMesh(strFromU8(files[modComp.path]), mod.id);
    let downSign = 1;
    if (mmRaw && mmRaw.verts.length) {
      let iy0 = Infinity, iy1 = -Infinity;
      for (let i = 0; i < mmRaw.verts.length; i += 3) {
        const p = applyXf(modComp.xf, [mmRaw.verts[i], mmRaw.verts[i + 1], mmRaw.verts[i + 2]]);
        iy0 = Math.min(iy0, p[1]); iy1 = Math.max(iy1, p[1]);
      }
      downSign = ((iy0 + iy1) / 2 - cy) >= 0 ? 1 : -1;
    }

    // the long edge with rounded corners faces away from the seam
    const outline = topOutline(bv, bm.tris, topZ) || [];
    const span = (sel) => {
      let a = Infinity, b = -Infinity;
      for (const p of outline) if (sel(p[0])) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
      return b - a;
    };
    const spanMin = span(x => Math.abs(x - x0) < 0.05);
    const spanMax = span(x => Math.abs(x - x1) < 0.05);
    const outerSign = (spanMax < spanMin) ? 1 : -1;   // rounded side = outer

    const hand = Math.sign(detXf(buildXf[objId] || { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] }) * detXf(baseComp.xf)) || 1;
    const isLeft = hand * outerSign * downSign > 0;

    buttons.push({
      objId, basePartId: base.id, modPartId: mod.id,
      subPath: modComp.path, modXf: modComp.xf,
      topZ, cx, cy, outerSign, downSign, isLeft,
      width: x1 - x0, height: y1 - y0,
      // outline in wall coordinates (origin = face centre, +x right, +y up)
      outline: outline.map(([x, y]) => [
        (isLeft ? -outerSign : outerSign) * (x - cx),
        -downSign * (y - cy),
      ]),
    });
  }
  buttons.sort((a, b) => (a.isLeft === b.isLeft) ? 0 : (a.isLeft ? -1 : 1));
  return buttons;
}

/** wall coords (mm, origin = face centre, +x right, +y up) -> object space */
export function wallToObject(btn) {
  const sx = btn.isLeft ? -btn.outerSign : btn.outerSign;
  const sy = -btn.downSign;
  return (wx, wy) => [sx * wx + btn.cx, sy * wy + btn.cy];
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
 * jobs: [{ button, parts: [{ filament, verts, tris }] }], verts in OBJECT space.
 * colors: optional array of filament colours (slot 1 first).
 */
export function patch(files, jobs, colors) {
  const out = {};
  for (const k of Object.keys(files)) out[k] = files[k];

  let nextId = maxObjectId(out) + 1;
  let main = strFromU8(out['3D/3dmodel.model']);
  let settings = strFromU8(out['Metadata/model_settings.config']);

  for (const job of jobs) {
    const b = job.button;
    const inv = invXf(b.modXf);
    const flip = inv ? detXf(inv) < 0 : false;

    // object space -> the modifier object's own space, keeping faces outward
    const parts = job.parts.filter(p => p.tris.length).map(p => {
      const v = new Array(p.verts.length);
      for (let i = 0; i < p.verts.length; i += 3) {
        const q = inv ? applyXf(inv, [p.verts[i], p.verts[i + 1], p.verts[i + 2]])
                      : [p.verts[i], p.verts[i + 1], p.verts[i + 2]];
        v[i] = q[0]; v[i + 1] = q[1]; v[i + 2] = q[2];
      }
      let t = p.tris;
      if (flip) { t = new Array(p.tris.length); for (let i = 0; i < p.tris.length; i += 3) { t[i] = p.tris[i]; t[i + 1] = p.tris[i + 2]; t[i + 2] = p.tris[i + 1]; } }
      return { filament: p.filament, verts: v, tris: t };
    });

    let sub = strFromU8(out[b.subPath]);
    const objRe = new RegExp('(<object id="' + b.objId + '">[\\s\\S]*?</object>)');
    const partRe = new RegExp('<part id="' + b.modPartId + '" subtype="modifier_part">[\\s\\S]*?</part>');
    const partTpl = (partRe.exec(settings) || [])[0];
    const compRe = new RegExp('<component\\b[^>]*objectid="' + b.modPartId + '"[^>]*/>');
    const compTpl = (compRe.exec(main) || [])[0];
    if (!partTpl || !compTpl) throw new Error('Button ' + b.objId + ': icon placeholder not found.');

    const makePart = (id, p, i) => partTpl
      .replace(/<part id="\d+"/, `<part id="${id}"`)
      .replace(/\s*<BambuStudioShape\b[\s\S]*?\/>\s*/g, '\n      ')
      .replace(/(<metadata key="name" value=")[^"]*(")/, `$1Icons ${i + 1} (Filament ${p.filament})$2`)
      .replace(/(<metadata key="extruder" value=")\d+(")/, `$1${p.filament}$2`)
      .replace(/(<mesh_stat face_count=")\d+(")/, `$1${p.tris.length / 3}$2`);

    if (!parts.length) {
      // no icons on this button: drop the modifier entirely
      main = main.replace(compRe, '');
      settings = settings.replace(partRe, '');
      sub = sub.replace(new RegExp('<object[^>]*\\sid="' + b.modPartId + '"[\\s\\S]*?</object>\\s*'), '');
      out[b.subPath] = strToU8(sub);
      continue;
    }

    // first group reuses the existing modifier object/part/component
    const first = parts[0];
    const meshRe = new RegExp('(<object[^>]*\\sid="' + b.modPartId + '"[^>]*>)[\\s\\S]*?(</object>)');
    if (!meshRe.test(sub)) throw new Error('Icon object ' + b.modPartId + ' missing in ' + b.subPath);
    sub = sub.replace(meshRe, (_, open, close) => open + '\n' + meshXml(first.verts, first.tris) + '\n  ' + close);
    settings = settings.replace(objRe, blk => blk.replace(partRe, makePart(b.modPartId, first, 0)));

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
        new RegExp('(<part id="' + b.modPartId + '" subtype="modifier_part">[\\s\\S]*?</part>)'),
        (_, keep) => keep + '\n    ' + extraParts.join('\n    ')));
    }
    out[b.subPath] = strToU8(sub);
  }

  out['3D/3dmodel.model'] = strToU8(main);
  out['Metadata/model_settings.config'] = strToU8(settings);
  if (colors && colors.length) writeFilaments(out, colors);

  return zipSync(out, { level: 6 });
}

export { unzipSync, strFromU8, strToU8 };
