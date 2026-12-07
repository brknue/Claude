/* Trailplan — hike & camping planner. Plain JS, no build step.
 * Data lives in localStorage under "trailplan.v1" (this browser only).
 * Outside services (each can be turned off in Settings): OpenStreetMap / OpenTopoMap / Waymarked Trails tiles,
 * BRouter (routing), Open-Meteo (weather + elevation), Photon (place search), Overpass (OSM places & trails),
 * Transitous (open public-transport routing). Every text from them or from the user is escaped before innerHTML.
 */
(() => {
'use strict';
const D = window.TP_DATA;
const KEY = 'trailplan.v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2, '0');
const isoDay = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseDay = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, m - 1, d) : null; };
const addDays = (s, n) => { const d = parseDay(s) || new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };

const TABS = [
  { id: 'overview', n: 'Overview' }, { id: 'map', n: 'Map & route' }, { id: 'weather', n: 'Weather' },
  { id: 'travel', n: 'Getting there' }, { id: 'trails', n: 'Trails & apps' }, { id: 'pack', n: 'Packing' },
  { id: 'itin', n: 'Itinerary' }, { id: 'food', n: 'Food & water' }, { id: 'budget', n: 'Budget' },
  { id: 'group', n: 'Group & safety' }, { id: 'notes', n: 'Notes & to-dos' }
];
const SERVICES = [
  { k: 'tiles', n: 'Map tiles (OpenStreetMap, OpenTopoMap, Waymarked Trails, Esri satellite)' },
  { k: 'routing', n: 'Trail routing (BRouter, brouter.de)' },
  { k: 'weather', n: 'Weather & elevation (Open-Meteo)' },
  { k: 'search', n: 'Place search (Photon by Komoot, OpenStreetMap data)' },
  { k: 'osm', n: 'Places & hiking routes on the map (Overpass API, OpenStreetMap data)' },
  { k: 'transit', n: 'Train & bus connections (Transitous, open source)' }
];

/* ---------------- state ---------------- */
function defaultSettings() {
  return {
    units: 'metric', flat: 4, up: 300, down: 500, brk: 15, pace: 1,
    routing: 'brouter', profile: 'hiking-mountain', layer: 'OpenTopoMap', trailsOverlay: true, customTiles: '',
    tabs: TABS.map(t => ({ id: t.id, on: true })),
    links: D.links.map(l => ({ id: uid(), g: l.g, n: l.n, url: l.url, on: true })),
    poi: ['water', 'camp', 'hut', 'station'],
    services: Object.fromEntries(SERVICES.map(s => [s.k, true])),
    country: 'DE', home: null, packTemplates: clone(D.packTemplates)
  };
}
function newTrip(name) {
  const s = state ? state.settings : defaultSettings();
  const start = addDays(isoDay(new Date()), 7);
  return {
    id: uid(), name: name || 'My next hike', type: 'day', start, end: start, startTime: '08:00', country: s.country,
    desc: '', difficulty: 'moderate', currency: '', home: s.home ? clone(s.home) : null,
    wps: [], route: null, places: [], pack: [], itin: [], food: [], budget: [], todos: [],
    people: [{ id: uid(), name: 'Me', phone: '', ice: '', note: '' }], notes: '',
    travel: { to: null, back: null, outTime: '07:00', backTime: '17:00' }, returnBy: '', created: Date.now()
  };
}
let state = null;
function load() {
  try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
  if (!state || !Array.isArray(state.trips)) state = { trips: [], current: null, settings: defaultSettings() };
  const def = defaultSettings();
  state.settings = Object.assign(def, state.settings || {});
  state.settings.services = Object.assign(def.services, state.settings.services || {});
  // keep tab list in sync with TABS (new tabs appear, removed ones vanish)
  const known = state.settings.tabs.filter(t => TABS.some(x => x.id === t.id));
  for (const t of TABS) if (!known.some(k => k.id === t.id)) known.push({ id: t.id, on: true });
  state.settings.tabs = known;
  if (!state.trips.length) { const t = newTrip(); state.trips.push(t); state.current = t.id; }
  if (!state.trips.some(t => t.id === state.current)) state.current = state.trips[0].id;
  for (const t of state.trips) { const b = newTrip(); for (const k in b) if (t[k] === undefined) t[k] = b[k]; }
}
let saveTimer = 0;
function save(now) {
  clearTimeout(saveTimer);
  const doit = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Could not save – browser storage is full or blocked.'); } };
  if (now) doit(); else saveTimer = setTimeout(doit, 250);
}
const S = () => state.settings;
const trip = () => state.trips.find(t => t.id === state.current);
const country = (c) => D.countries.find(x => x.c === (c || trip().country)) || D.countries[D.countries.length - 1];
const svc = k => S().services[k] !== false;

/* ---------------- helpers ---------------- */
let toastT = 0;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3200); }
const imperial = () => S().units === 'imperial';
const fmtDist = m => imperial() ? (m / 1609.344).toFixed(m < 16093 ? 2 : 1) + ' mi' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km';
const fmtEle = m => m == null || !isFinite(m) ? '–' : imperial() ? Math.round(m * 3.28084).toLocaleString() + ' ft' : Math.round(m).toLocaleString() + ' m';
const fmtW = g => imperial() ? (g / 453.592).toFixed(2) + ' lb' : g >= 1000 ? (g / 1000).toFixed(2) + ' kg' : Math.round(g) + ' g';
const fmtH = h => { if (!isFinite(h) || h <= 0) return '–'; const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + pad(m % 60) + ' h'; };
const money = v => (Math.round(v * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (trip().currency || country().cur);
function hav(a, b) {
  const R = 6371000, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}
async function getJSON(url, opt) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(url, Object.assign({ signal: ctl.signal }, opt || {}));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(tm); }
}
function fill(tpl, ctx) { // only http(s) links are ever produced (links can come from imported backups)
  if (!/^https?:\/\//i.test(String(tpl || '').trim())) return '#';
  return String(tpl).trim().replace(/\{(\w+)\}/g, (m, k) => ctx[k] == null ? '' : /^[\w.,:+-]*$/.test(String(ctx[k])) ? String(ctx[k]) : encodeURIComponent(String(ctx[k])));
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/octet-stream' }));
  a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function pickFile(accept) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => res(i.files[0]); i.click(); });
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const safeName = s => String(s || 'trip').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'trip';
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { prompt('Copy this:', t); } }
function tripDays(t) {
  const a = parseDay(t.start), b = parseDay(t.end) || a; if (!a) return [];
  const out = []; for (let d = new Date(a); d <= b && out.length < 120; d.setDate(d.getDate() + 1)) out.push(isoDay(d));
  return out.length ? out : [t.start];
}
const dayLabel = s => { const d = parseDay(s); return d ? d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : s; };
const opts = (list, sel) => list.map(o => `<option value="${esc(o.v)}"${String(o.v) === String(sel) ? ' selected' : ''}>${esc(o.n)}</option>`).join('');

/* ---------------- route maths ---------------- */
function routeStats(c) {
  const out = { dist: 0, up: 0, down: 0, min: Infinity, max: -Infinity, cum: [0], hasEle: false };
  if (!c || c.length < 2) return out;
  let ref = null;
  for (let i = 0; i < c.length; i++) {
    if (i) { out.dist += hav(c[i - 1], c[i]); out.cum.push(out.dist); }
    const e = c[i][2];
    if (e != null && isFinite(e)) {
      out.hasEle = true; out.min = Math.min(out.min, e); out.max = Math.max(out.max, e);
      if (ref == null) ref = e; else if (e - ref >= 5) { out.up += e - ref; ref = e; } else if (ref - e >= 5) { out.down += ref - e; ref = e; }
    }
  }
  return out;
}
function hikeHours(dist, up, down) { // DIN 33466 style, with personal pace and breaks
  const s = S(), h = dist / 1000 / Math.max(.5, num(s.flat)), v = up / Math.max(50, num(s.up)) + down / Math.max(50, num(s.down));
  return (Math.max(h, v) + Math.min(h, v) / 2) * Math.max(.3, num(s.pace) || 1) * (1 + num(s.brk) / 100);
}
function nearestIdx(c, p, from) { let b = from || 0, bd = Infinity; for (let i = from || 0; i < c.length; i++) { const d = hav(c[i], p); if (d < bd) { bd = d; b = i; } } return b; }
function stages(t) { // split route at waypoints marked as overnight stops
  const c = t.route && t.route.c; if (!c || c.length < 2) return [];
  const cuts = [0]; let from = 0;
  for (const w of t.wps) if (w.stop) { const i = nearestIdx(c, [w.lat, w.lon], from); if (i > from && i < c.length - 1) { cuts.push(i); from = i; } }
  cuts.push(c.length - 1);
  const res = [];
  for (let k = 0; k < cuts.length - 1; k++) { const st = routeStats(c.slice(cuts[k], cuts[k + 1] + 1)); st.hours = hikeHours(st.dist, st.up, st.down); st.a = cuts[k]; st.b = cuts[k + 1]; res.push(st); }
  return res;
}
function difficultyGuess(st) {
  if (!st.dist) return '';
  const h = hikeHours(st.dist, st.up, st.down);
  if (h < 3 && st.up < 400) return 'easy'; if (h < 6 && st.up < 1000) return 'moderate'; if (h < 9 && st.up < 1600) return 'demanding'; return 'very demanding';
}
function tripCenter(t) {
  t = t || trip();
  if (t.route && t.route.c && t.route.c.length) { const c = t.route.c; return [c[0][0], c[0][1]]; }
  if (t.wps.length) return [t.wps[0].lat, t.wps[0].lon];
  if (t.places.length) return [t.places[0].lat, t.places[0].lon];
  if (map) { const c = map.getCenter(); return [c.lat, c.lng]; }
  return null;
}
function tripBounds(t) {
  const pts = [];
  if (t.route && t.route.c) for (const p of t.route.c) pts.push(p);
  for (const w of t.wps) pts.push([w.lat, w.lon]);
  for (const p of t.places) pts.push([p.lat, p.lon]);
  if (!pts.length) return null;
  let n = -90, s = 90, e = -180, w = 180;
  for (const p of pts) { n = Math.max(n, p[0]); s = Math.min(s, p[0]); e = Math.max(e, p[1]); w = Math.min(w, p[1]); }
  return { n, s, e, w };
}
function linkCtx(extra) {
  const t = trip(); let c = tripCenter(t), zoom = 13, b = tripBounds(t);
  if (!c && map) { const m = map.getCenter(); c = [m.lat, m.lng]; zoom = map.getZoom(); }
  c = c || [47.5, 10.5];
  if (!b) b = { n: c[0] + .05, s: c[0] - .05, e: c[1] + .08, w: c[1] - .08 };
  const tr = t.travel || {};
  const to = tr.to || (c ? { name: '', lat: c[0], lon: c[1] } : {});
  return Object.assign({
    lat: c[0].toFixed(5), lon: c[1].toFixed(5), zoom, name: t.name, n: b.n.toFixed(4), s: b.s.toFixed(4), e: b.e.toFixed(4), w: b.w.toFixed(4),
    from: t.home ? t.home.name : '', flat: t.home ? t.home.lat : '', flon: t.home ? t.home.lon : '',
    to: to.name || '', tlat: to.lat, tlon: to.lon, date: t.start, dmy: t.start ? t.start.split('-').reverse().join('.') : '', time: tr.outTime || '08:00', country: t.country
  }, extra || {});
}

/* ---------------- tabs & layout ---------------- */
let curTab = 'overview';
function renderTabs() {
  const list = S().tabs.filter(t => t.on).map(t => TABS.find(x => x.id === t.id));
  if (!list.some(t => t.id === curTab) && curTab !== 'settings') curTab = list.length ? list[0].id : 'settings';
  $('#tabs').innerHTML = list.map(t => `<button role="tab" data-tab="${t.id}" aria-selected="${t.id === curTab}">${esc(t.n)}</button>`).join('');
}
function renderTripSel() {
  $('#tripSel').innerHTML = state.trips.map(t => `<option value="${esc(t.id)}"${t.id === state.current ? ' selected' : ''}>${esc(t.name || 'Untitled')}${t.start ? ' · ' + esc(t.start) : ''}</option>`).join('');
}
const sections = {};
function sec(id) {
  if (!sections[id]) { const s = document.createElement('section'); s.className = 'tab'; s.id = 'tab-' + id; $('#main').appendChild(s); sections[id] = s; }
  return sections[id];
}
function show(id) {
  curTab = id; renderTabs();
  for (const k in sections) sections[k].classList.toggle('on', k === id);
  const s = sec(id); s.classList.add('on');
  (R[id] || R.overview)(s);
  if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  window.scrollTo(0, 0);
}
const rerender = () => { renderTripSel(); show(curTab); };

/* generic list editing: inputs carry data-col (collection), data-id, data-f (field) */
function onListInput(e) {
  const el = e.target; const col = el.dataset.col; if (!col) return;
  const t = trip(); const arr = t[col];
  const it = arr && arr.find(x => x.id === el.dataset.id); if (!it) return;
  const f = el.dataset.f;
  it[f] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? num(el.value) : el.value;
  save();
  if (e.type === 'change') { const s = sections[curTab]; const tot = s && s._totals; if (tot) tot(); if (el.dataset.rr) R[curTab](s); if (col === 'wps' && f === 'stop') { drawTrip(); renderMapSide(); } if (col === 'places') drawTrip(); }
  if (curTab === 'group' && $('#planText')) $('#planText').value = planText();
}
function delItem(col, id) { const t = trip(); t[col] = t[col].filter(x => x.id !== id); save(); }

