import { unzipSync, strFromU8 } from '../lib/fflate.js';
import { analyze, patch, wallToObject, readFilaments, allZones, findBases, buildHeightMap, areaUnder, findSpot } from '../lib/threemf.js';
import { flattenPath, svgToRings, extrude, ringsBBox } from '../lib/geom.js';
import { composeButton, checkBounds, polysFor, usedFilaments } from '../lib/layout.js';
import { CURATED, CATEGORIES } from './icons-data.js';
import { PALETTE } from './palette.js';
import { textRings } from '../lib/text.js';

/* ------------------------------------------------------------------ state */

const NOMINAL = { w: 42.5, h: 85.2, r: 4 };
const MDI_URL = 'https://cdn.jsdelivr.net/npm/@mdi/js@7.4.47/mdi.js';

const defaults = () => ({
  style: { iconSize: 11, rowGap: 15, offsetY: 0, offsetX: 0, markerSize: 1.3, markerGap: 2.2, depth: 0.4 },
  align: 'bottom',
  autofit: true,
  view: 'face',
  labelStyle: { cap: 3, filament: 2, depth: 0.4, side: 'front' },
  labels: [{ text: '', x: 0, y: 0 }],
  filaments: ['#FFFFFF', '#A4AAAC'],
  markerFilament: 0,
  zonesPerButton: 1,
  zones: [
    { rows: [
      { icon: { n: 'mdiLightbulbOn' }, marker: 'tap1', filament: 2 },
      { icon: { n: 'mdiBrightness6' }, marker: 'tap2', filament: 2 },
      { icon: { n: 'mdiWeatherNight' }, marker: 'hold', filament: 2 } ] },
    { rows: [
      { icon: { n: 'mdiSofa' }, marker: 'tap1', filament: 2 },
      { icon: { n: 'mdiTelevision' }, marker: 'tap2', filament: 2 },
      { icon: { n: 'mdiPowerPlugOff' }, marker: 'hold', filament: 2 } ] },
  ],
  swap: false,
});

/** A fresh zone config, used when a file brings more zones than we have. */
const newZone = (i) => ({ rows: [{ icon: null, marker: 'none', filament: 2 }] });

/**
 * Grow or shrink the zone configs to match the loaded file.
 * Zones are stored column-major (left column first), so going from one zone
 * per button to two has to keep each column's config in its own column.
 */
/** One pairing code per IKEA module: the four-button base holds two. */
/** How many codes the loaded part needs - one per IKEA module. */
function labelCount() {
  return Math.max(1, Math.min(state.labels.length, state.zonesPerButton || 1));
}
/** Grow the list when a part needs more codes; never shrink it, or switching
 *  to the two-button file would throw the second code away. */
function fitLabels(n) {
  while (state.labels.length < n) state.labels.push({ text: '', x: 0, y: 0 });
}

function fitZones(perButton) {
  const was = Math.max(1, state.zonesPerButton || 1);
  if (perButton === was) return;
  const old = state.zones;
  const out = [];
  for (let col = 0; col < 2; col++)
    for (let i = 0; i < perButton; i++) {
      const prev = i < was ? old[col * was + i] : null;
      out.push(prev || newZone(out.length));
    }
  state.zones = out;
  state.zonesPerButton = perButton;
}

let state = defaults();
let project = null;          // { name, files, buttons }
let MDI = null;              // full icon set once loaded
let mdiFailed = false;
let ringCache = new Map();

const $ = s => document.querySelector(s);
const lumOf = c => { const h = String(c).replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16) || 0; return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const el = (t, cls, txt) => { const e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

/* ------------------------------------------------------------- persistence */

function save() {
  try { localStorage.setItem('bilresa-v2', JSON.stringify(state)); } catch (e) { }
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem('bilresa-v2') || 'null');
    if (s && (s.zones || s.sides)) {
      state = Object.assign(defaults(), s);
      state.style = Object.assign(defaults().style, s.style || {});
      if (!Array.isArray(state.filaments) || state.filaments.length < 2) state.filaments = defaults().filaments;
      if (!s.align) { state.align = 'bottom'; state.style.offsetY = 0; }   // migrate pre-alignment layouts
      if (!s.zones && s.sides) { state.zones = s.sides; state.zonesPerButton = 1; }   // migrate pre-zone layouts
      if (!state.zonesPerButton) state.zonesPerButton = Math.max(1, state.zones.length / 2);
      state.labelStyle = Object.assign(defaults().labelStyle, s.labelStyle || {});
      if (!Array.isArray(state.labels) || !state.labels.length) {
        const old = s.label;                                  // migrate the single-code layout
        state.labels = [old ? { text: old.text || '', x: old.x || 0, y: old.y || 0 } : { text: '', x: 0, y: 0 }];
        if (old) state.labelStyle = Object.assign(state.labelStyle, { cap: old.cap, filament: old.filament, side: old.side });
      }
      state.zones.forEach(z => (z.rows || (z.rows = [])).forEach(r => { if (!r.filament) r.filament = 2; }));
    }
  } catch (e) { }
}

/* ------------------------------------------------------------------ icons */

function iconPath(ref) {
  if (!ref) return null;
  if (ref.svg) return null;
  return (MDI && MDI[ref.n]) || CURATED[ref.n] || null;
}
function iconRings(ref) {
  if (!ref) return null;
  const key = ref.svg ? 'c:' + ref.id : 'm:' + ref.n;
  if (ringCache.has(key)) return ringCache.get(key);
  let rings = null;
  if (ref.svg) rings = svgToRings(ref.svg, 0.02).rings;
  else { const d = iconPath(ref); if (d) rings = flattenPath(d, 0.02); }
  const r = rings && rings.length ? { rings } : null;
  // The full MDI set is fetched lazily, so a miss may just be a download that
  // has not finished. Remembering it would leave the icon blank for good.
  if (r || ref.svg || MDI || mdiFailed) ringCache.set(key, r);
  return r;
}

