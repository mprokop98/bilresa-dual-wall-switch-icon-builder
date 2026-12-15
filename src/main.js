import { unzipSync, strFromU8 } from '../lib/fflate.js';
import { analyze, patch, wallToObject, readFilaments } from '../lib/threemf.js';
import { flattenPath, svgToRings, extrude, ringsBBox } from '../lib/geom.js';
import { composeButton, checkBounds, polysFor, usedFilaments } from '../lib/layout.js';
import { CURATED, CATEGORIES } from './icons-data.js';
import { PALETTE } from './palette.js';

/* ------------------------------------------------------------------ state */

const NOMINAL = { w: 42.5, h: 85.2, r: 4 };
const MDI_URL = 'https://cdn.jsdelivr.net/npm/@mdi/js@7.4.47/mdi.js';

const defaults = () => ({
  style: { iconSize: 11, rowGap: 15, offsetY: 0, offsetX: 0, markerSize: 1.3, markerGap: 2.2, depth: 0.4 },
  align: 'bottom',
  filaments: ['#FFFFFF', '#A4AAAC'],
  markerFilament: 0,
  sides: [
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
    if (s && s.sides && s.sides.length === 2) {
      state = Object.assign(defaults(), s);
      state.style = Object.assign(defaults().style, s.style || {});
      if (!Array.isArray(state.filaments) || state.filaments.length < 2) state.filaments = defaults().filaments;
      if (!s.align) { state.align = 'bottom'; state.style.offsetY = 0; }   // migrate pre-alignment layouts
      state.sides.forEach(sd => sd.rows.forEach(r => { if (!r.filament) r.filament = 2; }));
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
  ringCache.set(key, r);
  return r;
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
    return true;
  } catch (e) {
    mdiFailed = true;
    return false;
  }
}

/* ----------------------------------------------------------------- layout */

function sideIndexToButton(i) { return state.swap ? 1 - i : i; }

function buttonGeometry(i) {
  if (project && project.buttons[sideIndexToButton(i)]) {
    const b = project.buttons[sideIndexToButton(i)];
    return { w: b.width, h: b.height, outline: b.outline, real: true };
  }
  // nominal rounded rectangle, rounded corners on the outer edge
  const { w, h, r } = NOMINAL, pts = [];
  const outerRight = i === 1;
  const sx = outerRight ? 1 : -1;
  pts.push([-sx * w / 2, -h / 2], [-sx * w / 2, h / 2]);
  // top outer corner: from the top edge round to the outer edge
  for (let k = 8; k >= 0; k--) { const a = Math.PI / 2 * (k / 8); pts.push([sx * (w / 2 - r + r * Math.cos(a)), h / 2 - r + r * Math.sin(a)]); }
  // bottom outer corner
  for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 * (k / 8); pts.push([sx * (w / 2 - r + r * Math.cos(a)), -h / 2 + r + r * Math.sin(a)]); }
  return { w, h, outline: pts, real: false };
}

function composeSide(i) {
  const g = buttonGeometry(i);
  const rows = state.sides[i].rows.map(r => ({ icon: iconRings(r.icon), marker: r.marker, filament: r.filament || 2 }));
  const res = composeButton({
    rows, ...state.style,
    markerFilament: state.markerFilament,
    align: state.align,
    faceH: g.h,
    outerSide: i === 0 ? -1 : 1,
  });
  const oob = checkBounds(res.groups, g.w, g.h, 2.0);
  return { ...res, geom: g, oob };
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

  const sides = [composeSide(0), composeSide(1)];
  const BW = sides[0].geom.w, BH = sides[0].geom.h, SEAM = 1.2;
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

  sides.forEach((side, i) => {
    const cxMM = (i === 0 ? -(BW + SEAM) / 2 : (BW + SEAM) / 2);
    const X = x => ox + (cxMM + x) * s;
    const Y = y => oy - y * s;

    ctx.beginPath();
    side.geom.outline.forEach(([px, py], k) => k ? ctx.lineTo(X(px), Y(py)) : ctx.moveTo(X(px), Y(py)));
    ctx.closePath();
    ctx.fillStyle = faceFill; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = faceEdge; ctx.lineWidth = 1; ctx.stroke();

    for (const group of side.groups) {
      ctx.fillStyle = fil[(group.filament || 2) - 1] || '#808080';
      ctx.beginPath();
      for (const r of group.rings) {
        for (let k = 0; k < r.length; k += 2) k ? ctx.lineTo(X(r[k]), Y(r[k + 1])) : ctx.moveTo(X(r[k]), Y(r[k + 1]));
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
    ctx.shadowColor = 'rgba(0,0,0,.22)';
  });
  ctx.restore();

  // messages
  const msgs = [];
  if (sides[0].oob || sides[1].oob) msgs.push('⚠ Part of the layout sits outside the button face.');
  const w = [...new Set([...sides[0].warnings, ...sides[1].warnings])];
  msgs.push(...w.map(t => '⚠ ' + t));
  const box = $('#previewMsg');
  box.textContent = msgs.join('  ');
  box.style.display = msgs.length ? 'block' : 'none';
}

/* ------------------------------------------------------------------- rows */

function renderRows() {
  for (let i = 0; i < 2; i++) {
    const host = $('#rows' + i);
    host.textContent = '';
    state.sides[i].rows.forEach((row, ri) => {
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
      [['none', 'no marker'], ['tap1', 'single press  ·'], ['tap2', 'double press  · ·'], ['tap3', 'triple press  · · ·'], ['hold', 'long press  —']]
        .forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (row.marker === v) o.selected = true; sel.appendChild(o); });
      sel.onchange = () => { row.marker = sel.value; update(); };
      const ctrls = el('div', 'ctrls');
      ctrls.appendChild(sel);
      const chip = el('button', 'chip');
      const paint = () => {
        const f = row.filament || 2;
        chip.style.background = state.filaments[f - 1] || '#888';
        chip.textContent = f;
        chip.title = 'Filament ' + f + ' - click to change';
        chip.classList.toggle('light', lumOf(state.filaments[f - 1] || '#888') > .6);
      };
      paint();
      chip.onclick = () => {
        row.filament = ((row.filament || 2) % state.filaments.length) + 1;
        update();
      };
      ctrls.appendChild(chip);
      info.appendChild(ctrls);
      r.appendChild(info);

      const acts = el('div', 'rowacts');
      const up = el('button', 'mini', '↑'); up.title = 'move up';
      up.disabled = ri === 0;
      up.onclick = () => { const a = state.sides[i].rows; [a[ri - 1], a[ri]] = [a[ri], a[ri - 1]]; update(); };
      const dn = el('button', 'mini', '↓'); dn.title = 'move down';
      dn.disabled = ri === state.sides[i].rows.length - 1;
      dn.onclick = () => { const a = state.sides[i].rows; [a[ri + 1], a[ri]] = [a[ri], a[ri + 1]]; update(); };
      const rm = el('button', 'mini danger', '✕'); rm.title = 'remove row';
      rm.onclick = () => { state.sides[i].rows.splice(ri, 1); update(); };
      acts.append(up, dn, rm);
      r.appendChild(acts);
      host.appendChild(r);
    });
    const addWrap = el('div', 'addwrap');
    const add = el('button', 'add', '+ Add gesture');
    add.disabled = state.sides[i].rows.length >= 5;
    add.onclick = () => {
      const used = state.sides[i].rows.map(r => r.marker);
      const next = ['tap1', 'tap2', 'hold', 'tap3', 'none'].find(m => !used.includes(m)) || 'none';
      state.sides[i].rows.push({ icon: null, marker: next, filament: 2 });
      update();
    };
    const ph = el('button', 'add', '+ Placeholder');
    ph.title = 'Empty row - keeps the slot so both buttons line up';
    ph.disabled = state.sides[i].rows.length >= 5;
    ph.onclick = () => { state.sides[i].rows.push({ icon: null, marker: 'none', filament: 2 }); update(); };
    addWrap.append(add, ph);
    host.appendChild(addWrap);
  }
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
        state.sides.forEach(sd => sd.rows.forEach(r => { if ((r.filament || 2) > max) r.filament = max; }));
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
  state.sides[pickTarget.side].rows[pickTarget.rowIdx].icon = ref;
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
  project = { name: file.name, files, buttons };
  const pf = readFilaments(files);
  const untouched = JSON.stringify(state.filaments) === JSON.stringify(defaults().filaments);
  if (untouched) state.filaments = pf.slice();
  else while (state.filaments.length < pf.length) state.filaments.push(pf[state.filaments.length]);
  $('#fileinfo').innerHTML = '';
  $('#fileinfo').append(
    el('strong', null, file.name),
    el('span', null, ` · ${buttons.length} button${buttons.length > 1 ? 's' : ''} detected · ${buttons[0].width.toFixed(1)} × ${buttons[0].height.toFixed(1)} mm`));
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
  for (let i = 0; i < 2; i++) {
    const b = project.buttons[sideIndexToButton(i)];
    if (!b) continue;
    const { groups } = composeSide(i);
    const map = wallToObject(b);
    const parts = usedFilaments(groups).map(f => {
      const m = extrude(polysFor(groups, f), b.topZ - state.style.depth, b.topZ + 0.02, map);
      if (m.tris.length && !isClosed(m.tris)) allClosed = false;
      return { filament: f, verts: m.verts, tris: m.tris };
    }).filter(p => p.tris.length);
    jobs.push({ button: b, parts });
  }
  return { jobs, allClosed };
}

async function doDownload() {
  const status = $('#status');
  if (!project) return;
  try {
    status.textContent = 'building geometry …';
    const { jobs, allClosed } = buildJobs();
    if (!jobs.some(j => j.parts.length)) { status.textContent = 'No icons set.'; return; }
    status.textContent = 'writing 3MF …';
    const zip = patch(project.files, jobs, state.filaments);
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

function sideSvg(i) {
  const side = composeSide(i);
  const g = side.geom;
  const paths = side.groups.map(group =>
    group.map(r => { let s = 'M'; for (let k = 0; k < r.length; k += 2) s += (k ? 'L' : '') + r[k].toFixed(3) + ' ' + (-r[k + 1]).toFixed(3); return s + 'Z'; }).join(' ')
  ).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${g.w}mm" height="${g.h}mm" viewBox="${-g.w / 2} ${-g.h / 2} ${g.w} ${g.h}">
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

  $('#swap').onclick = () => { const [a, b] = state.sides; state.sides = [b, a]; update(); };
  $('#invert').checked = state.swap;
  $('#invert').onchange = e => { state.swap = e.target.checked; update(); };
  $('#reset').onclick = () => {
    const keep = project ? readFilaments(project.files) : null;
    state = defaults(); if (keep) state.filaments = keep.slice();
    bindStyle(); $('#invert').checked = false; update();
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
  getDownloads().then(dl => { if (dl) $('#ziphint').style.display = 'block'; });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