/* ---------------- place search (Photon) ---------------- */
let suggT = 0;
async function searchPlaces(q, near) {
  if (!svc('search')) { toast('Place search is turned off in Settings.'); return []; }
  let url = 'https://photon.komoot.io/api/?limit=7&q=' + encodeURIComponent(q);
  if (near) url += '&lat=' + near[0].toFixed(3) + '&lon=' + near[1].toFixed(3);
  const j = await getJSON(url);
  return (j.features || []).map(f => {
    const p = f.properties || {};
    const sub = [p.osm_value && p.osm_value !== 'yes' ? p.osm_value.replace(/_/g, ' ') : '', p.city || p.county, p.state, p.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i && v !== p.name).join(', ');
    return { name: p.name || p.street || q, sub, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], cc: (p.countrycode || '').toUpperCase() };
  });
}
function placeField(key, value, label, ph) {
  return `<label class="f">${esc(label)}<div class="sugg"><input type="search" data-place="${key}" value="${esc(value ? value.name : '')}" placeholder="${esc(ph || 'Type a town, station or place…')}" autocomplete="off"></div></label>`;
}
function bindPlaces(root, onPick) {
  for (const inp of $$('input[data-place]', root)) {
    const box = inp.parentNode; let items = [];
    const close = () => { const u = $('ul', box); if (u) u.remove(); };
    inp.addEventListener('input', () => {
      clearTimeout(suggT); const q = inp.value.trim(); if (q.length < 3) { close(); return; }
      suggT = setTimeout(async () => {
        try { items = await searchPlaces(q, tripCenter()); } catch (e) { items = []; }
        close(); if (!items.length) return;
        const ul = document.createElement('ul');
        ul.innerHTML = items.map((p, i) => `<li data-i="${i}"><b>${esc(p.name)}</b> <small>${esc(p.sub)}</small></li>`).join('');
        ul.addEventListener('mousedown', ev => { const li = ev.target.closest('li'); if (!li) return; ev.preventDefault(); const p = items[+li.dataset.i]; inp.value = p.name; close(); onPick(inp.dataset.place, { name: p.name, lat: p.lat, lon: p.lon, cc: p.cc }); });
        box.appendChild(ul);
      }, 350);
    });
    inp.addEventListener('blur', () => setTimeout(close, 200));
    inp.addEventListener('change', () => { if (!inp.value.trim()) onPick(inp.dataset.place, null); });
  }
}

/* ======================= RENDERERS ======================= */
const R = {};

/* ---------- Overview ---------- */
R.overview = (s) => {
  const t = trip(), st = routeStats(t.route && t.route.c), stg = stages(t), days = tripDays(t);
  const packed = t.pack.filter(p => p.done).length, todo = t.todos.filter(p => p.done).length;
  const until = Math.ceil((parseDay(t.start) - new Date(new Date().toDateString())) / 864e5);
  const hours = st.dist ? hikeHours(st.dist, st.up, st.down) : 0;
  s.innerHTML = `
  <div class="grid">
    <div class="card">
      <h2>Trip</h2>
      <label class="f">Name<input type="text" data-t="name" value="${esc(t.name)}"></label>
      <div class="row">
        <label class="f grow">Type<select data-t="type">${opts(D.tripTypes.map(x => ({ v: x.k, n: x.n })), t.type)}</select></label>
        <label class="f grow">Country<select data-t="country">${opts(D.countries.map(x => ({ v: x.c, n: x.n })), t.country)}</select></label>
      </div>
      <div class="row">
        <label class="f grow">Start<input type="date" data-t="start" value="${esc(t.start)}"></label>
        <label class="f grow">End<input type="date" data-t="end" value="${esc(t.end)}"></label>
        <label class="f grow">Start hiking at<input type="time" data-t="startTime" value="${esc(t.startTime)}"></label>
      </div>
      <div class="row">
        <label class="f grow">Difficulty<select data-t="difficulty">${opts(['easy', 'moderate', 'demanding', 'very demanding', 'alpine'].map(v => ({ v, n: v })), t.difficulty)}</select></label>
        <label class="f grow">Currency<input type="text" data-t="currency" value="${esc(t.currency)}" placeholder="${esc(country().cur)}"></label>
      </div>
      ${placeField('home', t.home, 'Travel from (home / starting town)')}
      <label class="f">Description<textarea data-t="desc" placeholder="What is the plan?">${esc(t.desc)}</textarea></label>
    </div>
    <div>
      <div class="card">
        <h2>${esc(t.name || 'Trip')}</h2>
        <p class="mut small" style="margin-top:-6px">${esc((D.tripTypes.find(x => x.k === t.type) || {}).n || '')} · ${esc(country().n)} · ${days.length} day${days.length > 1 ? 's' : ''}${isFinite(until) ? ' · ' + (until > 0 ? 'in ' + until + ' days' : until === 0 ? 'today' : 'past') : ''}</p>
        <div class="stats">
          <div class="stat"><b>${st.dist ? fmtDist(st.dist) : '–'}</b><span>distance</span></div>
          <div class="stat"><b>${st.hasEle ? '↑ ' + fmtEle(st.up) : '–'}</b><span>ascent</span></div>
          <div class="stat"><b>${st.hasEle ? '↓ ' + fmtEle(st.down) : '–'}</b><span>descent</span></div>
          <div class="stat"><b>${fmtH(hours)}</b><span>walking time</span></div>
          <div class="stat"><b>${st.hasEle ? fmtEle(st.max) : '–'}</b><span>highest point</span></div>
          <div class="stat"><b>${stg.length || '–'}</b><span>stage${stg.length === 1 ? '' : 's'}</span></div>
        </div>
        ${st.dist ? `<p class="small mut">Estimated difficulty from the route: <b>${esc(difficultyGuess(st))}</b>. Times use your pace from Settings (${esc(S().flat)} km/h, ${esc(S().up)} m/h up, +${esc(S().brk)} % breaks).</p>` : `<div class="hint">No route yet. Open <a href="#map" data-go="map">Map &amp; route</a> to draw one, import a GPX file, or pick a hiking route from OpenStreetMap in <a href="#trails" data-go="trails">Trails &amp; apps</a>.</div>`}
        ${stg.length > 1 ? `<div class="scroll"><table><tr><th>Day</th><th>Distance</th><th>Up</th><th>Down</th><th>Time</th></tr>${stg.map((x, i) => `<tr><td>${esc(days[i] ? dayLabel(days[i]) : 'Stage ' + (i + 1))}</td><td>${fmtDist(x.dist)}</td><td>${fmtEle(x.up)}</td><td>${fmtEle(x.down)}</td><td>${fmtH(x.hours)}</td></tr>`).join('')}</table></div>` : ''}
      </div>
      <div class="card">
        <h2>Ready?</h2>
        <p class="small" style="margin:0 0 4px">Packing ${packed}/${t.pack.length}</p><div class="progress"><i style="width:${t.pack.length ? packed / t.pack.length * 100 : 0}%"></i></div>
        <p class="small" style="margin:10px 0 4px">To-dos ${todo}/${t.todos.length}</p><div class="progress"><i style="width:${t.todos.length ? todo / t.todos.length * 100 : 0}%"></i></div>
        <div class="row" style="margin-top:12px">
          <button class="btn sm" data-go="weather">☀ Weather</button><button class="btn sm" data-go="travel">🚆 Trains</button><button class="btn sm" data-go="pack">🎒 Packing</button><button class="btn sm" data-go="group">🆘 Safety</button>
        </div>
      </div>
      <div class="card noprint">
        <h2>This trip</h2>
        <div class="row">
          <button class="btn sm" data-a="print">🖨 Print trip sheet</button>
          <button class="btn sm" data-a="dup">Duplicate</button>
          <button class="btn sm" data-a="exp">Export trip (.json)</button>
          <button class="btn sm" data-a="imp">Import trip</button>
          <button class="btn sm danger" data-a="del">Delete trip</button>
        </div>
      </div>
    </div>
  </div>`;
  bindPlaces(s, (k, p) => { t.home = p; if (p) { S().home = S().home || clone(p); } save(); });
};