/** Names of configured icons that the loaded icon data cannot resolve yet. */
function missingIcons() {
  const out = [];
  for (const z of state.zones || [])
    for (const row of (z.rows || []))
      if (row.icon && !row.icon.svg && !iconPath(row.icon)) out.push(row.icon.n);
  return out;
}
function rowLabel(row) {
  if (row.icon) return iconLabel(row.icon);
  return (row.marker && row.marker !== 'none') ? 'marker only' : 'Placeholder · keeps the slot';
}
function iconLabel(ref) {
  if (!ref) return 'no icon';
  if (ref.svg) return ref.name || 'custom SVG';
  return ref.n.replace(/^mdi/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}
function iconSvgMarkup(ref, size) {
  if (!ref) return `<svg viewBox="0 0 24 24" width="${size}" height="${size}"></svg>`;
  if (ref.svg) {
    const r = iconRings(ref);
    if (!r) return '';
    const bb = ringsBBox(r.rings);
    const d = r.rings.map(p => { let s = 'M'; for (let i = 0; i < p.length; i += 2) s += (i ? 'L' : '') + p[i].toFixed(2) + ' ' + p[i + 1].toFixed(2); return s + 'Z'; }).join('');
    return `<svg viewBox="${bb.x0} ${bb.y0} ${bb.w} ${bb.h}" width="${size}" height="${size}"><path d="${d}" fill="currentColor" fill-rule="evenodd"/></svg>`;
  }
  const d = iconPath(ref);
  return d ? `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="${d}" fill="currentColor"/></svg>` : '';
}

async function loadMdi(btn) {
  if (MDI) return true;
  if (btn) { btn.disabled = true; btn.textContent = 'loading …'; }
  try {
    const mod = await Promise.race([
      import(/* @vite-ignore */ MDI_URL),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 20000)),
    ]);
    MDI = {};
    for (const k of Object.keys(mod)) if (k.startsWith('mdi') && typeof mod[k] === 'string') MDI[k] = mod[k];
    for (const [k, v] of [...ringCache]) if (!v) ringCache.delete(k);
    return true;
  } catch (e) {
    mdiFailed = true;
    return false;
  }
}

/* ----------------------------------------------------------------- layout */

function buttonOrder() {
  // which analysed button serves the left / right column
  return state.swap ? [1, 0] : [0, 1];
}

/** Nominal face outline used before a file is loaded. */
function nominalOutline(rightColumn) {
  const { w, h, r } = NOMINAL, pts = [];
  const sx = rightColumn ? 1 : -1;
  pts.push([-sx * w / 2, -h / 2], [-sx * w / 2, h / 2]);
  for (let k = 8; k >= 0; k--) { const a = Math.PI / 2 * (k / 8); pts.push([sx * (w / 2 - r + r * Math.cos(a)), h / 2 - r + r * Math.sin(a)]); }
  for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 * (k / 8); pts.push([sx * (w / 2 - r + r * Math.cos(a)), -h / 2 + r + r * Math.sin(a)]); }
  return pts;
}

/**
 * Icon zones in reading order: left column top to bottom, then right column.
 * Comes from the loaded file when there is one, otherwise from nominal sizes.
 */
function zoneList() {
  const out = [];
  const perCol = Math.max(1, state.zonesPerButton);
  for (let col = 0; col < 2; col++) {
    const b = project ? project.buttons[buttonOrder()[col]] : null;
    const w = b ? b.width : NOMINAL.w, h = b ? b.height : NOMINAL.h;
    const outlines = b ? b.outlines : [nominalOutline(col === 1)];
    const n = b ? b.zones.length : perCol;
    for (let i = 0; i < n; i++) {
      const z = b ? b.zones[i] : null;
      out.push({
        col, index: i, zonesInCol: n, zone: z, button: b,
        w, h, outlines,
        bandH: z ? z.bandH : h / n,
        bandCY: z ? z.bandCY : h / 2 - (i + 0.5) * (h / n),
        outerSide: col === 0 ? -1 : 1,
      });
    }
  }
  return out;
}

function zoneTitle(g, total) {
  const side = g.col === 0 ? 'Left' : 'Right';
  if (g.zonesInCol < 2) return side + ' button';
  return side + ' · ' + (g.index === 0 ? 'top' : g.index === g.zonesInCol - 1 ? 'bottom' : 'middle ' + g.index);
}

function composeZone(g, i) {
  const cfg = state.zones[i] || { rows: [] };
  const rows = cfg.rows.map(r => ({ icon: iconRings(r.icon), marker: r.marker, filament: r.filament || 2 }));
  const res = composeButton({
    rows, ...state.style,
    markerFilament: state.markerFilament,
    align: state.align,
    autofit: state.autofit !== false,
    faceH: g.bandH,
    zoneCY: g.bandCY,
    outerSide: g.outerSide,
  });
  return { ...res, geom: g };
}

/* ------------------------------------------------------------ matter label */

const hmCache = new WeakMap();
function heightMapFor(base, side) {
  side = side || state.labelStyle.side || 'front';
  let per = hmCache.get(base);
  if (!per) { per = {}; hmCache.set(base, per); }
  if (!per[side]) per[side] = buildHeightMap(base, 0.5, side);
  return per[side];
}

/** The slice of the plate a code may sit in: one band per IKEA module. */
function labelBand(base, i) {
  const n = labelCount();
  if (n < 2) return [-Infinity, Infinity];
  const h = base.y1 - base.y0, lo = base.y0 + (n - 1 - i) * (h / n);
  return [lo, lo + h / n];
}

/** Move code `i` to the largest flat area inside its band. */
function autoPlace(i) {
  const base = project && project.bases && project.bases[0];
  const lab = base ? labelOn(base, i) : null;
  if (!base || !lab) return false;
  const hm = heightMapFor(base);
  const [lo, hi] = labelBand(base, i);
  const spot = findSpot(hm, lab.w, lab.h, state.labelStyle.side, lo, hi)
            || findSpot(hm, lab.w, lab.h, state.labelStyle.side);
  if (!spot) return false;
  const snap = v => Math.round(v * 2) / 2;
  const ok = (x, y) => areaUnder(hm, x, y, lab.w + 1.2, lab.h + 1.2).cover > 0.995;
  const L = state.labels[i];
  L.x = ok(snap(spot.x), snap(spot.y)) ? snap(spot.x) : spot.x;
  L.y = ok(L.x, snap(spot.y)) ? snap(spot.y) : spot.y;
  return true;
}

/** Rings and surface height for code `i` on one base plate. */
function labelOn(base, i) {
  const L = state.labels[i];
  const S = state.labelStyle;
  if (!L) return null;
  const txt = (L.text || '').toUpperCase();
  if (!txt.trim()) return null;
  const t = textRings(txt, S.cap);
  if (!t.rings.length) return null;

  // read from behind, so the text has to be mirrored in the part
  const mir = S.side === 'back' ? -1 : 1;
  const place = r => { const o = new Array(r.length); for (let k = 0; k < r.length; k += 2) { o[k] = mir * r[k] + L.x; o[k + 1] = r[k + 1] + L.y; } return o; };
  const rings = t.rings.map(place);
  const polys = t.polys.map(p => ({ outer: place(p.outer), holes: p.holes.map(place) }));

  let z = null, cover = 1;
  const hm = base ? heightMapFor(base) : null;
  if (hm) {
    const a2 = areaUnder(hm, L.x, L.y, t.w + 1.2, t.h + 1.2);
    z = a2.z; cover = a2.cover;
  }
  return { rings, polys, w: t.w, h: t.h, z, cover, index: i };
}

/** Every code that has text, with its geometry. */
function allLabels(base) {
  const out = [];
  for (let i = 0; i < labelCount(); i++) { const l = labelOn(base, i); if (l) out.push(l); }
  return out;
}

/* ---------------------------------------------------------------- preview */