/* ---------- Map ---------- */
let map = null, layers = {}, mode = 'pan', hoverMk = null, poiLayer, trailLayer, tripLayer, baseLayers = {}, overlays = {};
R.map = (s) => {
  if (!s._built) {
    s._built = true;
    s.innerHTML = `
    <div class="maplayout">
      <div>
        <div id="map"></div>
        <div class="card" style="margin-top:12px" id="profCard"><div class="bar2"><h2>Elevation profile</h2><span class="small mut" id="profInfo"></span></div><canvas id="prof" height="150"></canvas></div>
      </div>
      <div class="side" id="mapSide"></div>
    </div>`;
    initMap();
  }
  setTimeout(() => { map.invalidateSize(); }, 30);
  renderMapSide(); drawProfile();
};
function tileOK() { return svc('tiles'); }
function initMap() {
  map = L.map('map', { zoomControl: true, worldCopyJump: true });
  const s = S();
  const mk = (url, o) => L.tileLayer(url, Object.assign({ maxZoom: 19, crossOrigin: true }, o));
  baseLayers = {
    'OpenTopoMap': mk('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: 'Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | Style © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' }),
    'OpenStreetMap': mk('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }),
    'Satellite (Esri)': mk('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' })
  };
  if (s.customTiles && /^https:\/\//.test(s.customTiles)) baseLayers['Custom'] = mk(s.customTiles, { attribution: 'Custom layer' });
  overlays = { 'Hiking trails (Waymarked Trails)': mk('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', { opacity: .8, attribution: 'Trails © <a href="https://waymarkedtrails.org">Waymarked Trails</a> (CC-BY-SA)' }) };
  if (tileOK()) {
    (baseLayers[s.layer] || baseLayers.OpenTopoMap).addTo(map);
    if (s.trailsOverlay) overlays['Hiking trails (Waymarked Trails)'].addTo(map);
    L.control.layers(baseLayers, overlays).addTo(map);
  }
  L.control.scale({ imperial: imperial(), metric: !imperial() }).addTo(map);
  map.on('baselayerchange', e => { S().layer = e.name; save(); });
  map.on('overlayadd overlayremove', e => { S().trailsOverlay = e.type === 'overlayadd'; save(); });
  poiLayer = L.layerGroup().addTo(map); trailLayer = L.layerGroup().addTo(map); tripLayer = L.layerGroup().addTo(map);
  map.on('click', onMapClick);
  const Modes = L.Control.extend({ options: { position: 'topleft' }, onAdd() {
    const d = L.DomUtil.create('div', 'leaflet-bar modebar');
    d.innerHTML = [['pan', '✋', 'Move the map'], ['wp', '➕', 'Add route points'], ['place', '📍', 'Mark a place']].map(m => `<a href="#" role="button" data-mm="${m[0]}" title="${m[2]}">${m[1]}</a>`).join('');
    L.DomEvent.disableClickPropagation(d);
    d.addEventListener('click', e => { const a = e.target.closest('[data-mm]'); if (!a) return; e.preventDefault(); setMode(a.dataset.mm); });
    return d;
  } });
  new Modes().addTo(map);
  const b = tripBounds(trip());
  if (b) map.fitBounds([[b.s, b.w], [b.n, b.e]], { padding: [30, 30], maxZoom: 14 });
  else if (trip().home) map.setView([trip().home.lat, trip().home.lon], 10); else map.setView([47.3, 10.8], 7);
  drawTrip();
}
const wpIcon = (i, stop) => L.divIcon({ className: '', html: `<div class="wpicon" style="${stop ? 'background:#7c3aed' : ''}">${stop ? '☾' : i + 1}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] });
const emIcon = em => L.divIcon({ className: 'emicon', html: esc(em), iconSize: [26, 26], iconAnchor: [13, 13] });
function drawTrip() {
  if (!map) return;
  const t = trip(); tripLayer.clearLayers();
  if (t.route && t.route.c && t.route.c.length > 1) {
    const ll = t.route.c.map(p => [p[0], p[1]]);
    L.polyline(ll, { color: '#ffffff', weight: 8, opacity: .8 }).addTo(tripLayer);
    L.polyline(ll, { color: '#e11d48', weight: 4.5, opacity: .95 }).addTo(tripLayer);
  }
  t.wps.forEach((w, i) => {
    const m = L.marker([w.lat, w.lon], { icon: wpIcon(i, w.stop), draggable: true, title: w.name || 'Waypoint ' + (i + 1) }).addTo(tripLayer);
    m.on('dragend', () => { const p = m.getLatLng(); w.lat = +p.lat.toFixed(6); w.lon = +p.lng.toFixed(6); save(); recompute(); });
    m.bindPopup(() => popupEl(`<b>${esc(w.name || 'Waypoint ' + (i + 1))}</b>`, [
      [w.stop ? 'Not an overnight stop' : 'Overnight stop here', () => { w.stop = !w.stop; save(); drawTrip(); renderMapSide(); drawProfile(); }],
      ['Remove', () => { t.wps.splice(t.wps.indexOf(w), 1); save(); recompute(); }]
    ]));
  });
  for (const p of t.places) {
    const k = D.placeKinds.find(x => x.k === p.kind) || D.placeKinds[0];
    L.marker([p.lat, p.lon], { icon: emIcon(k.icon), title: p.name }).addTo(tripLayer)
      .bindPopup(() => popupEl(`<b>${esc(p.name)}</b><br><span class="small mut">${esc(k.n)}${p.note ? ' · ' + esc(p.note) : ''}</span>`, [['Remove', () => { delItem('places', p.id); drawTrip(); renderMapSide(); }]]));
  }
}
function popupEl(html, btns) {
  const d = document.createElement('div'); d.innerHTML = html;
  const r = document.createElement('div'); r.className = 'row';
  for (const [n, fn] of btns) { const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = n; b.onclick = () => { map.closePopup(); fn(); }; r.appendChild(b); }
  d.appendChild(r); return d;
}
function setMode(m) {
  mode = m; map.getContainer().style.cursor = mode === 'pan' ? '' : 'crosshair';
  $$('.modebar a').forEach(a => a.classList.toggle('on', a.dataset.mm === mode)); renderMapSide();
  if (m !== 'pan') toast(m === 'wp' ? 'Tap the map to add route points' : 'Tap the map to mark a place');
}
function onMapClick(e) {
  const t = trip(), lat = +e.latlng.lat.toFixed(6), lon = +e.latlng.lng.toFixed(6);
  if (mode === 'wp') {
    if (t.route && t.route.src !== 'draw' && !t.wps.length && !confirm('Replace the imported track with a new drawn route?')) return;
    t.wps.push({ id: uid(), lat, lon, name: '', stop: false }); save(); recompute();
  } else if (mode === 'place') {
    t.places.push({ id: uid(), lat, lon, name: 'Place ' + (t.places.length + 1), kind: 'pin', note: '' }); save(); drawTrip(); renderMapSide();
  }
}
let recompT = 0, routing = false;
function recompute() { drawTrip(); renderMapSide(); clearTimeout(recompT); recompT = setTimeout(computeRoute, 400); }
async function computeRoute() {
  const t = trip(), w = t.wps;
  if (w.length < 2) { t.route = !w.length && t.route && t.route.src !== 'draw' ? t.route : null; save(); drawTrip(); renderMapSide(); drawProfile(); return; }
  routing = true; renderMapSide();
  let c = null, src = 'draw';
  if (S().routing === 'brouter' && svc('routing')) {
    try {
      const ll = w.map(p => p.lon.toFixed(6) + ',' + p.lat.toFixed(6)).join('|');
      const j = await getJSON(`https://brouter.de/brouter?lonlats=${ll}&profile=${encodeURIComponent(S().profile)}&alternativeidx=0&format=geojson`);
      const g = j.features[0].geometry.coordinates; c = g.map(p => [+p[1].toFixed(6), +p[0].toFixed(6), p[2] != null ? Math.round(p[2] * 10) / 10 : null]);
    } catch (e) { toast('Trail routing failed (' + e.message + '). Drawing straight lines instead.'); }
  }
  if (!c) { c = densify(w.map(p => [p.lat, p.lon])); await addElevation(c); }
  if (trip() !== t) return;
  t.route = { c, src }; routing = false; save(); drawTrip(); renderMapSide(); drawProfile();
}
function densify(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.min(200, Math.ceil(hav(a, b) / 60)));
    for (let k = 0; k < n; k++) out.push([+(a[0] + (b[0] - a[0]) * k / n).toFixed(6), +(a[1] + (b[1] - a[1]) * k / n).toFixed(6), null]);
  }
  const l = pts[pts.length - 1]; out.push([l[0], l[1], null]); return out;
}
async function addElevation(c) { // Open-Meteo elevation for up to 300 sampled points, linear in between
  if (!svc('weather') || !c.length) return;
  const n = Math.min(300, c.length), idx = [];
  for (let k = 0; k < n; k++) idx.push(Math.round(k * (c.length - 1) / Math.max(1, n - 1)));
  const uniq = [...new Set(idx)];
  try {
    for (let i = 0; i < uniq.length; i += 100) {
      const part = uniq.slice(i, i + 100);
      const j = await getJSON('https://api.open-meteo.com/v1/elevation?latitude=' + part.map(k => c[k][0].toFixed(5)).join(',') + '&longitude=' + part.map(k => c[k][1].toFixed(5)).join(','));
      part.forEach((k, q) => { c[k][2] = j.elevation[q]; });
    }
    let last = 0;
    for (let a = 1; a < uniq.length; a++) {
      const i0 = uniq[a - 1], i1 = uniq[a];
      for (let k = i0 + 1; k < i1; k++) c[k][2] = Math.round((c[i0][2] + (c[i1][2] - c[i0][2]) * (k - i0) / (i1 - i0)) * 10) / 10;
      last = i1;
    }
  } catch (e) { toast('Could not load elevation data.'); }
}
function renderMapSide() {
  const el = $('#mapSide'); if (!el) return;
  const t = trip(), s = S(), st = routeStats(t.route && t.route.c), stg = stages(t);
  el.innerHTML = `
  <div class="card">
    ${placeField('mapsearch', null, 'Search a place', 'Mountain, village, hut, lake…')}
    <div class="row">
      <button class="btn sm ${mode === 'pan' ? 'on' : ''}" data-mode="pan">✋ Move</button>
      <button class="btn sm ${mode === 'wp' ? 'on' : ''}" data-mode="wp">➕ Route point</button>
      <button class="btn sm ${mode === 'place' ? 'on' : ''}" data-mode="place">📍 Place</button>
      <button class="btn sm ic" data-m="locate" title="My location">◎</button>
    </div>
    <p class="small mut" style="margin:8px 0 0">${mode === 'wp' ? 'Tap the map to add route points. Drag them to move.' : mode === 'place' ? 'Tap the map to mark a camp, hut, water source…' : 'Choose “Route point” to draw your hike.'}</p>
  </div>
  <div class="card">
    <div class="bar2"><h2>Route</h2>${routing ? '<span class="small mut">routing…</span>' : ''}</div>
    <div class="row" style="margin-bottom:8px">
      <select data-s="routing" class="grow">${opts([{ v: 'brouter', n: 'Follow trails (BRouter)' }, { v: 'line', n: 'Straight lines' }], s.routing)}</select>
      ${s.routing === 'brouter' ? `<select data-s="profile" class="grow">${opts([{ v: 'hiking-mountain', n: 'Hiking (mountain)' }, { v: 'trekking', n: 'Trekking / gentle' }, { v: 'shortest', n: 'Shortest path' }], s.profile)}</select>` : ''}
    </div>
    <div class="stats">
      <div class="stat"><b>${st.dist ? fmtDist(st.dist) : '–'}</b><span>distance</span></div>
      <div class="stat"><b>${st.hasEle ? fmtEle(st.up) : '–'}</b><span>ascent</span></div>
      <div class="stat"><b>${st.hasEle ? fmtEle(st.down) : '–'}</b><span>descent</span></div>
      <div class="stat"><b>${fmtH(st.dist ? hikeHours(st.dist, st.up, st.down) : 0)}</b><span>time</span></div>
    </div>
    ${t.route && t.route.src && t.route.src !== 'draw' ? `<p class="small mut">Track from ${t.route.src === 'gpx' ? 'GPX file' : 'OpenStreetMap hiking route'}${t.route.label ? ': ' + esc(t.route.label) : ''}.</p>` : ''}
    ${stg.length > 1 ? `<h3>Stages</h3><div class="small">${stg.map((x, i) => `Day ${i + 1}: ${fmtDist(x.dist)}, ↑${fmtEle(x.up)} ↓${fmtEle(x.down)}, ${fmtH(x.hours)}`).join('<br>')}</div>` : ''}
    <h3>Route points ${t.wps.length ? `<span class="pill">${t.wps.length}</span>` : ''}</h3>
    <div class="list">${t.wps.map((w, i) => `
      <div class="item"><span class="pill">${i + 1}</span>
        <input type="text" class="grow" data-col="wps" data-id="${esc(w.id)}" data-f="name" value="${esc(w.name)}" placeholder="Waypoint ${i + 1}">
        <label class="small" title="Overnight stop – splits the route into days"><input type="checkbox" class="chk" data-col="wps" data-id="${esc(w.id)}" data-f="stop" ${w.stop ? 'checked' : ''}>☾</label>
        <button class="btn sm ic" data-wp="up" data-i="${i}" title="Move up">↑</button><button class="btn sm ic" data-wp="del" data-i="${i}" title="Remove">✕</button>
      </div>`).join('') || '<p class="small mut">No route points yet.</p>'}</div>
    <div class="row" style="margin-top:8px">
      <button class="btn sm" data-m="reverse">⇅ Reverse</button><button class="btn sm" data-m="loop">↺ Back to start</button>
      <button class="btn sm" data-m="fit">⤢ Zoom to route</button><button class="btn sm danger" data-m="clear">Clear route</button>
    </div>
    <div class="row" style="margin-top:8px">
      <button class="btn sm" data-m="gpxin">⬆ Import GPX</button><button class="btn sm" data-m="gpxout">⬇ Export GPX</button><button class="btn sm" data-m="geojson">⬇ GeoJSON</button>
    </div>
  </div>
  <div class="card">
    <h2>My places</h2>
    <div class="list">${t.places.map(p => `
      <div class="item">
        <select data-col="places" data-id="${esc(p.id)}" data-f="kind" style="width:58px">${D.placeKinds.map(k => `<option value="${k.k}"${k.k === p.kind ? ' selected' : ''}>${k.icon} ${esc(k.n)}</option>`).join('')}</select>
        <input type="text" class="grow" data-col="places" data-id="${esc(p.id)}" data-f="name" value="${esc(p.name)}">
        <button class="btn sm ic" data-pl="go" data-id="${esc(p.id)}" title="Show">◎</button><button class="btn sm ic" data-pl="del" data-id="${esc(p.id)}" title="Remove">✕</button>
      </div>`).join('') || '<p class="small mut">Mark camps, huts, water, parking… with “📍 Place”.</p>'}</div>
  </div>
  <div class="card">
    <h2>Find on the map <span class="small mut">(OpenStreetMap)</span></h2>
    <div class="row">${D.poiKinds.map(k => `<label class="pill"><input type="checkbox" data-poi="${k.k}" ${s.poi.includes(k.k) ? 'checked' : ''}> ${k.icon} ${esc(k.n)}</label>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button class="btn sm pri" data-m="poi">Search this map area</button><button class="btn sm" data-m="poiclear">Hide</button></div>
    <p class="small mut" id="poiInfo" style="margin:6px 0 0"></p>
  </div>`;
  bindPlaces(el, (k, p) => { if (!p) return; map.setView([p.lat, p.lon], 14); const m = L.marker([p.lat, p.lon], { icon: emIcon('🔎') }).addTo(poiLayer); m.bindPopup(() => popupEl(`<b>${esc(p.name)}</b>`, [['Add as route point', () => { trip().wps.push({ id: uid(), lat: p.lat, lon: p.lon, name: p.name, stop: false }); save(); recompute(); }], ['Save as place', () => { trip().places.push({ id: uid(), lat: p.lat, lon: p.lon, name: p.name, kind: 'pin', note: '' }); save(); drawTrip(); renderMapSide(); }]])).openPopup(); });
}
async function mapAction(a) {
  const t = trip();
  if (a === 'locate') { navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => map.setView([p.coords.latitude, p.coords.longitude], 14), () => toast('Location not available.')) : toast('Location not available.'); }
  if (a === 'reverse') { t.wps.reverse(); if (!t.wps.length && t.route) t.route.c.reverse(); save(); t.wps.length ? recompute() : (drawTrip(), drawProfile(), renderMapSide()); }
  if (a === 'loop' && t.wps.length > 1) { const f = t.wps[0]; t.wps.push({ id: uid(), lat: f.lat, lon: f.lon, name: f.name, stop: false }); save(); recompute(); }
  if (a === 'fit') { const b = tripBounds(t); if (b) map.fitBounds([[b.s, b.w], [b.n, b.e]], { padding: [30, 30], maxZoom: 15 }); }
  if (a === 'clear' && confirm('Remove the route and all route points?')) { t.wps = []; t.route = null; save(); drawTrip(); renderMapSide(); drawProfile(); }
  if (a === 'gpxout') { if (!t.route && !t.places.length) return toast('Nothing to export yet.'); download(safeName(t.name) + '.gpx', toGPX(t), 'application/gpx+xml'); }
  if (a === 'geojson') { if (!t.route) return toast('No route yet.'); download(safeName(t.name) + '.geojson', JSON.stringify(toGeoJSON(t)), 'application/geo+json'); }
  if (a === 'gpxin') { const f = await pickFile('.gpx,application/gpx+xml'); if (f) importGPX(await f.text(), f.name); }
  if (a === 'poi') findPOI();
  if (a === 'poiclear') { poiLayer.clearLayers(); trailLayer.clearLayers(); $('#poiInfo').textContent = ''; }
}
function toGPX(t) {
  const x = s => esc(s);
  let g = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Trailplan" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${x(t.name)}</name></metadata>\n`;
  for (const p of t.places) g += `<wpt lat="${p.lat}" lon="${p.lon}"><name>${x(p.name)}</name><type>${x(p.kind)}</type>${p.note ? `<desc>${x(p.note)}</desc>` : ''}</wpt>\n`;
  t.wps.forEach((w, i) => { if (w.name || w.stop) g += `<wpt lat="${w.lat}" lon="${w.lon}"><name>${x(w.name || (w.stop ? 'Overnight ' : 'Waypoint ') + (i + 1))}</name></wpt>\n`; });
  if (t.route && t.route.c) g += `<trk><name>${x(t.name)}</name><trkseg>\n${t.route.c.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ''}</trkpt>`).join('\n')}\n</trkseg></trk>\n`;
  return g + '</gpx>\n';
}
function toGeoJSON(t) {
  const f = [{ type: 'Feature', properties: { name: t.name }, geometry: { type: 'LineString', coordinates: t.route.c.map(p => p[2] != null ? [p[1], p[0], p[2]] : [p[1], p[0]]) } }];
  for (const p of t.places) f.push({ type: 'Feature', properties: { name: p.name, kind: p.kind }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } });
  return { type: 'FeatureCollection', features: f };
}
async function importGPX(text, fname) {
  let doc; try { doc = new DOMParser().parseFromString(text, 'application/xml'); } catch (e) { return toast('Not a GPX file.'); }
  const pts = $$('trkpt', doc).length ? $$('trkpt', doc) : $$('rtept', doc);
  let c = pts.map(p => { const e = p.getElementsByTagName('ele')[0]; return [+(+p.getAttribute('lat')).toFixed(6), +(+p.getAttribute('lon')).toFixed(6), e ? Math.round(parseFloat(e.textContent) * 10) / 10 : null]; }).filter(p => isFinite(p[0]) && isFinite(p[1]));
  if (c.length > 6000) { const k = Math.ceil(c.length / 6000); c = c.filter((p, i) => i % k === 0 || i === c.length - 1); }
  const t = trip();
  const wpts = $$('wpt', doc).map(w => ({ id: uid(), lat: +w.getAttribute('lat'), lon: +w.getAttribute('lon'), name: (w.getElementsByTagName('name')[0] || {}).textContent || 'GPX point', kind: 'pin', note: '' })).filter(p => isFinite(p.lat));
  if (!c.length && !wpts.length) return toast('No track or points found in this file.');
  if (c.length > 1) {
    if (c.every(p => p[2] == null)) { toast('Loading elevation…'); await addElevation(c); }
    t.route = { c, src: 'gpx', label: ((doc.getElementsByTagName('name')[0] || {}).textContent || fname || '').slice(0, 80) }; t.wps = [];
  }
  t.places.push(...wpts.slice(0, 200)); save();
  drawTrip(); renderMapSide(); drawProfile(); mapAction('fit');
  toast(`Imported ${c.length} track points and ${wpts.length} waypoints.`);
}
function classify(tags) {
  if (tags.amenity === 'drinking_water' || tags.natural === 'spring') return 'water';
  if (tags.tourism === 'camp_site') return 'camp';
  if (/alpine_hut|wilderness_hut/.test(tags.tourism || '') || tags.amenity === 'shelter') return 'hut';
  if (tags.railway || tags.highway === 'bus_stop') return 'station';
  if (tags.amenity === 'parking') return 'parking';
  if (tags.natural === 'peak') return 'peak';
  if (tags.tourism === 'viewpoint') return 'view';
  if (tags.shop || /restaurant|cafe/.test(tags.amenity || '')) return 'food';
  if (tags.amenity === 'toilets') return 'toilet';
  return 'pin';
}
async function overpass(q) {
  if (!svc('osm')) throw new Error('OpenStreetMap search is turned off in Settings');
  return getJSON('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
}
async function findPOI() {
  const info = $('#poiInfo');
  if (map.getZoom() < 11) { info.textContent = 'Zoom in closer first (the area is too large).'; return; }
  const kinds = D.poiKinds.filter(k => S().poi.includes(k.k)); if (!kinds.length) { info.textContent = 'Tick at least one kind.'; return; }
  const b = map.getBounds(), bb = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(v => v.toFixed(4)).join(',');
  const q = '[out:json][timeout:25];(' + kinds.map(k => k.q.split(';').filter(Boolean).map(x => x + '(' + bb + ');').join('')).join('') + ');out center 400;';
  info.textContent = 'Searching OpenStreetMap…';
  try {
    const j = await overpass(q); poiLayer.clearLayers();
    for (const el of j.elements || []) {
      const lat = el.lat != null ? el.lat : el.center && el.center.lat, lon = el.lon != null ? el.lon : el.center && el.center.lon; if (lat == null) continue;
      const tg = el.tags || {}, kk = classify(tg), k = D.poiKinds.find(x => x.k === kk) || { icon: '📍', n: 'Place' };
      const name = tg.name || k.n, extra = [tg.ele ? fmtEle(+tg.ele) : '', tg.opening_hours, tg.fee === 'yes' ? 'fee' : '', tg.website ? 'website' : ''].filter(Boolean).join(' · ');
      L.marker([lat, lon], { icon: emIcon(k.icon), title: name, opacity: .85 }).addTo(poiLayer).bindPopup(() => {
        const d = popupEl(`<b>${esc(name)}</b><br><span class="small mut">${esc(k.n)}${extra ? ' · ' + esc(extra) : ''}</span>`, [
          ['Save to my places', () => { trip().places.push({ id: uid(), lat, lon, name, kind: D.placeKinds.some(x => x.k === kk) ? kk : 'pin', note: '' }); save(); drawTrip(); renderMapSide(); }],
          ['Add as route point', () => { trip().wps.push({ id: uid(), lat, lon, name, stop: false }); save(); recompute(); }]
        ].concat(kk === 'station' ? [['Train destination', () => { trip().travel.to = { name, lat, lon }; save(); toast('Set as destination in “Getting there”.'); }]] : []));
        if (/^https?:\/\//.test(tg.website || '')) { const a = document.createElement('a'); a.href = tg.website; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Website ↗'; a.className = 'small'; d.insertBefore(a, d.lastChild); }
        return d;
      });
    }
    info.textContent = (j.elements || []).length + ' found. Tap one to save it.';
  } catch (e) { info.textContent = 'Search failed: ' + e.message; }
}
/* elevation profile */
function drawProfile() {
  const cv = $('#prof'); if (!cv) return;
  const t = trip(), c = t.route && t.route.c, st = routeStats(c), stg = stages(t);
  const w = cv.clientWidth || 600, h = 150, dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
  const css = getComputedStyle(document.documentElement), fg = css.getPropertyValue('--mut').trim(), acc = css.getPropertyValue('--acc').trim();
  $('#profInfo').textContent = st.hasEle ? `${fmtEle(st.min)} – ${fmtEle(st.max)}` : '';
  if (!c || !st.hasEle) { g.fillStyle = fg; g.font = '13px system-ui'; g.fillText(c ? 'No elevation data for this route.' : 'Draw or import a route to see its profile.', 10, 24); cv._d = null; return; }
  const L0 = 44, B = 20, W = w - L0 - 8, H = h - B - 8, lo = st.min - 20, hi = st.max + 20;
  const X = d => L0 + d / st.dist * W, Y = e => 8 + H - (e - lo) / (hi - lo) * H;
  g.strokeStyle = 'rgba(128,128,128,.25)'; g.fillStyle = fg; g.font = '11px system-ui'; g.lineWidth = 1;
  for (let k = 0; k <= 3; k++) { const e = lo + (hi - lo) * k / 3; g.beginPath(); g.moveTo(L0, Y(e)); g.lineTo(L0 + W, Y(e)); g.stroke(); g.fillText(fmtEle(e), 2, Y(e) + 4); }
  const nt = w < 520 ? 2 : 4;
  for (let k = 0; k <= nt; k++) { const d = st.dist * k / nt; g.fillText(fmtDist(d), Math.min(X(d) - 10, w - 50), h - 4); }
  g.beginPath(); g.moveTo(X(0), Y(lo));
  c.forEach((p, i) => { if (p[2] != null) g.lineTo(X(st.cum[i]), Y(p[2])); });
  g.lineTo(X(st.dist), Y(lo)); g.closePath(); g.globalAlpha = .25; g.fillStyle = acc; g.fill(); g.globalAlpha = 1;
  g.beginPath(); let first = true; c.forEach((p, i) => { if (p[2] == null) return; first ? g.moveTo(X(st.cum[i]), Y(p[2])) : g.lineTo(X(st.cum[i]), Y(p[2])); first = false; }); g.strokeStyle = acc; g.lineWidth = 2; g.stroke();
  g.strokeStyle = '#7c3aed'; g.setLineDash([4, 3]); for (const s of stg.slice(1)) { g.beginPath(); g.moveTo(X(st.cum[s.a]), 8); g.lineTo(X(st.cum[s.a]), 8 + H); g.stroke(); } g.setLineDash([]);
  cv._d = { c, st, X, Y, L0, W };
}
function profHover(e) {
  const cv = $('#prof'), d = cv && cv._d; if (!d) return;
  const r = cv.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
  const dist = Math.max(0, Math.min(1, (x - d.L0) / d.W)) * d.st.dist;
  let i = 0; while (i < d.st.cum.length - 1 && d.st.cum[i] < dist) i++;
  const p = d.c[i]; drawProfile();
  const g = cv.getContext('2d'); g.save(); g.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
  g.strokeStyle = '#e11d48'; g.beginPath(); g.moveTo(d.X(d.st.cum[i]), 8); g.lineTo(d.X(d.st.cum[i]), 130); g.stroke();
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--fg'); g.font = 'bold 12px system-ui';
  g.fillText(`${fmtDist(d.st.cum[i])} · ${fmtEle(p[2])}`, Math.min(d.X(d.st.cum[i]) + 6, cv.clientWidth - 130), 20); g.restore();
  if (map) { if (!hoverMk) hoverMk = L.circleMarker([p[0], p[1]], { radius: 7, color: '#fff', weight: 2, fillColor: '#e11d48', fillOpacity: 1 }).addTo(map); else hoverMk.setLatLng([p[0], p[1]]); }
}

/* ---------- Weather ---------- */
const WMO = { 0: ['☀️', 'Clear'], 1: ['🌤️', 'Mostly clear'], 2: ['⛅', 'Partly cloudy'], 3: ['☁️', 'Overcast'], 45: ['🌫️', 'Fog'], 48: ['🌫️', 'Rime fog'], 51: ['🌦️', 'Light drizzle'], 53: ['🌦️', 'Drizzle'], 55: ['🌧️', 'Heavy drizzle'], 56: ['🌧️', 'Freezing drizzle'], 57: ['🌧️', 'Freezing drizzle'], 61: ['🌦️', 'Light rain'], 63: ['🌧️', 'Rain'], 65: ['🌧️', 'Heavy rain'], 66: ['🌧️', 'Freezing rain'], 67: ['🌧️', 'Freezing rain'], 71: ['🌨️', 'Light snow'], 73: ['🌨️', 'Snow'], 75: ['❄️', 'Heavy snow'], 77: ['🌨️', 'Snow grains'], 80: ['🌦️', 'Showers'], 81: ['🌧️', 'Heavy showers'], 82: ['⛈️', 'Violent showers'], 85: ['🌨️', 'Snow showers'], 86: ['❄️', 'Heavy snow showers'], 95: ['⛈️', 'Thunderstorm'], 96: ['⛈️', 'Thunderstorm, hail'], 99: ['⛈️', 'Thunderstorm, hail'] };
const wxCache = {}; let wxPoint = 0, wxDay = null;
function wxPoints() {
  const t = trip(), c = t.route && t.route.c, pts = [];
  const ctr = tripCenter(t); if (ctr) pts.push({ n: 'Start / trailhead', lat: ctr[0], lon: ctr[1] });
  if (c && c.length > 1) {
    let hi = null; for (const p of c) if (p[2] != null && (!hi || p[2] > hi[2])) hi = p;
    if (hi && ctr && hi[2] - (c[0][2] || 0) > 250) pts.push({ n: 'Highest point (' + fmtEle(hi[2]) + ')', lat: hi[0], lon: hi[1] });
    const e = c[c.length - 1]; if (hav(e, c[0]) > 3000) pts.push({ n: 'End point', lat: e[0], lon: e[1] });
  }
  for (const p of t.places) if (/camp|hut/.test(p.kind)) pts.push({ n: p.name, lat: p.lat, lon: p.lon });
  return pts.slice(0, 8);
}
R.weather = async (s) => {
  const pts = wxPoints(), t = trip();
  if (!pts.length) { s.innerHTML = `<div class="card"><h2>Weather</h2><div class="hint">Add a route or a place on the <a href="#map" data-go="map">map</a> first, then the forecast for it appears here.</div></div>${wxLinks()}`; return; }
  if (wxPoint >= pts.length) wxPoint = 0;
  const p = pts[wxPoint];
  s.innerHTML = `<div class="card"><div class="bar2"><h2>Weather forecast</h2><div class="row">${pts.map((q, i) => `<button class="btn sm ${i === wxPoint ? 'on' : ''}" data-wxp="${i}">${esc(q.n)}</button>`).join('')}</div></div><div id="wxBody" class="mut">Loading forecast…</div></div>${wxLinks()}`;
  if (!svc('weather')) { $('#wxBody', s).textContent = 'Weather is turned off in Settings. Use the links below.'; return; }
  const imp = imperial(), key = [p.lat.toFixed(3), p.lon.toFixed(3), imp].join();
  try {
    if (!wxCache[key] || Date.now() - wxCache[key].at > 30 * 6e4) {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(4)}&longitude=${p.lon.toFixed(4)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset,uv_index_max&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,freezing_level_height&timezone=auto&forecast_days=16` + (imp ? '&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch' : '');
      wxCache[key] = { at: Date.now(), j: await getJSON(u) };
    }
    if (trip() !== t || curTab !== 'weather') return;
    renderWx($('#wxBody', s), wxCache[key].j, t);
  } catch (e) { $('#wxBody', s).textContent = 'Could not load the forecast (' + e.message + ').'; }
};
function wxLinks() {
  const c = country(), ctx = linkCtx();
  const nat = (c.wx || []).map(w => `<a href="${esc(w.url)}" target="_blank" rel="noopener"><b>${esc(w.n)}</b><small>National weather service</small></a>`).join('');
  const av = c.aval ? `<a href="${esc(c.aval)}" target="_blank" rel="noopener"><b>Avalanche bulletin</b><small>${esc(c.n)}</small></a>` : '';
  const ls = S().links.filter(l => l.on && l.g === 'weather').map(l => `<a href="${esc(fill(l.url, ctx))}" target="_blank" rel="noopener"><b>${esc(l.n)}</b><small>opens at your route</small></a>`).join('');
  return `<div class="card"><h2>More weather</h2><div class="links">${nat}${av}${ls}</div><p class="small mut">Edit this list in Settings → Links.</p></div>`;
}
function renderWx(el, j, t) {
  const d = j.daily, u = j.daily_units || {}, days = tripDays(t), tu = u.temperature_2m_max || '°', pu = u.precipitation_sum || 'mm', wu = u.wind_speed_10m_max || 'km/h';
  if (!wxDay || !d.time.includes(wxDay)) wxDay = d.time.find(x => days.includes(x)) || d.time[0];
  const inRange = days.some(x => d.time.includes(x));
  const tips = [];
  const idx = d.time.map((x, i) => days.includes(x) ? i : -1).filter(i => i >= 0);
  if (idx.length) {
    const mx = k => Math.max(...idx.map(i => d[k][i] ?? -999)), mn = k => Math.min(...idx.map(i => d[k][i] ?? 999));
    if (mx('precipitation_probability_max') >= 50) tips.push(['w', '🌧 Rain likely on your trip – pack rain jacket & trousers, a pack cover and dry bags.']);
    if (idx.some(i => d.weather_code[i] >= 95)) tips.push(['w', '⛈ Thunderstorms forecast – start early, be off ridges and summits by early afternoon.']);
    if (mn('temperature_2m_min') <= (imperial() ? 36 : 2)) tips.push(['w', '❄ Near or below freezing – warm layers, gloves, hat; check your sleeping bag comfort rating.']);
    if (mx('temperature_2m_max') >= (imperial() ? 84 : 29)) tips.push(['w', '🔥 Hot – carry extra water (≈ 0.75 l per hour), sun hat, start at dawn.']);
    if (mx('wind_gusts_10m_max') >= (imperial() ? 37 : 60)) tips.push(['w', '💨 Strong gusts – exposed ridges can be dangerous; have a lower alternative.']);
    if (mx('uv_index_max') >= 7) tips.push(['', '🕶 High UV – sunscreen, sunglasses.']);
    const i0 = idx[0], st = routeStats(t.route && t.route.c);
    if (d.sunset[i0] && st.dist) {
      const hrs = hikeHours(stages(t)[0] ? stages(t)[0].dist : st.dist, stages(t)[0] ? stages(t)[0].up : st.up, stages(t)[0] ? stages(t)[0].down : st.down);
      const ss = new Date(d.sunset[i0]), latest = new Date(ss - hrs * 36e5);
      tips.push(['', `🌅 Sunset ${ss.toTimeString().slice(0, 5)} on day 1. With ~${fmtH(hrs)} walking, start before ${latest.toTimeString().slice(0, 5)}.`]);
    }
    if (!tips.length) tips.push(['', '👍 No weather warnings for your dates. Check again the day before.']);
  }
  el.className = '';
  el.innerHTML = `
    ${inRange ? '' : `<div class="hint">Your trip (${esc(t.start)}) is outside the 16-day forecast. Showing the next 16 days – check back closer to the date.</div>`}
    ${tips.map(x => `<div class="hint ${x[0]}">${esc(x[1])}</div>`).join('')}
    <p class="small mut">${esc(j.elevation != null ? 'Forecast for ' + fmtEle(j.elevation) + ' elevation. ' : '')}Data: Open-Meteo.com (CC-BY 4.0)</p>
    <div class="days">${d.time.map((x, i) => { const w = WMO[d.weather_code[i]] || ['❔', '']; return `<div class="day ${days.includes(x) ? 'trip' : ''} ${x === wxDay ? 'sel' : ''}" data-wxd="${esc(x)}"><div class="small">${esc(dayLabel(x))}</div><div class="em" title="${esc(w[1])}">${w[0]}</div><b>${Math.round(d.temperature_2m_max[i])}° / ${Math.round(d.temperature_2m_min[i])}°</b><div class="small mut">💧${d.precipitation_probability_max[i] ?? '–'}% · ${d.precipitation_sum[i] ?? 0} ${esc(pu)}</div><div class="small mut">💨 ${Math.round(d.wind_gusts_10m_max[i] ?? d.wind_speed_10m_max[i])} ${esc(wu)}</div></div>`; }).join('')}</div>
    <h3>${esc(dayLabel(wxDay))} hour by hour</h3>
    <div class="scroll"><table><tr><th>Time</th><th></th><th>Temp</th><th>Feels</th><th>Rain</th><th>Wind</th><th>0° line</th></tr>
    ${j.hourly.time.map((x, i) => x.startsWith(wxDay) && +x.slice(11, 13) >= 5 && +x.slice(11, 13) <= 22 ? `<tr><td>${esc(x.slice(11, 16))}</td><td>${(WMO[j.hourly.weather_code[i]] || ['❔'])[0]}</td><td>${Math.round(j.hourly.temperature_2m[i])}${esc(tu)}</td><td>${Math.round(j.hourly.apparent_temperature[i])}°</td><td>${j.hourly.precipitation_probability[i] ?? '–'}% ${j.hourly.precipitation[i] ? esc(j.hourly.precipitation[i] + ' ' + pu) : ''}</td><td>${Math.round(j.hourly.wind_speed_10m[i])} ${esc(wu)}</td><td>${j.hourly.freezing_level_height && j.hourly.freezing_level_height[i] != null ? fmtEle(imperial() ? j.hourly.freezing_level_height[i] / 3.28084 : j.hourly.freezing_level_height[i]) : '–'}</td></tr>` : '').join('')}
    </table></div>
    <p class="small mut">Sunrise ${esc((d.sunrise[d.time.indexOf(wxDay)] || '').slice(11))} · Sunset ${esc((d.sunset[d.time.indexOf(wxDay)] || '').slice(11))} · UV ${esc(d.uv_index_max[d.time.indexOf(wxDay)] ?? '–')}</p>`;
}