function drawPreview() {
  const cv = $('#preview'), ctx = cv.getContext('2d');
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const wrap = cv.parentElement;
  const cssW = wrap.clientWidth, cssH = wrap.clientHeight;
  if (!cssW || !cssH) return;
  cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  if (state.view === 'base') { drawBasePreview(ctx, cssW, cssH); return; }
  const gs = zoneList();
  const sides = gs.map(composeZone);
  const BW = gs[0].w, BH = gs[0].h, SEAM = 1.2;
  const totalW = BW * 2 + SEAM, totalH = BH;
  const pad = 18;
  const s = Math.min((cssW - 2 * pad) / (totalW + 6), (cssH - 2 * pad) / (totalH + 6));
  const ox = cssW / 2, oy = cssH / 2;

  const fil = state.filaments;
  const faceFill = fil[0] || '#ffffff';
  const lum = c => { const h = c.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const faceEdge = lum(faceFill) > .55 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.28)';

  ctx.save();
  ctx.fillStyle = lum(faceFill) > .55 ? '#e6e4df' : '#3a3a3e';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 16 * s / 6; ctx.shadowOffsetY = 5 * s / 6;

  // one face per column, drawn once
  for (let col = 0; col < 2; col++) {
    const g = gs.find(z => z.col === col) || gs[0];
    const cxMM = (col === 0 ? -(BW + SEAM) / 2 : (BW + SEAM) / 2);
    const X = x => ox + (cxMM + x) * s;
    const Y = y => oy - y * s;
    ctx.beginPath();
    for (const loop of g.outlines) {
      loop.forEach(([px, py], k) => k ? ctx.lineTo(X(px), Y(py)) : ctx.moveTo(X(px), Y(py)));
      ctx.closePath();
    }
    ctx.fillStyle = faceFill; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = faceEdge; ctx.lineWidth = 1; ctx.stroke();
    // zone divider, unless the part already has a moulded one
    if (g.zonesInCol > 1 && g.outlines.length < g.zonesInCol) {
      ctx.strokeStyle = faceEdge; ctx.lineWidth = 1;
      for (let k = 1; k < g.zonesInCol; k++) {
        const yy = g.h / 2 - k * (g.h / g.zonesInCol);
        ctx.beginPath(); ctx.moveTo(X(-g.w / 2), Y(yy)); ctx.lineTo(X(g.w / 2), Y(yy)); ctx.stroke();
      }
    }
    ctx.shadowColor = 'rgba(0,0,0,.22)';
  }

  sides.forEach((side) => {
    const cxMM = (side.geom.col === 0 ? -(BW + SEAM) / 2 : (BW + SEAM) / 2);
    const X = x => ox + (cxMM + x) * s;
    const Y = y => oy - y * s;
    ctx.shadowColor = 'transparent';

    for (const group of side.groups) {
      ctx.fillStyle = fil[(group.filament || 2) - 1] || '#808080';
      ctx.beginPath();
      for (const r of group.rings) {
        for (let k = 0; k < r.length; k += 2) k ? ctx.lineTo(X(r[k]), Y(r[k + 1])) : ctx.moveTo(X(r[k]), Y(r[k + 1]));
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
  });
  ctx.restore();

  // messages
  const msgs = [];
  for (let col = 0; col < 2; col++) {
    const all = sides.filter(x => x.geom.col === col).flatMap(x => x.groups);
    const g = gs.find(z => z.col === col);
    if (g && checkBounds(all, g.w, g.h, 2.0)) { msgs.push('⚠ Part of the layout sits outside the button face.'); break; }
  }
  const miss = missingIcons();
  if (miss.length) msgs.push(mdiFailed
    ? `\u26a0 ${miss.length} icon${miss.length > 1 ? 's' : ''} could not be loaded - the full icon library is unreachable.`
    : `\u2026 loading ${miss.length} icon${miss.length > 1 ? 's' : ''}`);
  // The dual button reports single, double and long press and nothing else,
  // so a third press never reaches a hub over Zigbee or Matter.
  if ((state.zones || []).some(z => (z.rows || []).some(r => r.marker === 'tap3')))
    msgs.push('\u26a0 Triple press: the BILRESA dual button only reports single, double and long press over Zigbee and Matter, so a third press never arrives in Home Assistant.');
  const w = [...new Set([...sides[0].warnings, ...sides[1].warnings])];
  msgs.push(...w.map(t => '⚠ ' + t));
  const box = $('#previewMsg');
  box.textContent = msgs.join('  ');
  box.style.display = msgs.length ? 'block' : 'none';
}

function drawBasePreview(ctx, cssW, cssH) {
  const base = project && project.bases && project.bases[0];
  const fil = state.filaments;
  ctx.fillStyle = '#e6e4df'; ctx.fillRect(0, 0, cssW, cssH);
  if (!base) {
    ctx.fillStyle = '#8a8a8f'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Load a 3MF to see the base plate.', cssW / 2, cssH / 2);
    ctx.textAlign = 'start';
    return;
  }
  const pad = 16;
  const back = state.labelStyle.side === 'back';
  const bw = base.x1 - base.x0, bh = base.y1 - base.y0;
  const s = Math.min((cssW - 2 * pad) / bw, (cssH - 2 * pad) / bh);
  const mir = back ? -1 : 1;
  const X = x => cssW / 2 + mir * (x - (base.x0 + bw / 2)) * s;
  const Y = y => cssH / 2 - (y - (base.y0 + bh / 2)) * s;

  // shaded height map, far faces first
  const V = base.verts, T = base.tris, zr = (base.z1 - base.z0) || 1;
  const order = [];
  for (let i = 0; i < T.length; i += 3) {
    const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
    const nz = (V[b] - V[a]) * (V[c + 1] - V[a + 1]) - (V[b + 1] - V[a + 1]) * (V[c] - V[a]);
    if (back ? nz >= 0 : nz <= 0) continue;
    order.push([(V[a + 2] + V[b + 2] + V[c + 2]) / 3, a, b, c]);
  }
  order.sort((p, q) => back ? q[0] - p[0] : p[0] - q[0]);
  for (const [z, a, b, c] of order) {
    const u0 = (z - base.z0) / zr, u = back ? 1 - u0 : u0, g = Math.round(150 + 85 * u);
    ctx.fillStyle = `rgb(${g},${g},${Math.min(255, g + 4)})`;
    ctx.beginPath();
    ctx.moveTo(X(V[a]), Y(V[a + 1])); ctx.lineTo(X(V[b]), Y(V[b + 1])); ctx.lineTo(X(V[c]), Y(V[c + 1]));
    ctx.closePath(); ctx.fill();
  }

  const labs = allLabels(base);
  for (const lab of labs) {
    const L = state.labels[lab.index];
    ctx.fillStyle = fil[(state.labelStyle.filament || 2) - 1] || '#111';
    ctx.beginPath();
    for (const r of lab.rings) {
      for (let k = 0; k < r.length; k += 2) k ? ctx.lineTo(X(r[k]), Y(r[k + 1])) : ctx.moveTo(X(r[k]), Y(r[k + 1]));
      ctx.closePath();
    }
    ctx.fill('evenodd');
    if (lumOf(fil[(state.labelStyle.filament || 2) - 1] || '#111') > 0.5) {
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 0.8; ctx.stroke();
    }
    ctx.strokeStyle = lab.cover > 0.95 ? 'rgba(31,111,79,.75)' : 'rgba(192,57,43,.8)';
    ctx.setLineDash([4, 3]); ctx.lineWidth = 1;
    const ax = X(L.x - lab.w / 2 - .6), bx = X(L.x + lab.w / 2 + .6);
    ctx.strokeRect(Math.min(ax, bx), Y(L.y + lab.h / 2 + .6), Math.abs(bx - ax), (lab.h + 1.2) * s);
    ctx.setLineDash([]);
  }
  const box = $('#previewMsg');
  const msgs = [];
  if (labs.some(l => l.cover < 0.95)) msgs.push('⚠ A code does not sit on one flat area — move it or make it smaller.');
  if (state.labelStyle.cap < 2.4 && labs.length) msgs.push('⚠ Below about 2.4 mm the strokes get thinner than one extrusion.');
  if (project.bases.length > 1) msgs.push('The code goes on all ' + project.bases.length + ' base plates in this file.');
  box.textContent = msgs.join('  ');
  box.style.display = msgs.length ? 'block' : 'none';
}

/* ------------------------------------------------------------------- rows */

function renderRows() {
  const host = $('#zonepanels');
  host.textContent = '';
  const gs = zoneList();
  // show the cards the way the switch looks: both top zones, then both bottom
  const order = gs.map((g, i) => i).sort((a, b) =>
    (gs[a].index - gs[b].index) || (gs[a].col - gs[b].col));
  order.forEach(i => {
    const g = gs[i];
    const cfg = state.zones[i] || (state.zones[i] = newZone(i));
    const card = el('section', 'card side zonecard');
    const h = el('h3');
    h.append(el('span', 'zt', zoneTitle(g, gs.length)), el('span', null, 'top = first'));
    card.appendChild(h);

    cfg.rows.forEach((row, ri) => {
      const r = el('div', 'row');
      const ib = el('button', 'iconbtn');
      ib.innerHTML = iconSvgMarkup(row.icon, 26) || '<span class="ph">+</span>';
      if (!row.icon) ib.classList.add('empty');
      ib.title = row.icon ? iconLabel(row.icon) : 'Choose icon';
      ib.onclick = () => openPicker(i, ri);
      r.appendChild(ib);

      const info = el('div', 'rowinfo');
      const nm = el('span', 'rowname', rowLabel(row));
      if (!row.icon) nm.classList.add('ph');
      info.appendChild(nm);
      const sel = el('select', 'marker');
      [['none', 'no marker'], ['tap1', 'single press  ·'], ['tap2', 'double press  · ·'], ['tap3', 'triple press  · · ·  (not over Zigbee/Matter)'], ['hold', 'long press  —']]
        .forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (row.marker === v) o.selected = true; sel.appendChild(o); });
      sel.onchange = () => { row.marker = sel.value; update(); };
      const ctrls = el('div', 'ctrls');
      ctrls.appendChild(sel);
      const chip = el('button', 'chip');
      const f = row.filament || 2;
      chip.style.background = state.filaments[f - 1] || '#888';
      chip.textContent = f;
      chip.title = 'Filament ' + f + ' - click to change';
      chip.classList.toggle('light', lumOf(state.filaments[f - 1] || '#888') > .6);
      chip.onclick = () => { row.filament = ((row.filament || 2) % state.filaments.length) + 1; update(); };
      ctrls.appendChild(chip);
      info.appendChild(ctrls);
      r.appendChild(info);

      const acts = el('div', 'rowacts');
      const up = el('button', 'mini', '\u2191'); up.title = 'move up';
      up.disabled = ri === 0;
      up.onclick = () => { const a = cfg.rows; [a[ri - 1], a[ri]] = [a[ri], a[ri - 1]]; update(); };
      const dn = el('button', 'mini', '\u2193'); dn.title = 'move down';
      dn.disabled = ri === cfg.rows.length - 1;
      dn.onclick = () => { const a = cfg.rows; [a[ri + 1], a[ri]] = [a[ri], a[ri + 1]]; update(); };
      const rm = el('button', 'mini danger', '\u2715'); rm.title = 'remove row';
      rm.onclick = () => { cfg.rows.splice(ri, 1); update(); };
      acts.append(up, dn, rm);
      r.appendChild(acts);
      card.appendChild(r);
    });

    const maxRows = g.zonesInCol > 1 ? 3 : 5;
    const addWrap = el('div', 'addwrap');
    const add = el('button', 'add', '+ Add gesture');
    add.disabled = cfg.rows.length >= maxRows;
    add.onclick = () => {
      const used = cfg.rows.map(r => r.marker);
      const next = ['tap1', 'tap2', 'hold', 'tap3', 'none'].find(m => !used.includes(m)) || 'none';
      cfg.rows.push({ icon: null, marker: next, filament: 2 });
      update();
    };
    const ph = el('button', 'add', '+ Placeholder');
    ph.title = 'Empty row - keeps the slot so both buttons line up';
    ph.disabled = cfg.rows.length >= maxRows;
    ph.onclick = () => { cfg.rows.push({ icon: null, marker: 'none', filament: 2 }); update(); };
    addWrap.append(add, ph);
    card.appendChild(addWrap);
    host.appendChild(card);
  });
  host.classList.toggle('four', gs.length > 2);
}

const noSpot = new Set();
let labelEls = [];
const placeTimers = new Map();

/** Re-run the automatic placement shortly after typing stops - one timer per
 *  code, so typing in one field does not cancel another's placement. */
function schedulePlace(i) {
  clearTimeout(placeTimers.get(i));
  placeTimers.set(i, setTimeout(() => {
    const L = state.labels[i];
    if (!L || L.manual) return;
    if (autoPlace(i)) noSpot.delete(i); else noSpot.add(i);
    update();
  }, 220));
}

/** Build the code blocks once; rebuilding them on every keystroke would
 *  destroy the field the user is typing in. */
function buildLabelUI() {
  const host = $('#codelist');
  const many = labelCount() > 1;
  host.textContent = '';
  labelEls = state.labels.slice(0, labelCount()).map((L, i) => {
    const block = el('div', 'codeblock');
    if (many) block.appendChild(el('span', 'codename', i === 0 ? 'Upper half' : 'Lower half'));

    const row = el('div', 'coderow');
    const inp = el('input');
    inp.placeholder = '1234-567-8901 (a space starts a new line)';
    inp.spellcheck = false; inp.autocomplete = 'off';
    inp.oninput = () => {
      L.text = inp.value;
      update();
      if (!L.manual && inp.value.trim()) schedulePlace(i);
    };
    const find = el('button', 'ghost', 'Find spot');
    find.title = 'Move this code to the largest flat area';
    find.onclick = () => { L.manual = false; if (autoPlace(i)) noSpot.delete(i); else noSpot.add(i); update(); };
    row.append(inp, find);
    block.appendChild(row);

    const sl = el('div', 'codegrid');
    const sliders = {};
    [['x', 'Position \u2190\u2192'], ['y', 'Position \u2191\u2193']].forEach(([k, lbl]) => {
      const d = el('div', 'sl');
      const out = el('span');
      const r = el('input'); r.type = 'range'; r.step = '0.5';
      r.oninput = () => { L[k] = +r.value; L.manual = true; out.textContent = (+r.value).toFixed(1) + ' mm'; noSpot.delete(i); update(); };
      d.append(el('b', null, lbl), out, r);
      sl.appendChild(d);
      sliders[k] = { r, out };
    });
    block.appendChild(sl);

    const info = el('p', 'hint');
    block.appendChild(info);
    host.appendChild(block);
    return { inp, sliders, info };
  });
  const empty = el('p', 'hint empty', 'Leave empty to print no code.');
  host.appendChild(empty);
  labelEls.empty = empty;
}