/* ---------- Getting there ---------- */
const transitRes = {};
R.travel = (s) => {
  const t = trip(), c = country(), tr = t.travel, st = t.route && t.route.c;
  const head = tripCenter(t), end = st && st.length > 1 ? st[st.length - 1] : head;
  const outCtx = linkCtx({ from: t.home ? t.home.name : '', to: tr.to ? tr.to.name : '', tlat: tr.to ? tr.to.lat : head && head[0], tlon: tr.to ? tr.to.lon : head && head[1], date: t.start, dmy: (t.start || '').split('-').reverse().join('.'), time: tr.outTime });
  const backFrom = tr.back || (end ? { name: tr.to ? tr.to.name : '', lat: end[0], lon: end[1] } : null);
  const backCtx = linkCtx({ from: backFrom ? backFrom.name : '', to: t.home ? t.home.name : '', flat: backFrom && backFrom.lat, flon: backFrom && backFrom.lon, tlat: t.home && t.home.lat, tlon: t.home && t.home.lon, date: t.end, dmy: (t.end || '').split('-').reverse().join('.'), time: tr.backTime });
  const rail = (ctx) => c.rail.map(r => `<a href="${esc(fill(r.url, ctx))}" target="_blank" rel="noopener"><b>🚆 ${esc(r.n)}</b><small>App: ${esc(r.app)} – opens the app on phones where it is installed</small></a>`).join('');
  const custom = (ctx) => S().links.filter(l => l.on && l.g === 'travel').map(l => `<a href="${esc(fill(l.url, ctx))}" target="_blank" rel="noopener"><b>${esc(l.n)}</b><small>${/\{(from|to|tlat|flat)\}/.test(l.url) ? 'prefilled with your trip' : 'website'}</small></a>`).join('');
  s.innerHTML = `
  <div class="card">
    <h2>Getting there – ${esc(c.n)}</h2>
    <p class="small mut" style="margin-top:-4px">Change the country in Overview. Rail links open ${c.rail.length ? esc(c.rail.map(r => r.n).join(', ')) : 'the general planners'} with your stations filled in where the site supports it.</p>
    <div class="grid">
      <div>
        ${placeField('home', t.home, 'From (home)')}
        ${placeField('to', tr.to, 'To (station / stop near the trailhead)', head ? 'Leave empty to use the trailhead' : '')}
        <div class="row"><label class="f grow">Date<input type="date" data-t="start" value="${esc(t.start)}"></label><label class="f grow">Depart after<input type="time" data-tr="outTime" value="${esc(tr.outTime)}"></label></div>
        <button class="btn sm" data-a="stations" ${head ? '' : 'disabled'}>🔎 Stops near the trailhead</button>
        <div id="stations" class="list" style="margin-top:8px"></div>
      </div>
      <div>
        <h3 style="margin-top:0">Outbound</h3>
        <div class="links">${rail(outCtx)}${custom(outCtx)}</div>
      </div>
    </div>
  </div>
  <div class="card">
    <div class="bar2"><h2>Connections (open data)</h2><button class="btn sm pri" data-a="transit" data-dir="out">Search outbound</button></div>
    <p class="small mut" style="margin-top:-4px">From Transitous, an open-source journey planner built on public timetables across Europe and beyond. Always double-check with the operator before you go.</p>
    <div id="tr-out">${transitRes.out || ''}</div>
  </div>
  <div class="card">
    <h2>Return</h2>
    ${placeField('back', tr.back, 'From (station / stop at the end)', 'Leave empty to use the end of the route')}
    <div class="row"><label class="f grow">Date<input type="date" data-t="end" value="${esc(t.end)}"></label><label class="f grow">Depart after<input type="time" data-tr="backTime" value="${esc(tr.backTime)}"></label></div>
    <div class="links">${rail(backCtx)}${custom(backCtx)}</div>
    <div class="row" style="margin-top:10px"><button class="btn sm pri" data-a="transit" data-dir="back">Search return connections</button></div>
    <div id="tr-back" style="margin-top:8px">${transitRes.back || ''}</div>
  </div>`;
  bindPlaces(s, (k, p) => { if (k === 'home') t.home = p; else tr[k] = p; save(); R.travel(s); });
};
async function findStations() {
  const t = trip(), h = tripCenter(t), box = $('#stations'); if (!h) return;
  box.innerHTML = '<p class="small mut">Searching OpenStreetMap…</p>';
  try {
    const j = await overpass(`[out:json][timeout:25];(nwr["railway"~"station|halt"](around:8000,${h[0]},${h[1]});node["highway"="bus_stop"](around:2500,${h[0]},${h[1]}););out center 120;`);
    const seen = new Set();
    const list = (j.elements || []).map(e => ({ name: (e.tags || {}).name, lat: e.lat != null ? e.lat : e.center && e.center.lat, lon: e.lon != null ? e.lon : e.center && e.center.lon, rail: !!(e.tags || {}).railway }))
      .filter(x => x.name && x.lat != null && !seen.has(x.name) && seen.add(x.name)).map(x => Object.assign(x, { d: hav([x.lat, x.lon], h) }))
      .sort((a, b) => (a.rail === b.rail ? 0 : a.rail ? -1 : 1) || a.d - b.d).slice(0, 12);
    box.innerHTML = list.map((x, i) => `<div class="item"><span>${x.rail ? '🚆' : '🚌'}</span><div class="grow"><b>${esc(x.name)}</b> <span class="small mut">${fmtDist(x.d)} from trailhead</span></div><button class="btn sm" data-st="${i}">Use</button></div>`).join('') || '<p class="small mut">No stops found within 8 km.</p>';
    box._list = list;
  } catch (e) { box.innerHTML = `<p class="small warn">${esc('Search failed: ' + e.message)}</p>`; }
}
async function transit(dir) {
  const t = trip(), tr = t.travel, out = dir === 'out', box = $('#tr-' + dir);
  if (!svc('transit')) { box.innerHTML = '<p class="small mut">Transitous is turned off in Settings.</p>'; return; }
  const h = tripCenter(t), c = t.route && t.route.c, end = c && c.length > 1 ? c[c.length - 1] : h;
  const A = out ? t.home : (tr.back || (end && { lat: end[0], lon: end[1] })), B = out ? (tr.to || (h && { lat: h[0], lon: h[1] })) : t.home;
  if (!A || !B) { box.innerHTML = '<p class="small warn">Set “From (home)” and a route or destination first.</p>'; return; }
  const day = out ? t.start : t.end, tm = out ? tr.outTime : tr.backTime;
  const when = new Date((day || isoDay(new Date())) + 'T' + (tm || '08:00') + ':00');
  box.innerHTML = '<p class="small mut">Searching connections…</p>';
  const q = `fromPlace=${A.lat},${A.lon}&toPlace=${B.lat},${B.lon}&time=${encodeURIComponent(when.toISOString())}&arriveBy=false`;
  let j = null, err = '';
  for (const v of ['v5', 'v4', 'v1']) { try { j = await getJSON(`https://api.transitous.org/api/${v}/plan?${q}`); if (j && j.itineraries) break; } catch (e) { err = e.message; } }
  if (!j || !j.itineraries) { box.innerHTML = `<p class="small warn">${esc('No answer from Transitous (' + (err || 'unknown') + '). Use the operator links above.')}</p>`; return; }
  const tf = x => x ? new Date(x).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '?';
  const df = x => x ? new Date(x).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  const icon = m => /RAIL|TRAIN|SUBURB|REGIONAL|HIGHSPEED|LONG_DISTANCE|NIGHT/.test(m) ? '🚆' : /BUS|COACH/.test(m) ? '🚌' : /TRAM/.test(m) ? '🚊' : /SUBWAY|METRO/.test(m) ? '🚇' : /FERRY/.test(m) ? '⛴' : /CABLE|GONDOLA|FUNICULAR|AERIAL/.test(m) ? '🚡' : /WALK/.test(m) ? '🚶' : '•';
  const html = j.itineraries.slice(0, 6).map(it => {
    const legs = (it.legs || []).filter(l => !(l.mode === 'WALK' && (l.duration || 0) < 240));
    return `<div class="item" style="align-items:flex-start"><div class="grow"><b>${tf(it.startTime)} → ${tf(it.endTime)}</b> <span class="small mut">${df(it.startTime)} · ${fmtH((it.duration || 0) / 3600)} · ${it.transfers ?? Math.max(0, legs.filter(l => l.mode !== 'WALK').length - 1)} changes</span>
      <div class="small">${legs.map(l => `${icon(l.mode || '')} ${esc(l.routeShortName || l.mode || '')} ${esc((l.from && l.from.name) || '')} ${tf(l.startTime || (l.from && l.from.departure))} → ${esc((l.to && l.to.name) || '')} ${tf(l.endTime || (l.to && l.to.arrival))}${l.headsign ? ' <span class="mut">(→ ' + esc(l.headsign) + ')</span>' : ''}`).join('<br>')}</div></div></div>`;
  }).join('') || '<p class="small mut">No connections found for that time.</p>';
  transitRes[dir] = `<div class="list">${html}</div><p class="small mut">Data: Transitous (transitous.org), open timetables.</p>`;
  box.innerHTML = transitRes[dir];
}