function renderLabel() {
  const S = state.labelStyle;
  const host = $('#codelist');
  const base = project && project.bases && project.bases[0];
  const key = labelCount() + '|' + (base ? base.objId : '-');
  if (host.dataset.key !== key) { buildLabelUI(); host.dataset.key = key; }

  state.labels.slice(0, labelCount()).forEach((L, i) => {
    const e = labelEls[i];
    if (!e) return;
    if (document.activeElement !== e.inp) e.inp.value = L.text || '';
    for (const k of ['x', 'y']) {
      const { r, out } = e.sliders[k];
      const lo = base ? (k === 'x' ? base.x0 : base.y0) + 4 : -36;
      const hi = base ? (k === 'x' ? base.x1 : base.y1) - 4 : 36;
      r.min = lo.toFixed(0); r.max = hi.toFixed(0);
      if (document.activeElement !== r) r.value = L[k];
      out.textContent = (+L[k]).toFixed(1) + ' mm';
    }
    const lab = base ? labelOn(base, i) : null;
    e.info.textContent = !lab ? '' : noSpot.has(i)
      ? `No flat area fits ${lab.w.toFixed(1)} × ${lab.h.toFixed(1)} mm — lower the text height, or put it on one line.`
      : `${lab.w.toFixed(1)} × ${lab.h.toFixed(1)} mm` + (lab.z !== null ? ` on the surface at z = ${lab.z.toFixed(1)} mm` : '');
  });
  if (labelEls.empty)
    labelEls.empty.style.display = state.labels.slice(0, labelCount()).some(L => (L.text || '').trim()) ? 'none' : '';

  const chip = $('#codeFil');
  chip.style.background = state.filaments[(S.filament || 2) - 1] || '#888';
  chip.textContent = S.filament || 2;
  chip.classList.toggle('light', lumOf(state.filaments[(S.filament || 2) - 1] || '#888') > .6);
  chip.title = 'Filament ' + (S.filament || 2) + ' - click to change';
  chip.onclick = () => { S.filament = ((S.filament || 2) % state.filaments.length) + 1; update(); };

  document.querySelectorAll('[data-side]').forEach(b2 => {
    b2.classList.toggle('on', b2.dataset.side === (S.side || 'front'));
    b2.onclick = () => {
      S.side = b2.dataset.side; noSpot.clear();
      state.labels.slice(0, labelCount()).forEach((L, i) => { if (!L.manual) autoPlace(i); });
      update();
    };
  });
  const cap = $('#capSlider');
  if (document.activeElement !== cap) cap.value = S.cap;
  $('#capOut').textContent = (+S.cap).toFixed(1) + ' mm';
  cap.oninput = () => {
    S.cap = +cap.value; $('#capOut').textContent = (+cap.value).toFixed(1) + ' mm'; update();
    state.labels.slice(0, labelCount()).forEach((L, i) => { if (!L.manual && (L.text || '').trim()) schedulePlace(i); });
  };
}

function renderFilaments() {
  const host = $('#filaments');
  host.textContent = '';
  state.filaments.forEach((c, i) => {
    const row = el('div', 'fil');
    const sw = el('button', 'swatch');
    sw.style.background = c;
    sw.title = 'Pick colour';
    sw.onclick = () => openColor(i);
    const name = el('span', 'filname');
    name.append(el('b', null, String(i + 1)), document.createTextNode(i === 0 ? ' · button body' : ' · ' + paletteName(c)));
    row.append(sw, name);
    if (i >= 2) {
      const rm = el('button', 'mini danger', '✕');
      rm.title = 'remove filament';
      rm.onclick = () => {
        state.filaments.splice(i, 1);
        const max = state.filaments.length;
        state.zones.forEach(z => z.rows.forEach(r => { if ((r.filament || 2) > max) r.filament = max; }));
        if (state.markerFilament > max) state.markerFilament = 0;
        update();
      };
      row.appendChild(rm);
    }
    host.appendChild(row);
  });
  const add = el('button', 'add', '+ Filament');
  add.disabled = state.filaments.length >= 8;
  add.onclick = () => { state.filaments.push('#C12E1F'); update(); };
  host.appendChild(add);

  const sel = $('#markerFil');
  sel.textContent = '';
  const o0 = el('option', null, 'same as the icon'); o0.value = '0'; sel.appendChild(o0);
  state.filaments.forEach((c, i) => { const o = el('option', null, 'always filament ' + (i + 1)); o.value = String(i + 1); sel.appendChild(o); });
  sel.value = String(state.markerFilament || 0);
  sel.onchange = () => { state.markerFilament = +sel.value; update(); };
}

const norm = c => {
  let h = String(c).trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toUpperCase() : null;
};
function paletteName(c) {
  const n = norm(c);
  const hit = PALETTE.find(([, hex]) => hex === n);
  return hit ? hit[0] : (n || '—');
}

let colorTarget = -1;

function openColor(i) {
  colorTarget = i;
  const box = $('#cpgrid');
  box.textContent = '';
  const grid = el('div', 'cgrid');
  PALETTE.forEach(([name, hex]) => {
    const b = el('button', 'cswatch');
    b.style.background = hex;
    b.title = name + '  ' + hex;
    if (norm(state.filaments[i]) === hex) b.classList.add('sel');
    b.onclick = () => { setColor(hex); closeColor(); };
    grid.appendChild(b);
  });
  box.appendChild(grid);

  const cur = norm(state.filaments[i]) || '#CCCCCC';
  $('#hex').value = cur;
  const rgb = [1, 3, 5].map(k => parseInt(cur.substr(k, 2), 16));
  ['r', 'g', 'b'].forEach((ch, k) => { $('#sl_' + ch).value = rgb[k]; });
  $('#cpreview').style.background = cur;
  $('#cpname').textContent = PALETTE.some(([, h]) => h === cur) ? paletteName(cur) : 'custom colour';
  $('#cpick').classList.add('open');
}
function closeColor() { $('#cpick').classList.remove('open'); colorTarget = -1; }

function setColor(hex, fromHexField) {
  const n = norm(hex);
  if (n === null || colorTarget < 0) return;
  state.filaments[colorTarget] = n;
  $('#cpreview').style.background = n;
  $('#cpname').textContent = PALETTE.some(([, h]) => h === n) ? paletteName(n) : 'custom colour';
  if (!fromHexField) $('#hex').value = n;
  const rgb = [1, 3, 5].map(k => parseInt(n.substr(k, 2), 16));
  ['r', 'g', 'b'].forEach((ch, k) => { $('#sl_' + ch).value = rgb[k]; });
  const keep = colorTarget;
  update();
  colorTarget = keep;
}
function fromSliders() {
  const v = ['r', 'g', 'b'].map(ch => Math.max(0, Math.min(255, +$('#sl_' + ch).value)));
  setColor('#' + v.map(x => x.toString(16).padStart(2, '0')).join(''));
}

/* ----------------------------------------------------------------- picker */

let pickTarget = null;

function openPicker(side, rowIdx) {
  pickTarget = { side, rowIdx };
  $('#picker').classList.add('open');
  $('#search').value = '';
  $('#search').focus();
  renderPicker('');
}
function closePicker() { $('#picker').classList.remove('open'); }