/* ---------- Trails & apps ---------- */
let relList = [];
R.trails = (s) => {
  const ctx = linkCtx(), groups = S().links.filter(l => l.on && l.g === 'trails');
  s.innerHTML = `
  <div class="card">
    <h2>Hiking routes nearby <span class="small mut">(OpenStreetMap, open data)</span></h2>
    <p class="small mut" style="margin-top:-4px">Waymarked hiking routes around ${esc(trip().route || trip().wps.length ? 'your route' : 'the map view')}. Show one on the map or use it as your route.</p>
    <button class="btn sm pri" data-a="rels">Find hiking routes</button>
    <div id="rels" class="list" style="margin-top:8px">${relHTML()}</div>
  </div>
  <div class="card">
    <h2>Open in other apps</h2>
    <p class="small mut" style="margin-top:-4px">Each link opens at your route (${esc(ctx.lat)}, ${esc(ctx.lon)}). On phones they open the app if you have it. Add your own apps in Settings → Links.</p>
    <div class="links">${groups.map(l => `<a href="${esc(fill(l.url, ctx))}" target="_blank" rel="noopener"><b>${esc(l.n)}</b><small>${esc(host(fill(l.url, ctx)))}</small></a>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="btn sm" data-a="gpxout">⬇ GPX for Komoot, AllTrails, Garmin…</button><button class="btn sm" data-a="gpxin">⬆ Import GPX from an app</button></div>
  </div>`;
};
function relHTML() {
  return relList.map((r, i) => `<div class="item"><div class="grow"><b>${esc(r.name)}</b> <span class="small mut">${esc([r.ref, r.network, r.distance ? r.distance + ' km' : '', r.from && r.to ? r.from + ' → ' + r.to : ''].filter(Boolean).join(' · '))}</span></div>
    <button class="btn sm" data-rel="show" data-i="${i}">Show</button><button class="btn sm" data-rel="use" data-i="${i}">Use</button>
    <a class="btn sm ic" href="https://hiking.waymarkedtrails.org/#route?id=${encodeURIComponent(r.id)}" target="_blank" rel="noopener" title="Waymarked Trails">↗</a></div>`).join('');
}
async function findRels() {
  const box = $('#rels'), t = trip();
  let b = tripBounds(t);
  if (!b && map) { const mb = map.getBounds(); b = { s: mb.getSouth(), w: mb.getWest(), n: mb.getNorth(), e: mb.getEast() }; }
  if (!b) { const c = tripCenter(t) || (t.home && [t.home.lat, t.home.lon]); if (!c) { box.innerHTML = '<p class="small warn">Open the map and move to your area first.</p>'; return; } b = { s: c[0] - .1, n: c[0] + .1, w: c[1] - .15, e: c[1] + .15 }; }
  const padY = Math.max(.03, (b.n - b.s) * .2), padX = Math.max(.04, (b.e - b.w) * .2);
  if (b.n - b.s > .6 || b.e - b.w > .8) { const c = tripCenter(t); b = { s: c[0] - .1, n: c[0] + .1, w: c[1] - .15, e: c[1] + .15 }; } // long route: look around the start
  box.innerHTML = '<p class="small mut">Searching OpenStreetMap…</p>';
  try {
    const j = await overpass(`[out:json][timeout:30];relation["route"~"^(hiking|foot)$"](${(b.s - padY).toFixed(4)},${(b.w - padX).toFixed(4)},${(b.n + padY).toFixed(4)},${(b.e + padX).toFixed(4)});out tags 80;`);
    relList = (j.elements || []).map(e => { const g = e.tags || {}; return { id: e.id, name: g.name || g.ref || 'Route ' + e.id, ref: g.ref || '', network: g.network || '', distance: g.distance || '', from: g.from || '', to: g.to || '' }; })
      .sort((a, b2) => (b2.network === 'iwn') - (a.network === 'iwn') || a.name.localeCompare(b2.name));
    box.innerHTML = relHTML() || '<p class="small mut">No waymarked routes found here.</p>';
  } catch (e) { box.innerHTML = `<p class="small warn">${esc('Search failed: ' + e.message)}</p>`; }
}
async function relGeom(r) {
  const j = await overpass(`[out:json][timeout:40];relation(${+r.id});way(r);out geom;`);
  return (j.elements || []).filter(e => e.geometry).map(e => e.geometry.map(p => [p.lat, p.lon]));
}
function chain(ways) {
  ways = ways.filter(w => w.length > 1).map(w => w.slice()); if (!ways.length) return [];
  let line = ways.shift();
  while (ways.length) {
    let best = -1, bd = Infinity, how = 0; const s = line[0], e = line[line.length - 1];
    ways.forEach((w, i) => { const a = w[0], z = w[w.length - 1]; [[hav(e, a), 0], [hav(e, z), 1], [hav(s, z), 2], [hav(s, a), 3]].forEach(([d, h]) => { if (d < bd) { bd = d; best = i; how = h; } }); });
    if (bd > 3000) break; // stop at big gaps (alternatives / variants)
    const w = ways.splice(best, 1)[0];
    if (how === 0) line = line.concat(w.slice(1)); else if (how === 1) line = line.concat(w.reverse().slice(1));
    else if (how === 2) line = w.concat(line.slice(1)); else line = w.reverse().concat(line.slice(1));
  }
  return line;
}
async function relAction(kind, r) {
  toast('Loading route from OpenStreetMap…');
  try {
    const ways = await relGeom(r);
    if (kind === 'show') {
      show('map'); trailLayer.clearLayers();
      const pl = L.polyline(ways, { color: '#2563eb', weight: 5, opacity: .8 }).addTo(trailLayer).bindPopup(() => popupEl(`<b>${esc(r.name)}</b>`, [['Use as my route', () => relAction('use', r)]]));
      map.fitBounds(pl.getBounds(), { padding: [30, 30] });
    } else {
      const line = chain(ways); if (line.length < 2) return toast('This route has no usable geometry.');
      const c = line.map(p => [+p[0].toFixed(6), +p[1].toFixed(6), null]);
      const t = trip(); if (t.route && !confirm('Replace your current route with “' + r.name + '”?')) return;
      toast('Loading elevation…'); await addElevation(c);
      t.route = { c, src: 'osm', label: r.name }; t.wps = []; save();
      show('map'); trailLayer.clearLayers(); drawTrip(); drawProfile(); mapAction('fit');
      toast('Route set. Long routes with variants may need a tidy-up – export as GPX to check.');
    }
  } catch (e) { toast('Could not load the route: ' + e.message); }
}

/* ---------- Packing ---------- */
R.pack = (s) => {
  const t = trip(), cats = [...new Set(t.pack.map(p => p.cat || 'Other'))], tpl = Object.keys(S().packTemplates);
  const people = t.people.map(p => ({ v: p.id, n: p.name || '?' }));
  s.innerHTML = `
  <div class="card">
    <div class="bar2"><h2>Packing list</h2><div class="row"><select id="tplSel">${tpl.map(k => `<option>${esc(k)}</option>`).join('')}</select><button class="btn sm" data-a="tpladd">Add template</button><button class="btn sm" data-a="tplsave">Save list as template</button></div></div>
    <div data-totals></div>
    <div class="row" style="margin:10px 0">
      <input type="text" id="pkCat" list="pkCats" placeholder="Category" style="max-width:160px"><datalist id="pkCats">${[...new Set(cats.concat(['Clothing', 'Gear', 'Sleep', 'Shelter', 'Kitchen', 'Safety', 'Hygiene', 'Food & water', 'Admin']))].map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <input type="text" id="pkName" class="grow" placeholder="Item"><input type="number" id="pkW" placeholder="${imperial() ? 'oz' : 'g'}" style="width:90px"><button class="btn sm pri" data-a="pkadd">Add</button>
    </div>
    ${cats.map(c => `<h3>${esc(c)}</h3><div class="list">${t.pack.filter(p => (p.cat || 'Other') === c).map(p => `
      <div class="item ${p.done ? 'done' : ''}">
        <input type="checkbox" class="chk" data-col="pack" data-id="${esc(p.id)}" data-f="done" data-rr="1" ${p.done ? 'checked' : ''}>
        <input type="text" class="grow nm" data-col="pack" data-id="${esc(p.id)}" data-f="name" value="${esc(p.name)}">
        <input type="number" min="1" style="width:56px" title="Quantity" data-col="pack" data-id="${esc(p.id)}" data-f="qty" value="${esc(p.qty || 1)}">
        <input type="number" min="0" style="width:78px" title="Weight each (${imperial() ? 'oz' : 'g'})" data-col="pack" data-id="${esc(p.id)}" data-f="${imperial() ? 'oz' : 'g'}" value="${esc(imperial() ? Math.round((p.g || 0) / 28.35 * 10) / 10 : p.g || 0)}">
        ${people.length > 1 ? `<select style="width:90px" title="Who carries it" data-col="pack" data-id="${esc(p.id)}" data-f="who"><option value="">shared</option>${opts(people, p.who)}</select>` : ''}
        <label class="small" title="Consumable (food, water, fuel)"><input type="checkbox" data-col="pack" data-id="${esc(p.id)}" data-f="cons" ${p.cons ? 'checked' : ''}>🍎</label>
        <button class="btn sm ic" data-del="pack:${esc(p.id)}">✕</button>
      </div>`).join('')}</div>`).join('') || '<p class="mut">Empty. Add a template above or your own items.</p>'}
    <div class="row" style="margin-top:12px"><button class="btn sm" data-a="pkreset">Untick all</button><button class="btn sm danger" data-a="pkclear">Clear list</button></div>
  </div>`;
  s._totals = () => {
    for (const p of t.pack) if (p.oz != null) { p.g = Math.round(p.oz * 28.35); delete p.oz; }
    const w = p => (p.g || 0) * (p.qty || 1), tot = t.pack.reduce((a, p) => a + w(p), 0), cons = t.pack.filter(p => p.cons).reduce((a, p) => a + w(p), 0);
    const per = t.people.length > 1 ? t.people.map(pp => `${esc(pp.name)}: ${fmtW(t.pack.filter(p => p.who === pp.id).reduce((a, p) => a + w(p), 0) + t.pack.filter(p => !p.who).reduce((a, p) => a + w(p), 0) / t.people.length)}`).join(' · ') : '';
    $('[data-totals]', s).innerHTML = `<div class="stats"><div class="stat"><b>${fmtW(tot)}</b><span>total</span></div><div class="stat"><b>${fmtW(tot - cons)}</b><span>base weight</span></div><div class="stat"><b>${fmtW(cons)}</b><span>food, water, fuel</span></div><div class="stat"><b>${t.pack.filter(p => p.done).length}/${t.pack.length}</b><span>packed</span></div></div>${per ? `<p class="small mut">Per person (shared items split evenly): ${per}</p>` : ''}`;
  };
  s._totals();
};
function packAdd(items) {
  const t = trip(); let n = 0;
  for (const [cat, name, g, cons] of items) if (!t.pack.some(p => p.name.toLowerCase() === String(name).toLowerCase())) { t.pack.push({ id: uid(), cat, name, g: g || 0, qty: 1, cons: !!cons, done: false, who: '' }); n++; }
  save(); return n;
}

/* ---------- Itinerary ---------- */
const KINDS = [{ v: 'travel', n: '🚆 Travel' }, { v: 'hike', n: '🥾 Hike' }, { v: 'camp', n: '⛺ Camp / sleep' }, { v: 'meal', n: '🍽 Meal' }, { v: 'sight', n: '👀 Sight' }, { v: 'other', n: '• Other' }];
R.itin = (s) => {
  const t = trip(), days = tripDays(t), stg = stages(t);
  s.innerHTML = `
  <div class="card"><div class="bar2"><h2>Itinerary</h2><div class="row"><button class="btn sm" data-a="itgen">✨ Fill from route & travel</button></div></div>
  <p class="small mut" style="margin-top:-4px">${days.length} day${days.length > 1 ? 's' : ''} from ${esc(t.start)} to ${esc(t.end)} (change dates in Overview). Mark overnight stops on the map to split the route into days.</p></div>
  ${days.map((d, i) => {
    const items = t.itin.filter(x => x.day === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    const sx = stg.length > 1 ? stg[i] : i === 0 ? stg[0] : null;
    return `<div class="card"><div class="bar2"><h2>Day ${i + 1} · ${esc(dayLabel(d))}</h2>${sx ? `<span class="pill">🥾 ${fmtDist(sx.dist)} · ↑${fmtEle(sx.up)} · ${fmtH(sx.hours)}</span>` : ''}</div>
      <div class="list">${items.map(x => `<div class="item">
        <input type="time" style="width:104px" data-col="itin" data-id="${esc(x.id)}" data-f="time" data-rr="1" value="${esc(x.time)}">
        <select style="width:120px" data-col="itin" data-id="${esc(x.id)}" data-f="kind">${opts(KINDS, x.kind)}</select>
        <input type="text" class="grow" data-col="itin" data-id="${esc(x.id)}" data-f="title" value="${esc(x.title)}" placeholder="What">
        <button class="btn sm ic" data-del="itin:${esc(x.id)}">✕</button></div>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-itadd="${esc(d)}">＋ Add</button></div></div>`;
  }).join('')}`;
};
function itinGenerate() {
  const t = trip(), days = tripDays(t), stg = stages(t), tr = t.travel;
  const add = (day, time, kind, title) => { if (!t.itin.some(x => x.day === day && x.title === title)) t.itin.push({ id: uid(), day, time, kind, title }); };
  if (t.home) add(days[0], tr.outTime, 'travel', `Travel from ${t.home.name} to ${tr.to ? tr.to.name : 'trailhead'}`);
  const list = stg.length ? stg : [];
  list.forEach((x, i) => { const d = days[Math.min(i, days.length - 1)]; add(d, i === 0 ? t.startTime : '08:00', 'hike', `Hike stage ${i + 1}: ${fmtDist(x.dist)}, ↑${fmtEle(x.up)} ↓${fmtEle(x.down)}, about ${fmtH(x.hours)}`); if (i < list.length - 1) add(d, '', 'camp', 'Overnight: ' + ((t.wps.filter(w => w.stop)[i] || {}).name || 'camp / hut')); });
  if (t.home) add(days[days.length - 1], tr.backTime, 'travel', `Travel home to ${t.home.name}`);
  save(); toast('Itinerary filled.');
}

/* ---------- Food & water ---------- */
const MEALS = [{ v: 'breakfast', n: 'Breakfast' }, { v: 'lunch', n: 'Lunch' }, { v: 'dinner', n: 'Dinner' }, { v: 'snack', n: 'Snacks' }, { v: 'drink', n: 'Drinks' }];
R.food = (s) => {
  const t = trip(), days = tripDays(t), stg = stages(t), st = routeStats(t.route && t.route.c);
  const hrsDay = stg.length ? stg.map(x => x.hours) : [st.dist ? hikeHours(st.dist, st.up, st.down) : 4];
  const n = Math.max(1, t.people.length);
  s.innerHTML = `
  <div class="card"><h2>Food & water</h2>
    <p class="small mut" style="margin-top:-4px">Rough guide per person: about 2,200 kcal + 350 kcal for every hour of hiking, and 0.5 l water per hour (more when hot). ${n} ${n > 1 ? 'people' : 'person'} – add people in Group & safety.</p>
    <div data-totals></div>
  </div>
  ${days.map((d, i) => {
    const h = hrsDay[i] != null ? hrsDay[i] : (i < hrsDay.length ? hrsDay[i] : 0);
    const items = t.food.filter(f => f.day === d);
    return `<div class="card"><div class="bar2"><h2>${esc(dayLabel(d))}</h2><span class="pill">need ≈ ${Math.round((2200 + 350 * h) * n).toLocaleString()} kcal · ${(0.5 * h * n + 0.5 * n).toFixed(1)} l water</span></div>
    <div class="list">${items.map(f => `<div class="item ${f.done ? 'done' : ''}">
      <input type="checkbox" class="chk" title="Bought / packed" data-col="food" data-id="${esc(f.id)}" data-f="done" data-rr="1" ${f.done ? 'checked' : ''}>
      <select style="width:110px" data-col="food" data-id="${esc(f.id)}" data-f="meal">${opts(MEALS, f.meal)}</select>
      <input type="text" class="grow nm" data-col="food" data-id="${esc(f.id)}" data-f="item" value="${esc(f.item)}" placeholder="Food">
      <input type="number" min="0" style="width:84px" title="kcal" placeholder="kcal" data-col="food" data-id="${esc(f.id)}" data-f="kcal" value="${esc(f.kcal || '')}">
      <input type="number" min="0" style="width:74px" title="grams" placeholder="g" data-col="food" data-id="${esc(f.id)}" data-f="g" value="${esc(f.g || '')}">
      <button class="btn sm ic" data-del="food:${esc(f.id)}">✕</button></div>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button class="btn sm" data-foodadd="${esc(d)}">＋ Add food</button>${i > 0 ? `<button class="btn sm" data-foodcopy="${esc(d)}">Copy previous day</button>` : ''}</div></div>`;
  }).join('')}`;
  s._totals = () => {
    const kc = t.food.reduce((a, f) => a + (f.kcal || 0), 0), g = t.food.reduce((a, f) => a + (f.g || 0), 0);
    $('[data-totals]', s).innerHTML = `<div class="stats"><div class="stat"><b>${kc.toLocaleString()}</b><span>kcal planned</span></div><div class="stat"><b>${fmtW(g)}</b><span>food weight</span></div><div class="stat"><b>${t.food.filter(f => f.done).length}/${t.food.length}</b><span>bought</span></div></div>`;
  };
  s._totals();
};

/* ---------- Budget ---------- */
R.budget = (s) => {
  const t = trip(), people = t.people.map(p => ({ v: p.id, n: p.name || '?' }));
  s.innerHTML = `<div class="card"><div class="bar2"><h2>Budget</h2><button class="btn sm pri" data-a="budadd">＋ Add cost</button></div>
    <div data-totals></div>
    <div class="list" style="margin-top:10px">${t.budget.map(b => `<div class="item">
      <select style="width:120px" data-col="budget" data-id="${esc(b.id)}" data-f="cat">${opts(['Transport', 'Accommodation', 'Food', 'Gear', 'Fees & permits', 'Other'].map(v => ({ v, n: v })), b.cat)}</select>
      <input type="text" class="grow" data-col="budget" data-id="${esc(b.id)}" data-f="item" value="${esc(b.item)}" placeholder="What">
      <input type="number" step="0.01" style="width:100px" data-col="budget" data-id="${esc(b.id)}" data-f="cost" value="${esc(b.cost || '')}" placeholder="0.00">
      ${people.length > 1 ? `<select style="width:100px" title="Paid by" data-col="budget" data-id="${esc(b.id)}" data-f="paid">${opts(people, b.paid)}</select>` : ''}
      <label class="small" title="Already paid"><input type="checkbox" data-col="budget" data-id="${esc(b.id)}" data-f="done" ${b.done ? 'checked' : ''}>✓</label>
      <button class="btn sm ic" data-del="budget:${esc(b.id)}">✕</button></div>`).join('') || '<p class="mut small">No costs yet. Trains, huts, campsite fees, food, permits…</p>'}</div></div>`;
  s._totals = () => {
    const tot = t.budget.reduce((a, b) => a + (b.cost || 0), 0), n = Math.max(1, t.people.length), share = tot / n;
    const cats = {}; for (const b of t.budget) cats[b.cat || 'Other'] = (cats[b.cat || 'Other'] || 0) + (b.cost || 0);
    const bal = t.people.length > 1 ? t.people.map(p => { const paid = t.budget.filter(b => (b.paid || t.people[0].id) === p.id).reduce((a, b) => a + (b.cost || 0), 0); const d = paid - share; return `${esc(p.name)}: ${d >= 0 ? 'gets back ' : 'owes '}${money(Math.abs(d))}`; }).join(' · ') : '';
    $('[data-totals]', s).innerHTML = `<div class="stats"><div class="stat"><b>${money(tot)}</b><span>total</span></div><div class="stat"><b>${money(share)}</b><span>per person (${n})</span></div><div class="stat"><b>${money(t.budget.filter(b => !b.done).reduce((a, b) => a + (b.cost || 0), 0))}</b><span>still to pay</span></div></div>
      <p class="small mut">${Object.entries(cats).map(([k, v]) => esc(k) + ' ' + money(v)).join(' · ')}</p>${bal ? `<p class="small"><b>Settle up:</b> ${bal}</p>` : ''}`;
  };
  s._totals();
};

/* ---------- Group & safety ---------- */
R.group = (s) => {
  const t = trip(), c = country();
  s.innerHTML = `
  <div class="grid">
    <div class="card"><div class="bar2"><h2>Group</h2><button class="btn sm pri" data-a="peradd">＋ Person</button></div>
      <div class="list">${t.people.map(p => `<div class="item" style="flex-wrap:wrap">
        <input type="text" class="grow" data-col="people" data-id="${esc(p.id)}" data-f="name" value="${esc(p.name)}" placeholder="Name">
        <input type="tel" style="width:140px" data-col="people" data-id="${esc(p.id)}" data-f="phone" value="${esc(p.phone)}" placeholder="Phone">
        <input type="text" style="flex-basis:100%" data-col="people" data-id="${esc(p.id)}" data-f="ice" value="${esc(p.ice)}" placeholder="Emergency contact (name & number), allergies, medication">
        ${t.people.length > 1 ? `<button class="btn sm ic" data-del="people:${esc(p.id)}">✕</button>` : ''}</div>`).join('')}</div>
    </div>
    <div class="card"><h2>🆘 Emergency – ${esc(c.n)}</h2>
      <div class="stats"><div class="stat"><b>${esc(c.sos)}</b><span>emergency</span></div><div class="stat"><b style="font-size:15px">${esc(c.rescue)}</b><span>mountain rescue</span></div></div>
      <p class="small">${esc(D.emergencyGeneral)}</p>
      <p class="small mut">Save offline maps on your phone, carry a charged power bank, and tell someone your plan below.</p>
    </div>
  </div>
  <div class="card"><h2>Leave your plan with someone</h2>
    <div class="row"><label class="f grow">Back home / check in by<input type="datetime-local" data-t="returnBy" value="${esc(t.returnBy)}"></label></div>
    <textarea id="planText" readonly style="min-height:200px">${esc(planText())}</textarea>
    <div class="row" style="margin-top:8px"><button class="btn sm pri" data-a="plancopy">Copy</button>${navigator.share ? '<button class="btn sm" data-a="planshare">Share…</button>' : ''}<button class="btn sm" data-a="planmail">E-mail</button></div>
  </div>`;
};
function planText() {
  const t = trip(), st = routeStats(t.route && t.route.c), c = t.route && t.route.c;
  const pt = p => p ? `${(+p[0]).toFixed(5)}, ${(+p[1]).toFixed(5)} (https://www.openstreetmap.org/?mlat=${(+p[0]).toFixed(5)}&mlon=${(+p[1]).toFixed(5)}#map=14/${(+p[0]).toFixed(5)}/${(+p[1]).toFixed(5)})` : '–';
  const lines = [
    `TRIP PLAN: ${t.name}`, `${(D.tripTypes.find(x => x.k === t.type) || {}).n || ''}, ${country().n}`, `Dates: ${t.start} – ${t.end}, start walking ${t.startTime}`,
    st.dist ? `Route: ${fmtDist(st.dist)}, ↑${fmtEle(st.up)} ↓${fmtEle(st.down)}, about ${fmtH(hikeHours(st.dist, st.up, st.down))} walking` : '',
    `Start: ${pt(c ? c[0] : tripCenter(t))}`, c ? `End: ${pt(c[c.length - 1])}` : '',
    ...t.wps.filter(w => w.stop).map((w, i) => `Night ${i + 1}: ${w.name || 'camp'} – ${pt([w.lat, w.lon])}`),
    ...t.places.filter(p => /camp|hut/.test(p.kind)).map(p => `${p.name}: ${pt([p.lat, p.lon])}`),
    '', 'People:', ...t.people.map(p => `- ${p.name}${p.phone ? ', ' + p.phone : ''}${p.ice ? ' (ICE: ' + p.ice + ')' : ''}`),
    '', t.returnBy ? `Expected back by: ${t.returnBy.replace('T', ' ')}. If you have not heard from us 2 hours after that, call ${country().sos} (${country().rescue}).` : '',
    t.desc ? '\nNotes: ' + t.desc : ''
  ];
  return lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim();
}

/* ---------- Notes ---------- */
R.notes = (s) => {
  const t = trip();
  s.innerHTML = `<div class="grid">
    <div class="card"><div class="bar2"><h2>To-dos before the trip</h2><button class="btn sm pri" data-a="todoadd">＋ Add</button></div>
      <div class="list">${t.todos.map(x => `<div class="item ${x.done ? 'done' : ''}"><input type="checkbox" class="chk" data-col="todos" data-id="${esc(x.id)}" data-f="done" data-rr="1" ${x.done ? 'checked' : ''}><input type="text" class="grow nm" data-col="todos" data-id="${esc(x.id)}" data-f="text" value="${esc(x.text)}" placeholder="Book hut, buy gas, download offline map…"><input type="date" style="width:150px" data-col="todos" data-id="${esc(x.id)}" data-f="due" value="${esc(x.due || '')}"><button class="btn sm ic" data-del="todos:${esc(x.id)}">✕</button></div>`).join('') || '<p class="small mut">Nothing yet.</p>'}</div>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-a="todosugg">Add suggested to-dos</button></div>
    </div>
    <div class="card"><h2>Notes</h2><textarea data-t="notes" style="min-height:320px" placeholder="Bookings, permits, trail conditions, ideas…">${esc(t.notes)}</textarea></div>
  </div>`;
};

/* ---------- Settings ---------- */
R.settings = (s) => {
  const st = S(), L2 = st.links;
  s.innerHTML = `
  <div class="grid">
    <div class="card"><h2>Units & pace</h2>
      <label class="f">Units<select data-s="units">${opts([{ v: 'metric', n: 'Metric (km, m, kg, °C)' }, { v: 'imperial', n: 'Imperial (mi, ft, lb, °F)' }], st.units)}</select></label>
      <div class="row"><label class="f grow">Flat speed (km/h)<input type="number" step="0.1" data-s="flat" value="${esc(st.flat)}"></label><label class="f grow">Climbing (m/h up)<input type="number" step="10" data-s="up" value="${esc(st.up)}"></label><label class="f grow">Descending (m/h)<input type="number" step="10" data-s="down" value="${esc(st.down)}"></label></div>
      <div class="row"><label class="f grow">Pace factor (1 = normal, 0.8 = fast, 1.3 = relaxed)<input type="number" step="0.05" data-s="pace" value="${esc(st.pace)}"></label><label class="f grow">Breaks (% extra)<input type="number" step="5" data-s="brk" value="${esc(st.brk)}"></label></div>
      <p class="small mut">Walking time uses the DIN 33466 hiking formula with these values (km/h and m/h even in imperial mode).</p>
    </div>
    <div class="card"><h2>Defaults & map</h2>
      <label class="f">Default country for new trips<select data-s="country">${opts(D.countries.map(x => ({ v: x.c, n: x.n })), st.country)}</select></label>
      ${placeField('defhome', st.home, 'Default home / travel from')}
      <label class="f">Custom map layer (optional, https tile URL with {z}/{x}/{y})<input type="url" data-s="customTiles" value="${esc(st.customTiles)}" placeholder="https://example.org/{z}/{x}/{y}.png"></label>
      <p class="small mut">Changing the map layer needs a page reload.</p>
    </div>
    <div class="card"><h2>Tabs</h2><p class="small mut" style="margin-top:-4px">Hide what you don't need and put the rest in your order.</p>
      <div class="list">${st.tabs.map((x, i) => `<div class="item"><input type="checkbox" class="chk" data-tabon="${i}" ${x.on ? 'checked' : ''}><span class="grow">${esc(TABS.find(y => y.id === x.id).n)}</span><button class="btn sm ic" data-tabmv="${i}" title="Move up">↑</button></div>`).join('')}</div>
    </div>
    <div class="card"><h2>Outside services</h2><p class="small mut" style="margin-top:-4px">Trailplan has no account, no cookies and no tracking. Your trips stay in this browser. These open services are asked only when you use the feature – turn off any you don't want.</p>
      <div class="list">${SERVICES.map(x => `<label class="item"><input type="checkbox" class="chk" data-svc="${x.k}" ${svc(x.k) ? 'checked' : ''}><span class="grow small">${esc(x.n)}</span></label>`).join('')}</div>
    </div>
  </div>
  <div class="card"><div class="bar2"><h2>Links to apps & websites</h2><div class="row"><button class="btn sm pri" data-a="linkadd">＋ Add link</button><button class="btn sm" data-a="linkreset">Restore defaults</button></div></div>
    <p class="small mut" style="margin-top:-4px">Placeholders: <code>{lat} {lon} {zoom}</code> route position, <code>{n} {s} {e} {w}</code> route bounds, <code>{from} {to}</code> station names, <code>{flat} {flon} {tlat} {tlon}</code> coordinates, <code>{date}</code> YYYY-MM-DD, <code>{dmy}</code> DD.MM.YYYY, <code>{time}</code>, <code>{name}</code>, <code>{country}</code>.</p>
    <div class="list">${L2.map((l, i) => `<div class="item" style="flex-wrap:wrap">
      <input type="checkbox" class="chk" data-lk="on" data-i="${i}" ${l.on ? 'checked' : ''}>
      <select style="width:110px" data-lk="g" data-i="${i}">${opts([{ v: 'trails', n: 'Trails & apps' }, { v: 'travel', n: 'Getting there' }, { v: 'weather', n: 'Weather' }], l.g)}</select>
      <input type="text" style="width:200px" data-lk="n" data-i="${i}" value="${esc(l.n)}" placeholder="Name">
      <input type="url" class="grow" data-lk="url" data-i="${i}" value="${esc(l.url)}" placeholder="https://…">
      <button class="btn sm ic" data-lkmv="${i}" title="Move up">↑</button><button class="btn sm ic" data-lkdel="${i}">✕</button></div>`).join('')}</div>
  </div>
  <div class="card"><h2>Packing templates</h2><div class="list">${Object.keys(st.packTemplates).map(k => `<div class="item"><span class="grow">${esc(k)} <span class="small mut">(${st.packTemplates[k].length} items)</span></span><button class="btn sm ic" data-tpldel="${esc(k)}">✕</button></div>`).join('')}</div>
    <p class="small mut">Save your own from the Packing tab.</p></div>
  <div class="card"><h2>Your data</h2>
    <div class="row"><button class="btn sm" data-a="allexp">⬇ Back up everything (.json)</button><button class="btn sm" data-a="allimp">⬆ Restore backup</button><button class="btn sm danger" data-a="allreset">Delete everything</button></div>
    <p class="small mut">Data is stored only in this browser (localStorage). Back it up to move to another device.</p>
  </div>`;
  bindPlaces(s, (k, p) => { st.home = p; save(); });
};

/* ======================= EVENTS ======================= */
function onClick(e) {
  const b = e.target.closest('button, a[data-go], [data-wxd], label[data-x]'); if (!b) return;
  const d = b.dataset, t = trip();
  if (d.tab) { show(d.tab); return; }
  if (d.go) { e.preventDefault(); show(d.go); return; }
  if (d.mode) { setMode(d.mode); return; }
  if (d.m) { mapAction(d.m); return; }
  if (d.wp) { const i = +d.i; if (d.wp === 'del') t.wps.splice(i, 1); else if (i > 0) t.wps.splice(i - 1, 0, t.wps.splice(i, 1)[0]); save(); recompute(); return; }
  if (d.pl) { const p = t.places.find(x => x.id === d.id); if (d.pl === 'del') { delItem('places', d.id); drawTrip(); renderMapSide(); } else if (p) map.setView([p.lat, p.lon], 15); return; }
  if (d.del) { const [col, id] = d.del.split(':'); delItem(col, id); R[curTab](sections[curTab]); return; }
  if (d.wxp) { wxPoint = +d.wxp; R.weather(sections.weather); return; }
  if (d.wxd) { wxDay = d.wxd; R.weather(sections.weather); return; }
  if (d.st) { const x = $('#stations')._list[+d.st]; t.travel.to = { name: x.name, lat: x.lat, lon: x.lon }; save(); R.travel(sections.travel); return; }
  if (d.rel) { relAction(d.rel, relList[+d.i]); return; }
  if (d.itadd) { t.itin.push({ id: uid(), day: d.itadd, time: '', kind: 'hike', title: '' }); save(); R.itin(sections.itin); return; }
  if (d.foodadd) { t.food.push({ id: uid(), day: d.foodadd, meal: 'lunch', item: '', kcal: 0, g: 0, done: false }); save(); R.food(sections.food); return; }
  if (d.foodcopy) { const days = tripDays(t), prev = days[days.indexOf(d.foodcopy) - 1]; t.food.push(...t.food.filter(f => f.day === prev).map(f => Object.assign({}, f, { id: uid(), day: d.foodcopy, done: false }))); save(); R.food(sections.food); return; }
  if (d.tabmv) { const i = +d.tabmv, a = S().tabs; if (i > 0) a.splice(i - 1, 0, a.splice(i, 1)[0]); save(); renderTabs(); R.settings(sections.settings); return; }
  if (d.lkmv) { const i = +d.lkmv, a = S().links; if (i > 0) a.splice(i - 1, 0, a.splice(i, 1)[0]); save(); R.settings(sections.settings); return; }
  if (d.lkdel) { S().links.splice(+d.lkdel, 1); save(); R.settings(sections.settings); return; }
  if (d.tpldel) { if (confirm('Delete template “' + d.tpldel + '”?')) { delete S().packTemplates[d.tpldel]; save(); R.settings(sections.settings); } return; }
  if (d.a) action(d.a, b);
}
async function action(a, b) {
  const t = trip(), s = sections[curTab];
  switch (a) {
    case 'print': printSheet(); break;
    case 'dup': { const c = clone(t); c.id = uid(); c.name = t.name + ' (copy)'; state.trips.unshift(c); state.current = c.id; save(); redrawAll(); toast('Duplicated'); break; }
    case 'exp': download(safeName(t.name) + '.trailplan.json', JSON.stringify({ trailplan: 1, trip: t }, null, 1), 'application/json'); break;
    case 'imp': { const f = await pickFile('.json,application/json'); if (!f) break; try { const j = JSON.parse(await f.text()); const list = j.trip ? [j.trip] : j.trips || []; if (!list.length) throw 0; for (const x of list) { const b2 = newTrip(); const n = Object.assign(b2, x, { id: uid() }); state.trips.unshift(n); state.current = n.id; } save(); redrawAll(); toast('Imported'); } catch (e) { toast('That file is not a Trailplan trip.'); } break; }
    case 'del': if (confirm('Delete “' + t.name + '”? This cannot be undone.')) { state.trips = state.trips.filter(x => x !== t); if (!state.trips.length) state.trips.push(newTrip()); state.current = state.trips[0].id; save(); redrawAll(); } break;
    case 'stations': findStations(); break;
    case 'transit': transit(b.dataset.dir); break;
    case 'rels': findRels(); break;
    case 'gpxout': case 'gpxin': if (!map && a === 'gpxin') show('map'); mapAction(a); break;
    case 'tpladd': { const k = $('#tplSel').value; const n = packAdd(S().packTemplates[k] || []); R.pack(s); toast(n + ' items added'); break; }
    case 'tplsave': { const n = prompt('Template name:', D.tripTypes.find(x => x.k === t.type).n); if (n) { S().packTemplates[n] = t.pack.map(p => [p.cat, p.name, p.g || 0, p.cons ? 1 : 0]); save(); R.pack(s); toast('Template saved'); } break; }
    case 'pkadd': { const nm = $('#pkName').value.trim(); if (!nm) break; const w = num($('#pkW').value); t.pack.push({ id: uid(), cat: $('#pkCat').value.trim() || 'Other', name: nm, g: imperial() ? Math.round(w * 28.35) : w, qty: 1, cons: false, done: false, who: '' }); save(); const cat = $('#pkCat').value; R.pack(s); $('#pkCat').value = cat; $('#pkName').focus(); break; }
    case 'pkreset': t.pack.forEach(p => p.done = false); save(); R.pack(s); break;
    case 'pkclear': if (confirm('Remove all items?')) { t.pack = []; save(); R.pack(s); } break;
    case 'itgen': itinGenerate(); R.itin(s); break;
    case 'budadd': t.budget.push({ id: uid(), cat: 'Transport', item: '', cost: 0, paid: t.people[0].id, done: false }); save(); R.budget(s); break;
    case 'peradd': t.people.push({ id: uid(), name: '', phone: '', ice: '', note: '' }); save(); R.group(s); break;
    case 'plancopy': copyText(planText()); break;
    case 'planshare': try { await navigator.share({ title: t.name, text: planText() }); } catch (e) {} break;
    case 'planmail': location.href = 'mailto:?subject=' + encodeURIComponent('My trip plan: ' + t.name) + '&body=' + encodeURIComponent(planText()); break;
    case 'todoadd': t.todos.push({ id: uid(), text: '', done: false, due: '' }); save(); R.notes(s); break;
    case 'todosugg': {
      const sug = ['Check the weather forecast the day before', 'Download offline maps / GPX to phone', 'Book train tickets', 'Tell someone the plan (Group & safety)', 'Charge phone, power bank, headlamp'];
      if (/hut|thru/.test(t.type)) sug.push('Reserve huts / accommodation'); if (/camp|thru/.test(t.type)) sug.push('Check wild-camping rules / book campsite', 'Buy stove fuel'); if (t.type === 'winter') sug.push('Read the avalanche bulletin', 'Practise with the avalanche transceiver');
      for (const x of sug) if (!t.todos.some(y => y.text === x)) t.todos.push({ id: uid(), text: x, done: false, due: x.includes('day before') ? addDays(t.start, -1) : '' });
      save(); R.notes(s); break;
    }
    case 'linkadd': S().links.push({ id: uid(), g: 'trails', n: 'My app', url: 'https://', on: true }); save(); R.settings(s); break;
    case 'linkreset': if (confirm('Replace your links with the default list?')) { S().links = defaultSettings().links; save(); R.settings(s); } break;
    case 'allexp': download('trailplan-backup-' + isoDay(new Date()) + '.json', JSON.stringify(state, null, 1), 'application/json'); break;
    case 'allimp': { const f = await pickFile('.json,application/json'); if (!f) break; try { const j = JSON.parse(await f.text()); if (!Array.isArray(j.trips)) throw 0; if (!confirm('Replace all trips and settings with this backup?')) break; localStorage.setItem(KEY, JSON.stringify(j)); location.reload(); } catch (e) { toast('Not a Trailplan backup.'); } break; }
    case 'allreset': if (confirm('Delete ALL trips and settings from this browser?')) { localStorage.removeItem(KEY); location.reload(); } break;
  }
}
function onChange(e) {
  const el = e.target, d = el.dataset, t = trip();
  if (d.col) { onListInput(e); return; }
  if (d.t) {
    t[d.t] = el.value; if (d.t === 'end' && t.end < t.start) t.end = t.start; if (d.t === 'start' && (!t.end || t.end < t.start)) t.end = t.start;
    save(); if (e.type === 'change') { if (d.t === 'name' || d.t === 'start') renderTripSel(); if (['type', 'country', 'start', 'end', 'difficulty', 'currency', 'returnBy'].includes(d.t)) R[curTab](sections[curTab]); }
    return;
  }
  if (d.tr) { t.travel[d.tr] = el.value; save(); if (e.type === 'change') R.travel(sections.travel); return; }
  if (d.s) {
    if (e.type !== 'change') return;
    S()[d.s] = el.type === 'number' ? num(el.value) : el.value; save();
    if (d.s === 'routing' || d.s === 'profile') { renderMapSide(); if (t.wps.length > 1) computeRoute(); }
    if (d.s === 'units') location.reload();
    return;
  }
  if (e.type !== 'change') return;
  if (d.svc) { S().services[d.svc] = el.checked; save(); return; }
  if (d.poi) { const a = S().poi; if (el.checked) a.push(d.poi); else a.splice(a.indexOf(d.poi), 1); save(); return; }
  if (d.tabon) { S().tabs[+d.tabon].on = el.checked; save(); renderTabs(); return; }
  if (d.lk) { const l = S().links[+d.i]; l[d.lk] = el.type === 'checkbox' ? el.checked : el.value; save(); return; }
}
function redrawAll() { relList = []; for (const k in transitRes) delete transitRes[k]; if (hoverMk) { hoverMk.remove(); hoverMk = null; } if (map) { poiLayer.clearLayers(); trailLayer.clearLayers(); drawTrip(); const b = tripBounds(trip()); if (b) map.fitBounds([[b.s, b.w], [b.n, b.e]], { padding: [30, 30], maxZoom: 14 }); } rerender(); }

/* ---------- printable trip sheet ---------- */
function printSheet() {
  const t = trip(), st = routeStats(t.route && t.route.c), stg = stages(t), days = tripDays(t);
  const pk = [...new Set(t.pack.map(p => p.cat || 'Other'))];
  $('#sheet').innerHTML = `<h1>${esc(t.name)}</h1><p>${esc((D.tripTypes.find(x => x.k === t.type) || {}).n)} · ${esc(country().n)} · ${esc(t.start)} – ${esc(t.end)}</p>
    ${st.dist ? `<p><b>Route:</b> ${fmtDist(st.dist)}, ↑${fmtEle(st.up)} ↓${fmtEle(st.down)}, highest ${fmtEle(st.max)}, about ${fmtH(hikeHours(st.dist, st.up, st.down))}</p>` : ''}
    ${stg.length > 1 ? '<p>' + stg.map((x, i) => `Day ${i + 1}: ${fmtDist(x.dist)}, ↑${fmtEle(x.up)}, ${fmtH(x.hours)}`).join('<br>') + '</p>' : ''}
    ${t.desc ? `<p>${esc(t.desc)}</p>` : ''}
    <h2>Itinerary</h2>${days.map(d => `<p><b>${esc(dayLabel(d))}</b><br>${t.itin.filter(x => x.day === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).map(x => esc((x.time ? x.time + ' ' : '') + x.title)).join('<br>') || '–'}</p>`).join('')}
    <h2>Packing</h2>${pk.map(c => `<p><b>${esc(c)}:</b> ${t.pack.filter(p => (p.cat || 'Other') === c).map(p => '☐ ' + esc(p.name) + (p.qty > 1 ? ' ×' + p.qty : '')).join(', ')}</p>`).join('')}
    <h2>Emergency</h2><pre style="white-space:pre-wrap;font:inherit">${esc(planText())}</pre>
    ${t.notes ? `<h2>Notes</h2><pre style="white-space:pre-wrap;font:inherit">${esc(t.notes)}</pre>` : ''}`;
  window.print();
}

/* ---------- boot ---------- */
load();
document.addEventListener('click', onClick);
document.addEventListener('input', onChange);
document.addEventListener('change', onChange);
$('#tripSel').addEventListener('change', e => { state.current = e.target.value; save(); redrawAll(); });
$('#newTrip').addEventListener('click', () => { const n = prompt('Name of the new trip:', 'New hike'); if (n == null) return; const t = newTrip(n.trim() || 'New hike'); state.trips.unshift(t); state.current = t.id; save(); redrawAll(); show('overview'); });
$('#setBtn').addEventListener('click', () => show(curTab === 'settings' ? 'overview' : 'settings'));
$('#themeBtn').addEventListener('click', () => { const n = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', n); try { localStorage.setItem('plain.theme', n); } catch (e) {} drawProfile(); });
document.addEventListener('mousemove', e => { if (e.target.id === 'prof') profHover(e); });
document.addEventListener('touchmove', e => { if (e.target.id === 'prof') profHover(e); }, { passive: true });
document.addEventListener('mouseout', e => { if (e.target.id === 'prof' && hoverMk) { hoverMk.remove(); hoverMk = null; drawProfile(); } });
window.addEventListener('resize', () => { clearTimeout(window._rz); window._rz = setTimeout(drawProfile, 150); });
window.addEventListener('beforeunload', () => save(true));
renderTripSel();
const h = location.hash.slice(1);
show(TABS.some(x => x.id === h) || h === 'settings' ? h : S().tabs.find(x => x.on) ? S().tabs.find(x => x.on).id : 'settings');
})();