function renderPicker(q) {
  const host = $('#pickgrid');
  host.textContent = '';
  q = q.trim().toLowerCase();
  const mk = (name) => {
    const b = el('button', 'pick');
    b.innerHTML = iconSvgMarkup({ n: name }, 28);
    b.title = name.replace(/^mdi/, '');
    b.onclick = () => { choose({ n: name }); };
    return b;
  };
  if (!q) {
    for (const [cat, names] of Object.entries(CATEGORIES)) {
      host.appendChild(el('h4', null, cat));
      const g = el('div', 'grid');
      names.forEach(n => g.appendChild(mk(n)));
      host.appendChild(g);
    }
    $('#pickhint').textContent = MDI
      ? 'Searching all ' + Object.keys(MDI).length + ' MDI icons.'
      : mdiFailed ? 'The full MDI library could not be loaded - search covers the favourites above. Custom SVGs still work.'
      : 'Type to search - the full set of 7,400 MDI icons is fetched on first use.';
    return;
  }
  const pool = MDI || CURATED;
  const terms = q.split(/\s+/);
  const hits = Object.keys(pool).filter(n => {
    const s = n.replace(/^mdi/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
    return terms.every(t => s.includes(t));
  }).slice(0, 400);
  const g = el('div', 'grid');
  hits.forEach(n => g.appendChild(mk(n)));
  host.appendChild(g);
  const extra = MDI ? '' : mdiFailed ? ' - favourites only, the full MDI library could not be loaded'
                                      : ' - favourites only, loading the full library …';
  $('#pickhint').textContent = (hits.length ? hits.length + ' matches' : 'No matches') + extra;
}

function choose(ref) {
  if (!pickTarget) return;
  state.zones[pickTarget.side].rows[pickTarget.rowIdx].icon = ref;
  closePicker();
  update();
}

/* ------------------------------------------------------------------- file */

async function readFile(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  let files;
  try { files = unzipSync(buf); } catch (e) { throw new Error('That is not a valid 3MF archive.'); }
  if (!files['Metadata/model_settings.config'] || !files['3D/3dmodel.model'])
    throw new Error('That does not look like a Bambu Studio 3MF.');
  const buttons = analyze(files);
  if (buttons.length < 1) throw new Error('No button with an icon placeholder was found in this file. Please use the original "IKEA BILRESA - Dual Wall Switch Conversion" 3MF.');
  project = { name: file.name, files, buttons, bases: findBases(files) };
  fitZones(Math.max(1, Math.min(4, buttons[0].zones.length)));
  fitLabels(state.zonesPerButton);
  const pf = readFilaments(files);
  const untouched = JSON.stringify(state.filaments) === JSON.stringify(defaults().filaments);
  if (untouched) state.filaments = pf.slice();
  else while (state.filaments.length < pf.length) state.filaments.push(pf[state.filaments.length]);
  $('#fileinfo').innerHTML = '';
  $('#fileinfo').append(
    el('strong', null, file.name),
    el('span', null, ` · ${buttons.reduce((n, b) => n + b.zones.length, 0)} icon zones on ${buttons.length} piece${buttons.length > 1 ? 's' : ''} · ${buttons[0].width.toFixed(1)} × ${buttons[0].height.toFixed(1)} mm`));
  $('#drop').classList.add('ok');
  $('#actions').classList.remove('disabled');
  update();
}

/* --------------------------------------------------------------- download */

let downloadsP = null;
function getDownloads() {
  if (!downloadsP) downloadsP = (async () => {
    try { return (window.claude && window.claude.use) ? await window.claude.use('downloads') : null; }
    catch (e) { return null; }
  })();
  return downloadsP;
}

async function offerFile(name, data, mime) {
  const dl = await getDownloads();
  if (dl) {
    // the artifact sandbox only accepts a fixed set of extensions
    const safe = /\.(svg|zip|png|json|txt)$/i.test(name) ? name : name + '.zip';
    try {
      await dl.save({ filename: safe, data: new Blob([data], { type: mime }) });
      return safe !== name ? 'renamed' : 'ok';
    } catch (e) {
      if (e && e.code === 'declined') return 'declined';
      return 'error';
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'ok';
}

function isClosed(tris) {
  const e = new Map();
  for (let i = 0; i < tris.length; i += 3) {
    const t = [tris[i], tris[i + 1], tris[i + 2]];
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], key = a < b ? a + ':' + b : b + ':' + a;
      const o = e.get(key) || { f: 0, r: 0 }; if (a < b) o.f++; else o.r++; e.set(key, o);
    }
  }
  for (const o of e.values()) if (o.f !== o.r || o.f !== 1) return false;
  return true;
}

function buildJobs() {
  const jobs = [];
  let allClosed = true;
  const gs = zoneList();
  gs.forEach((g, i) => {
    if (!g.zone || !g.button) return;
    const { groups } = composeZone(g, i);
    const map = wallToObject(g.button);
    const b = g.button;
    const parts = usedFilaments(groups).map(f => {
      const m = extrude(polysFor(groups, f), b.topZ - state.style.depth, b.topZ + 0.02, map);
      if (m.tris.length && !isClosed(m.tris)) allClosed = false;
      return { filament: f, verts: m.verts, tris: m.tris };
    }).filter(p => p.tris.length);
    jobs.push({ zone: g.zone, parts });
  });

  const labels = [];
  const S = state.labelStyle;
  for (const base of (project.bases || [])) {
    for (const lab of allLabels(base)) {
      if (lab.z === null) continue;
      const z = lab.z, d = S.depth;
      const m = S.side === 'back'
        ? extrude(lab.polys, z - 0.02, z + d, (x, y) => [x, y])
        : extrude(lab.polys, z - d, z + 0.02, (x, y) => [x, y]);
      if (!m.tris.length) continue;
      if (!isClosed(m.tris)) allClosed = false;
      labels.push({ base, name: 'Matter code' + (labelCount() > 1 ? ' ' + (lab.index + 1) : ''),
                    parts: [{ filament: S.filament || 2, verts: m.verts, tris: m.tris }] });
    }
  }
  return { jobs, allClosed, labels };
}

async function doDownload() {
  const status = $('#status');
  if (!project) return;
  try {
    status.textContent = 'building geometry …';
    const { jobs, allClosed, labels } = buildJobs();
    if (!jobs.some(j => j.parts.length) && !labels.length) { status.textContent = 'No icons set.'; return; }
    status.textContent = 'writing 3MF …';
    const zip = patch(project.files, jobs, state.filaments, labels);
    if (!allClosed) console.warn('One icon does not produce a fully closed mesh.');
    const base = project.name.replace(/\.3mf$/i, '') + ' - custom icons.3mf';
    const r = await offerFile(base, zip, 'model/3mf');
    status.textContent = r === 'renamed'
      ? '✓ Saved. Important: strip the trailing ".zip" from the filename so Bambu Studio can open it.'
      : r === 'declined' ? 'Cancelled.' : r === 'error' ? 'Download failed.' : '✓ File saved.';
    if (!allClosed) status.textContent += ' Note: one of the chosen icons does not produce a perfectly closed mesh - Bambu Studio repairs that on load.';
  } catch (e) {
    status.textContent = 'Error: ' + e.message;
  }
}

function sideSvg(col) {
  const gs = zoneList().map((g, i) => ({ g, i })).filter(x => x.g.col === col);
  if (!gs.length) return '';
  const w = gs[0].g.w, h = gs[0].g.h;
  const paths = gs.map(({ g, i }) => composeZone(g, i).groups.map(group =>
    group.rings.map(r => { let s = 'M'; for (let k = 0; k < r.length; k += 2) s += (k ? 'L' : '') + r[k].toFixed(3) + ' ' + (-r[k + 1]).toFixed(3); return s + 'Z'; }).join(' ')
  ).join(' ')).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${-w / 2} ${-h / 2} ${w} ${h}">
<path d="${paths}" fill="#000" fill-rule="evenodd"/>
</svg>`;
}

/* ---------------------------------------------------------------- binding */

function renderAlign() {
  document.querySelectorAll('[data-align]').forEach(b => {
    b.classList.toggle('on', b.dataset.align === state.align);
    b.onclick = () => { state.align = b.dataset.align; update(); };
  });
}

function bindStyle() {
  document.querySelectorAll('[data-style]').forEach(inp => {
    const key = inp.dataset.style;
    inp.value = state.style[key];
    const out = document.querySelector(`[data-out="${key}"]`);
    const show = () => { if (out) out.textContent = (+inp.value).toFixed(inp.step && +inp.step < 1 ? 1 : 0) + ' mm'; };
    show();
    inp.oninput = () => { state.style[key] = +inp.value; show(); update(); };
  });
}

function update() {
  renderAlign();
  renderLabel();
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === state.view));
  renderFilaments();
  renderRows();
  drawPreview();
  save();
}

/* -------------------------------------------------------------------- init */

function init() {
  restore();
  bindStyle();

  const drop = $('#drop'), input = $('#file');
  drop.onclick = () => input.click();
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('hover'); };
  drop.ondragleave = () => drop.classList.remove('hover');
  drop.ondrop = async e => {
    e.preventDefault(); drop.classList.remove('hover');
    const f = e.dataTransfer.files[0];
    if (f) { try { await readFile(f); } catch (err) { $('#fileinfo').textContent = err.message; drop.classList.remove('ok'); } }
  };
  input.onchange = async () => {
    const f = input.files[0];
    if (f) { try { await readFile(f); } catch (err) { $('#fileinfo').textContent = err.message; drop.classList.remove('ok'); } }
  };

  $('#swap').onclick = () => {
    const n = state.zones.length / 2;
    state.zones = [...state.zones.slice(n), ...state.zones.slice(0, n)];
    update();
  };
  $('#invert').checked = state.swap;
  $('#invert').onchange = e => { state.swap = e.target.checked; update(); };
  document.querySelectorAll('[data-view]').forEach(b => {
    b.onclick = () => { state.view = b.dataset.view; update(); };
  });
  $('#autofit').checked = state.autofit !== false;
  $('#autofit').onchange = e => { state.autofit = e.target.checked; update(); };
  $('#reset').onclick = () => {
    const keep = project ? readFilaments(project.files) : null;
    state = defaults(); if (keep) state.filaments = keep.slice();
    bindStyle(); $('#invert').checked = false; $('#autofit').checked = true; update();
  };
  $('#download').onclick = doDownload;
  $('#svg0').onclick = () => offerFile('button left.svg', sideSvg(0), 'image/svg+xml');
  $('#svg1').onclick = () => offerFile('button right.svg', sideSvg(1), 'image/svg+xml');

  let searchTimer = null;
  $('#search').oninput = e => {
    const q = e.target.value;
    renderPicker(q);
    if (q.trim() && !MDI) {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async () => { if (await loadMdi()) renderPicker($('#search').value); }, 250);
    }
  };
  $('#closeColor').onclick = closeColor;
  $('#cpick').onclick = e => { if (e.target.id === 'cpick') closeColor(); };
  ['r', 'g', 'b'].forEach(ch => { $('#sl_' + ch).oninput = fromSliders; });
  $('#hex').oninput = () => { if (norm($('#hex').value)) setColor($('#hex').value, true); };
  $('#closePicker').onclick = closePicker;
  $('#picker').onclick = e => { if (e.target.id === 'picker') closePicker(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePicker(); closeColor(); } });

  $('#clearicon').onclick = () => choose(null);
  $('#svgfile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const txt = await f.text();
    const r = svgToRings(txt, 0.02);
    if (!r.rings.length) { $('#pickhint').textContent = 'No shapes found in this SVG (only <path>, <rect>, <circle> and <polygon> are read).'; return; }
    choose({ svg: txt, id: Math.random().toString(36).slice(2), name: f.name.replace(/\.svg$/i, '') });
  };

  window.addEventListener('resize', drawPreview);
  update();
  // Icons outside the bundled favourites live in the lazily fetched set, so a
  // saved layout needs it before anything can be drawn.
  if (!MDI && missingIcons().length) loadMdi().then(ok => { if (ok) update(); });
  getDownloads().then(dl => { if (dl) $('#ziphint').style.display = 'block'; });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
