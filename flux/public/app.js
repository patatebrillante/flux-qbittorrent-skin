/* Flux — alternative WebUI for qBittorrent (WebUI API v2). No build step, no dependencies. */
(() => {
'use strict';

/* ================= utilities ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const store = {
  get(k, d) { try { const v = localStorage.getItem('flux.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('flux.' + k, JSON.stringify(v)); } catch {} },
};
const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
function sizeParts(b) {
  b = Number(b) || 0;
  if (b < 0) return ['∞', ''];
  let i = 0;
  while (b >= 1000 && i < UNITS.length - 1) { b /= 1024; i++; }
  const v = i === 0 ? String(Math.round(b)) : b >= 100 ? b.toFixed(0) : b >= 10 ? b.toFixed(1) : b.toFixed(2);
  return [v, UNITS[i]];
}
const fmtSize = b => sizeParts(b).join(' ');
const fmtSpeed = b => fmtSize(b) + '/s';
function fmtDur(s) {
  s = Number(s);
  if (!isFinite(s) || s < 0 || s >= 8640000) return '∞';
  if (s < 60) return Math.round(s) + 's';
  const d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d) return d + 'd ' + hh + 'h';
  if (hh) return hh + 'h ' + m + 'm';
  return m + 'm';
}
function fmtDate(ts) {
  if (!ts || ts < 0) return '—';
  const d = new Date(ts * 1000);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
function fmtAgo(ts) {
  if (!ts || ts < 0) return '—';
  const s = Date.now() / 1000 - ts;
  if (s < 60) return 'just now';
  return fmtDur(s) + ' ago';
}
const fmtRatio = r => (r < 0 ? '∞' : r >= 100 ? r.toFixed(0) : r.toFixed(2));
const flag = cc => cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map(c => 127397 + c.charCodeAt(0))) : '🏳';
function verGte(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y; }
  return true;
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

function configureFilePicker() {
  // Match the stock WebUI: the BitTorrent MIME hint can gray out files on iOS.
  const platform = (navigator.userAgentData?.platform ?? navigator.platform ?? '').toLowerCase();
  if (platform.includes('ipad') || platform.includes('iphone') || (platform.includes('mac') && navigator.maxTouchPoints > 1)) {
    $('#file-in').accept = '.torrent';
  }
}

/* ================= icons ================= */
const I = {
  play: '<svg class="i-play" viewBox="0 0 24 24"><path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="3"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  radio: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  cat: '<svg viewBox="0 0 24 24"><path d="M12 3 21 12 12 21 3 12z"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/></svg>',
  move: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m11 13h6m-2-2 2 2-2 2"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  gauge: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10"/><path d="M12 12 18 6"/></svg>',
  seq: '<svg viewBox="0 0 24 24"><path d="M4 6h10M4 12h12M4 18h16"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  top: '<svg viewBox="0 0 24 24"><path d="M6 4h12M8 14l4-4 4 4M12 10v10"/></svg>',
  bottom: '<svg viewBox="0 0 24 24"><path d="M6 20h12M8 10l4 4 4-4M12 14V4"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  all: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  dl: '<svg viewBox="0 0 24 24"><path d="M12 4v16m-7-7 7 7 7-7"/></svg>',
  ul: '<svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>',
  done: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
  run: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg>',
  pulse: '<svg viewBox="0 0 24 24"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
  sleep: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  stall: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3 2 21h20z"/><path d="M12 10v4M12 18h.01"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  logout: '<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  queue: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h7"/></svg>',
};

/* ================= API ================= */
const DEMO = !!(window.__FLUX_DEMO || /[?&#]demo\b/.test(location.search + location.hash));
const API = 'api/v2/';
class AuthError extends Error {}
async function req(path, { method = 'GET', params, body, text = false } = {}) {
  let url = API + path;
  if (params) url += '?' + new URLSearchParams(params);
  const opts = { method, credentials: 'same-origin' };
  if (body) {
    opts.method = 'POST';
    opts.body = body instanceof FormData ? body : new URLSearchParams(body);
  }
  const r = await fetch(url, opts);
  if (r.status === 403 || r.status === 401) throw new AuthError('Forbidden');
  if (!r.ok) { const t = await r.text().catch(() => ''); const e = new Error(t || r.statusText || ('HTTP ' + r.status)); e.status = r.status; throw e; }
  const ct = r.headers.get('content-type') || '';
  if (!text && ct.includes('json')) return r.json();
  return r.text();
}
const post = (path, body) => req(path, { body: body || {} });
const api = {
  stopName: 'stop', startName: 'start',
  login: (u, p) => req('auth/login', { body: { username: u, password: p }, text: true }),
  logout: () => post('auth/logout'),
  version: () => req('app/version', { text: true }),
  webapi: () => req('app/webapiVersion', { text: true }),
  prefs: () => req('app/preferences'),
  setPrefs: p => post('app/setPreferences', { json: JSON.stringify(p) }),
  maindata: rid => req('sync/maindata', { params: { rid } }),
  peers: (hash, rid) => req('sync/torrentPeers', { params: { hash, rid } }),
  props: hash => req('torrents/properties', { params: { hash } }),
  files: hash => req('torrents/files', { params: { hash } }),
  trackers: hash => req('torrents/trackers', { params: { hash } }),
  pieces: hash => req('torrents/pieceStates', { params: { hash } }),
  act: (name, hashes, extra = {}) => post('torrents/' + name, { hashes: hashes.join('|'), ...extra }),
  stop: hashes => api.act(api.stopName, hashes),
  start: hashes => api.act(api.startName, hashes),
  del: (hashes, deleteFiles) => api.act('delete', hashes, { deleteFiles: String(!!deleteFiles) }),
  add: fd => req('torrents/add', { body: fd }),
  filePrio: (hash, ids, priority) => post('torrents/filePrio', { hash, id: ids.join('|'), priority }),
  addTrackers: (hash, urls) => post('torrents/addTrackers', { hash, urls }),
  removeTrackers: (hash, urls) => post('torrents/removeTrackers', { hash, urls: urls.join('|') }),
  rename: (hash, name) => post('torrents/rename', { hash, name }),
  createCategory: (category, savePath) => post('torrents/createCategory', { category, savePath }),
  removeCategories: cats => post('torrents/removeCategories', { categories: cats.join('\n') }),
  createTags: tags => post('torrents/createTags', { tags }),
  deleteTags: tags => post('torrents/deleteTags', { tags }),
  toggleAlt: () => post('transfer/toggleSpeedLimitsMode'),
  setDl: limit => post('transfer/setDownloadLimit', { limit }),
  setUl: limit => post('transfer/setUploadLimit', { limit }),
};

/* ================= state ================= */
const S = {
  torrents: new Map(),
  categories: {},
  tags: [],
  trackers: {},
  server: {},
  rid: 0,
  filter: store.get('filter', { status: 'all', category: null, tag: null, tracker: null }),
  q: '',
  sort: store.get('sort', { key: 'added_on', dir: -1 }),
  density: store.get('density', 'cozy'),
  theme: store.get('theme', matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'),
  accent: store.get('accent', 'lime'),
  interval: store.get('interval', 1500),
  selected: new Set(),
  selecting: false,
  active: null,      // hash shown in detail
  dtab: 'overview',
  history: [],       // speed samples
  version: '', webapi: '',
  prefs: null,
  visible: [],
};

/* state classification */
const STATE = {
  downloading: ['dl', 'Downloading'], forcedDL: ['dl', 'Forced'], metaDL: ['dl', 'Fetching metadata'], forcedMetaDL: ['dl', 'Fetching metadata'],
  allocating: ['check', 'Allocating'], stalledDL: ['stall', 'Stalled'], queuedDL: ['queue', 'Queued'],
  uploading: ['seed', 'Seeding'], forcedUP: ['seed', 'Forced seeding'], stalledUP: ['seed', 'Seeding'], queuedUP: ['queue', 'Queued'],
  pausedUP: ['done', 'Completed'], stoppedUP: ['done', 'Completed'], pausedDL: ['stop', 'Stopped'], stoppedDL: ['stop', 'Stopped'],
  checkingDL: ['check', 'Checking'], checkingUP: ['check', 'Checking'], checkingResumeData: ['check', 'Checking resume data'], moving: ['check', 'Moving'],
  error: ['err', 'Error'], missingFiles: ['err', 'Missing files'], unknown: ['err', 'Unknown'],
};
const cls = t => (STATE[t.state] || ['err', t.state])[0];
const stateLabel = t => (STATE[t.state] || ['', t.state])[1];
const isStopped = t => /^(paused|stopped)/.test(t.state);
const rowClass = t => { const c = cls(t); return c === 'stall' ? 'dl' : c; };

const STATUS = [
  ['all', 'All', I.all, () => true],
  ['downloading', 'Downloading', I.dl, t => /DL$|^downloading$|^allocating$/.test(t.state) && !isStopped(t)],
  ['seeding', 'Seeding', I.ul, t => /^(uploading|forcedUP|stalledUP|queuedUP|checkingUP)$/.test(t.state)],
  ['completed', 'Completed', I.done, t => t.progress >= 1],
  ['running', 'Running', I.run, t => !isStopped(t)],
  ['stopped', 'Stopped', I.stop, t => isStopped(t)],
  ['active', 'Active', I.pulse, t => t.dlspeed > 0 || t.upspeed > 0],
  ['inactive', 'Inactive', I.sleep, t => !(t.dlspeed > 0 || t.upspeed > 0)],
  ['stalled', 'Stalled', I.stall, t => t.state === 'stalledDL' || t.state === 'stalledUP'],
  ['checking', 'Checking', I.refresh, t => cls(t) === 'check'],
  ['errored', 'Errored', I.warn, t => cls(t) === 'err'],
];
const SORTS = [
  ['added_on', 'Date added'], ['name', 'Name'], ['progress', 'Progress'], ['size', 'Size'], ['dlspeed', 'Download speed'],
  ['upspeed', 'Upload speed'], ['eta', 'Time left'], ['ratio', 'Ratio'], ['num_seeds', 'Seeds'], ['priority', 'Queue'], ['state', 'Status'], ['completion_on', 'Completed on'],
];

function trackerHost(u) { try { return new URL(u).hostname.replace(/^(www|tracker|announce)\./, ''); } catch { return u; } }

/* ================= toasts ================= */
function toast(msg, err = false) {
  const el = h(`<div class="toast${err ? ' err' : ''}">${err ? I.warn : I.check}<span>${esc(msg)}</span></div>`);
  $('#toasts').append(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, err ? 4500 : 2400);
}
async function run(promise, okMsg) {
  try { const r = await promise; if (okMsg) toast(okMsg); poll.soon(); return r; }
  catch (e) { if (e instanceof AuthError) showLogin(); else toast(e.status === 409 ? 'Not possible right now (is queueing enabled?)' : (e.message || 'Request failed'), true); throw e; }
}

/* ================= layer: dialogs, menus ================= */
const layer = $('#layer');
const isPhone = () => matchMedia('(max-width: 1023px)').matches;
function openLayer(panel, { onClose } = {}) {
  const scrim = h('<div class="scrim"></div>');
  layer.append(scrim, panel);
  requestAnimationFrame(() => { scrim.classList.add('show'); panel.classList.add('show'); });
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    scrim.classList.remove('show'); panel.classList.remove('show');
    document.removeEventListener('keydown', onKey, true);
    setTimeout(() => { scrim.remove(); panel.remove(); }, 260);
    onClose && onClose();
  };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  scrim.addEventListener('click', close);
  return close;
}
function dialog({ title, body, wide, actions = [] }) {
  const el = h(`<div class="dialog${wide ? ' wide' : ''}" role="dialog" aria-modal="true"><div class="grab"></div><div class="dlg-head"><h3>${esc(title)}</h3><button class="d-close" data-x>${I.x}</button></div><div class="dlg-body"></div><div class="dlg-foot"></div></div>`);
  const b = $('.dlg-body', el);
  if (typeof body === 'string') b.innerHTML = body; else if (body) b.append(body);
  const close = openLayer(el);
  $('[data-x]', el).onclick = close;
  const foot = $('.dlg-foot', el);
  if (!actions.length) foot.remove();
  for (const a of actions) {
    const btn = h(`<button class="${a.kind === 'primary' ? 'btn-accent' : a.kind === 'danger' ? 'btn-danger' : 'ibtn'}">${esc(a.label)}</button>`);
    btn.onclick = async () => {
      if (!a.onClick) return close();
      btn.disabled = true;
      try { const r = await a.onClick(el); if (r !== false) close(); } catch { } finally { btn.disabled = false; }
    };
    foot.append(btn);
  }
  setTimeout(() => { const f = $('[autofocus]', el); if (f && !isPhone()) f.focus(); }, 60);
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && e.target.tagName === 'INPUT') { const p = $('.btn-accent, .btn-danger', foot); if (p) { e.preventDefault(); p.click(); } }
  });
  return { el, close };
}
function form(title, fields, { submit = 'Save', danger = false } = {}) {
  return new Promise(resolve => {
    const body = document.createElement('div');
    for (const f of fields) body.append(fieldEl(f));
    let done = false;
    const { el } = dialog({
      title, body,
      actions: [
        { label: 'Cancel' },
        { label: submit, kind: danger ? 'danger' : 'primary', onClick: el => { done = true; resolve(readFields(el, fields)); } },
      ],
    });
    const obs = new MutationObserver(() => { if (!el.isConnected) { obs.disconnect(); if (!done) resolve(null); } });
    obs.observe(layer, { childList: true });
  });
}
function fieldEl(f) {
  const id = 'f_' + f.name;
  if (f.type === 'check') {
    return h(`<label class="check"><input type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}><span class="switch"></span><span class="txt">${esc(f.label)}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</span></label>`);
  }
  let input;
  if (f.type === 'select') input = `<select class="inp" id="${id}" name="${f.name}">${f.options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(f.value ?? '') ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
  else if (f.type === 'textarea') input = `<textarea class="inp" id="${id}" name="${f.name}" placeholder="${esc(f.placeholder || '')}" ${f.autofocus ? 'autofocus' : ''}>${esc(f.value || '')}</textarea>`;
  else input = `<input class="inp" id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}" ${f.autofocus ? 'autofocus' : ''} ${f.list ? `list="${id}_l"` : ''} ${f.min != null ? `min="${f.min}"` : ''} step="any" autocapitalize="off" spellcheck="false">${f.list ? `<datalist id="${id}_l">${f.list.map(v => `<option value="${esc(v)}">`).join('')}</datalist>` : ''}`;
  return h(`<div class="field"><label for="${id}">${esc(f.label)}</label>${input}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`);
}
function readFields(el, fields) {
  const out = {};
  for (const f of fields) {
    const inp = el.querySelector(`[name="${f.name}"]`);
    if (!inp) continue;
    out[f.name] = f.type === 'check' ? inp.checked : f.type === 'number' ? (inp.value === '' ? null : Number(inp.value)) : inp.value;
  }
  return out;
}
function menu(items, at, header) {
  const el = h(`<div class="menu" role="menu">${header ? `<div class="mh">${esc(header)}</div>` : ''}</div>`);
  for (const it of items) {
    if (it === '-') { el.append(h('<hr>')); continue; }
    if (!it || it.hidden) continue;
    const b = h(`<button role="menuitem" class="${it.danger ? 'danger' : ''}">${it.icon || ''}<span>${esc(it.label)}</span>${it.on ? `<span class="on-mark">${I.check}</span>` : it.key ? `<span class="k">${esc(it.key)}</span>` : ''}</button>`);
    b.onclick = () => { close(); it.run(); };
    el.append(b);
  }
  if (isPhone() || !at) el.classList.add('sheet');
  const close = openLayer(el);
  if (!el.classList.contains('sheet')) {
    const r = el.getBoundingClientRect();
    let x = at.x, y = at.y;
    if (x + r.width > innerWidth - 8) x = Math.max(8, innerWidth - r.width - 8);
    if (y + r.height > innerHeight - 8) y = Math.max(8, innerHeight - r.height - 8);
    el.style.left = x + 'px'; el.style.top = y + 'px';
    $$('.scrim', layer).forEach(s => s.style.background = 'transparent');
    $$('.scrim', layer).forEach(s => s.style.backdropFilter = 'none');
  }
  return close;
}

/* ================= polling ================= */
const poll = {
  timer: null, busy: false, failures: 0,
  start() { this.stop(); this.tick(); },
  stop() { clearTimeout(this.timer); this.timer = null; },
  soon() { this.stop(); this.timer = setTimeout(() => this.tick(), 250); },
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const d = await api.maindata(S.rid);
      this.failures = 0;
      merge(d);
      render();
    } catch (e) {
      if (e instanceof AuthError) { this.busy = false; showLogin(); return; }
      this.failures++;
      $('#conn').className = 'conn disconnected';
      if (this.failures === 3) toast('Lost connection to qBittorrent. Retrying…', true);
    }
    this.busy = false;
    const iv = document.hidden ? Math.max(5000, S.interval) : S.interval * (this.failures ? Math.min(4, this.failures) : 1);
    this.timer = setTimeout(() => this.tick(), iv);
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll.soon(); });

function merge(d) {
  S.rid = d.rid;
  if (d.full_update) { S.torrents.clear(); S.categories = {}; S.tags = []; S.trackers = {}; }
  if (d.torrents) for (const [hash, t] of Object.entries(d.torrents)) {
    const cur = S.torrents.get(hash);
    if (cur) Object.assign(cur, t); else S.torrents.set(hash, { hash, ...t });
  }
  for (const h of d.torrents_removed || []) { S.torrents.delete(h); S.selected.delete(h); if (S.active === h) closeDetail(); }
  if (d.categories) for (const [k, v] of Object.entries(d.categories)) S.categories[k] = { ...(S.categories[k] || {}), ...v };
  for (const c of d.categories_removed || []) delete S.categories[c];
  if (d.tags) S.tags = [...new Set([...S.tags, ...d.tags])];
  if (d.tags_removed) S.tags = S.tags.filter(t => !d.tags_removed.includes(t));
  if (d.trackers) for (const [k, v] of Object.entries(d.trackers)) S.trackers[k] = v;
  for (const t of d.trackers_removed || []) delete S.trackers[t];
  if (d.server_state) Object.assign(S.server, d.server_state);
  S.history.push([S.server.dl_info_speed || 0, S.server.up_info_speed || 0]);
  if (S.history.length > 120) S.history.shift();
}

/* ================= filtering ================= */
function torrentTags(t) { return t.tags ? t.tags.split(',').map(s => s.trim()).filter(Boolean) : []; }
function trackerHostsMap() {
  // host -> Set(hash)
  const m = new Map();
  for (const [url, hashes] of Object.entries(S.trackers)) {
    const host = trackerHost(url);
    if (!m.has(host)) m.set(host, new Set());
    for (const x of hashes) m.get(host).add(x);
  }
  if (!Object.keys(S.trackers).length) for (const t of S.torrents.values()) if (t.tracker) {
    const host = trackerHost(t.tracker);
    if (!m.has(host)) m.set(host, new Set());
    m.get(host).add(t.hash);
  }
  return m;
}
function matches(t, f, hostSets, skip) {
  if (skip !== 'status') { const st = STATUS.find(s => s[0] === f.status); if (st && !st[3](t)) return false; }
  if (skip !== 'category' && f.category != null && (t.category || '') !== f.category) return false;
  if (skip !== 'tag' && f.tag != null) { const tg = torrentTags(t); if (f.tag === '' ? tg.length : !tg.includes(f.tag)) return false; }
  if (skip !== 'tracker' && f.tracker != null) {
    if (f.tracker === '') { if (t.tracker) return false; }
    else { const set = hostSets.get(f.tracker); if (!set || !set.has(t.hash)) return false; }
  }
  if (S.q) {
    const terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = (t.name + ' ' + (t.category || '') + ' ' + (t.tags || '') + ' ' + t.hash).toLowerCase();
    if (!terms.every(w => hay.includes(w))) return false;
  }
  return true;
}
function computeVisible() {
  const hostSets = trackerHostsMap();
  const { key, dir } = S.sort;
  const arr = [];
  for (const t of S.torrents.values()) if (matches(t, S.filter, hostSets)) arr.push(t);
  const val = t => {
    const v = t[key];
    if (key === 'eta') return v >= 8640000 || v < 0 ? Infinity : v;
    if (key === 'priority') return v <= 0 ? Infinity : v;
    return v;
  };
  arr.sort((a, b) => {
    const x = val(a), y = val(b);
    let c = typeof x === 'string' ? x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' }) : (x > y) - (x < y);
    if (!c) c = a.name.localeCompare(b.name);
    return c * dir;
  });
  return { arr, hostSets };
}

/* ================= rendering ================= */
const rows = new Map(); // hash -> {el, refs, sig}
let lastOrder = '';

function render() {
  const { arr, hostSets } = computeVisible();
  S.visible = arr;
  renderHero();
  renderFilters(hostSets);
  renderList(arr);
  renderBulk();
  if (S.active) renderDetailLive();
}

function setText(el, v) { if (el.textContent !== v) el.textContent = v; }

function renderHero() {
  const s = S.server;
  const [dv, du] = sizeParts(s.dl_info_speed || 0);
  const [uv, uu] = sizeParts(s.up_info_speed || 0);
  setText($('#h-dl'), dv); setText($('#h-dlu'), du + '/s');
  setText($('#h-ul'), uv); setText($('#h-ulu'), uu + '/s');
  setText($('#h-dll'), s.dl_rate_limit > 0 ? 'max ' + fmtSpeed(s.dl_rate_limit) : '');
  setText($('#h-ull'), s.up_rate_limit > 0 ? 'max ' + fmtSpeed(s.up_rate_limit) : '');
  setText($('#m-dl'), fmtSpeed(s.dl_info_speed || 0));
  setText($('#m-ul'), fmtSpeed(s.up_info_speed || 0));
  const statsHtml = [
    ['free', s.free_space_on_disk != null ? fmtSize(s.free_space_on_disk) : null],
    ['ratio', s.global_ratio],
    ['dht', s.dht_nodes],
    ['session', s.dl_info_data != null ? '↓' + fmtSize(s.dl_info_data) + ' ↑' + fmtSize(s.up_info_data) : null],
  ].filter(x => x[1] != null && x[1] !== '').map(([k, v]) => `<span>${k} <b>${esc(v)}</b></span>`).join('');
  const st = $('#h-stats'); if (st.innerHTML !== statsHtml) st.innerHTML = statsHtml;
  $('#conn').className = 'conn ' + (s.connection_status || '');
  $('#conn').title = 'Connection: ' + (s.connection_status || 'unknown');
  const alt = !!s.use_alt_speed_limits;
  $('#alt-btn').classList.toggle('on', alt);
  setText($('#alt-txt'), alt ? 'Turtle mode on' : 'Turtle mode off');
  $('#tab-alt').classList.toggle('alt-on', alt);
  drawSpark();
}

function drawSpark() {
  const c = $('#spark');
  if (!c.offsetWidth) return;
  const dpr = devicePixelRatio || 1, W = c.offsetWidth, H = c.offsetHeight;
  if (c.width !== W * dpr || c.height !== H * dpr) { c.width = W * dpr; c.height = H * dpr; }
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const hist = S.history, n = Math.max(40, hist.length);
  if (hist.length < 2) return;
  const max = Math.max(1, ...hist.map(x => Math.max(x[0], x[1]))) * 1.15;
  const cs = getComputedStyle(document.documentElement);
  const line = (idx, color, fill) => {
    g.beginPath();
    hist.forEach((p, i) => { const x = W - (hist.length - 1 - i) * (W / (n - 1)); const y = H - (p[idx] / max) * (H * 0.85); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = color; g.lineWidth = 1.5; g.stroke();
    if (fill) {
      g.lineTo(W, H); g.lineTo(W - (hist.length - 1) * (W / (n - 1)), H); g.closePath();
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, color + '33'); gr.addColorStop(1, color + '00');
      g.fillStyle = gr; g.fill();
    }
  };
  const acc = toHex(cs.getPropertyValue('--accent').trim()), seed = toHex(cs.getPropertyValue('--seed').trim());
  line(1, seed, false);
  line(0, acc, true);
}
function toHex(c) { if (/^#[0-9a-f]{6}$/i.test(c)) return c; const d = document.createElement('div'); d.style.color = c; document.body.append(d); const m = getComputedStyle(d).color.match(/\d+/g); d.remove(); return m ? '#' + m.slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('') : '#888888'; }

function filterCounts(hostSets) {
  const all = [...S.torrents.values()];
  const count = (patch, skip) => { const f = { ...S.filter, ...patch }; let n = 0; for (const t of all) if (matches(t, f, hostSets, skip)) n++; return n; };
  const q = S.q; S.q = ''; // counts ignore search
  const res = {
    status: Object.fromEntries(STATUS.map(([k]) => [k, count({ status: k })])),
    cats: { __all: count({ category: null }), '': count({ category: '' }) },
    tags: { __all: count({ tag: null }), '': count({ tag: '' }) },
    trk: { __all: count({ tracker: null }), '': count({ tracker: '' }) },
  };
  for (const c of Object.keys(S.categories)) res.cats[c] = count({ category: c });
  for (const t of S.tags) res.tags[t] = count({ tag: t });
  for (const host of hostSets.keys()) res.trk[host] = count({ tracker: host });
  S.q = q;
  return res;
}

let filtersSig = '';
function renderFilters(hostSets) {
  const c = filterCounts(hostSets);
  const f = S.filter;
  const cats = Object.keys(S.categories).sort((a, b) => a.localeCompare(b));
  const tags = [...S.tags].sort((a, b) => a.localeCompare(b));
  const hosts = [...hostSets.keys()].sort((a, b) => a.localeCompare(b));
  const item = (group, val, label, icon, n, on) => `<button class="fitem${on ? ' on' : ''}${n ? '' : ' zero'}" data-g="${group}" data-v="${val == null ? '__null' : esc(val)}">${icon}<span class="label">${esc(label)}</span><span class="c">${n}</span></button>`;
  let html = `<div class="fgroup"><h4>Status</h4>${STATUS.map(([k, l, ic]) => item('status', k, l, ic, c.status[k], f.status === k)).join('')}</div>`;
  html += `<div class="fgroup"><h4>Categories <button data-add="cat" title="New category">${I.plus}</button></h4>`
    + item('category', null, 'All', I.cat, c.cats.__all, f.category == null)
    + item('category', '', 'Uncategorized', I.cat, c.cats[''], f.category === '')
    + cats.map(k => item('category', k, k, I.cat, c.cats[k], f.category === k)).join('') + '</div>';
  html += `<div class="fgroup"><h4>Tags <button data-add="tag" title="New tag">${I.plus}</button></h4>`
    + item('tag', null, 'All', I.tag, c.tags.__all, f.tag == null)
    + item('tag', '', 'Untagged', I.tag, c.tags[''], f.tag === '')
    + tags.map(k => item('tag', k, k, I.tag, c.tags[k], f.tag === k)).join('') + '</div>';
  if (hosts.length) html += `<div class="fgroup"><h4>Trackers</h4>`
    + item('tracker', null, 'All', I.globe, c.trk.__all, f.tracker == null)
    + item('tracker', '', 'Trackerless', I.globe, c.trk[''], f.tracker === '')
    + hosts.map(k => item('tracker', k, k, I.globe, c.trk[k], f.tracker === k)).join('') + '</div>';
  if (html !== filtersSig) { filtersSig = html; $('#filters').innerHTML = html; const fs = $('#filter-sheet-body'); if (fs) fs.innerHTML = html; }

  // mobile chips
  const chipKeys = ['all', 'downloading', 'seeding', 'completed', 'running', 'stopped', 'active', 'stalled', 'errored'];
  let chips = chipKeys.map(k => { const s = STATUS.find(x => x[0] === k); return `<button class="chip${f.status === k ? ' on' : ''}" data-g="status" data-v="${k}">${s[1]} <span class="c">${c.status[k]}</span></button>`; }).join('');
  if (f.category != null) chips = `<button class="chip on" data-clear="category">◆ ${esc(f.category || 'Uncategorized')} ✕</button>` + chips;
  if (f.tag != null) chips = `<button class="chip on" data-clear="tag"># ${esc(f.tag || 'Untagged')} ✕</button>` + chips;
  if (f.tracker != null) chips = `<button class="chip on" data-clear="tracker">${esc(f.tracker || 'Trackerless')} ✕</button>` + chips;
  const ch = $('#chips'); if (ch.dataset.sig !== chips) { ch.dataset.sig = chips; ch.innerHTML = chips; }

  const st = STATUS.find(s => s[0] === f.status);
  const title = [f.status !== 'all' ? st[1] : null, f.category != null ? (f.category || 'Uncategorized') : null, f.tag != null ? '#' + (f.tag || 'untagged') : null, f.tracker != null ? (f.tracker || 'trackerless') : null].filter(Boolean).join(' · ') || 'All torrents';
  setText($('#lh-title'), title);
  setText($('#lh-count'), S.visible.length + (S.visible.length !== S.torrents.size ? ' / ' + S.torrents.size : ''));
}

function onFilterClick(e) {
  const add = e.target.closest('[data-add]');
  if (add) { add.dataset.add === 'cat' ? newCategory() : newTag(); return; }
  const clr = e.target.closest('[data-clear]');
  if (clr) { S.filter[clr.dataset.clear] = null; saveFilter(); return; }
  const b = e.target.closest('[data-g]');
  if (!b) return;
  const g = b.dataset.g, v = b.dataset.v === '__null' ? null : b.dataset.v;
  S.filter[g] = g === 'status' ? v : (S.filter[g] === v && v != null ? null : v);
  saveFilter();
  const sheet = b.closest('.dialog'); if (sheet && g !== 'status') sheet.querySelector('[data-x]')?.click();
}
function onFilterContext(e) {
  const b = e.target.closest('[data-g]');
  if (!b || b.dataset.v === '__null' || b.dataset.v === '') return;
  const g = b.dataset.g, v = b.dataset.v;
  if (g !== 'category' && g !== 'tag') return;
  e.preventDefault();
  const at = { x: e.clientX, y: e.clientY };
  if (g === 'category') menu([
    { label: 'Edit save path', icon: I.edit, run: () => editCategory(v) },
    { label: 'Delete category', icon: I.trash, danger: true, run: () => run(api.removeCategories([v]), 'Category deleted') },
  ], at, v);
  else menu([{ label: 'Delete tag', icon: I.trash, danger: true, run: () => run(api.deleteTags(v), 'Tag deleted') }], at, '#' + v);
}
function saveFilter() { store.set('filter', S.filter); $('#list').scrollTop = 0; render(); }

function rowRefs(el) {
  return {
    fill: $('.fill', el), name: $('.name', el), pct: $('.pct', el), toggle: $('.toggle', el),
    state: $('.m-state', el), size: $('.m-size', el), dl: $('.m-dl', el), ul: $('.m-ul', el), eta: $('.m-eta', el),
    ratio: $('.m-ratio', el), peers: $('.m-peers', el), cat: $('.m-cat', el), tags: $('.m-tags', el),
  };
}
function makeRow(t) {
  const el = h(`<div class="row" role="listitem" data-hash="${t.hash}">
    <div class="fill"></div>
    <button class="sel" aria-label="Select">${I.check}</button>
    <div class="main"><div class="name"></div><div class="meta"><span class="m-state"></span><span class="m-size"></span><span class="m-dl"></span><span class="m-ul"></span><span class="m-eta"></span><span class="m-ratio"></span><span class="m-peers"></span><span class="m-cat"></span><span class="m-tags"></span></div></div>
    <div class="pct"></div>
    <button class="toggle" aria-label="Start or stop"></button>
  </div>`);
  return { el, r: rowRefs(el), last: {} };
}
function updateRow(o, t) {
  const { r, el, last } = o;
  const c = rowClass(t);
  const p = Math.round(t.progress * 1000) / 1000;
  const set = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } };
  set('cls', 'row s-' + c + (S.selected.has(t.hash) ? ' selected' : '') + (S.active === t.hash ? ' active' : ''), v => el.className = v);
  set('p', p, v => { r.fill.style.setProperty('--p', v); el.dataset.p = v >= 1 ? '1' : ''; });
  set('name', t.name, v => { r.name.textContent = v; r.name.title = v; });
  const pc = t.progress >= 1 ? '100' : (Math.floor(t.progress * 1000) / 10).toFixed(t.progress < 0.1 ? 1 : 0);
  set('pct', pc, v => r.pct.innerHTML = `${v}<small>%</small>`);
  set('st', stateLabel(t), v => r.state.textContent = v);
  const sizeTxt = t.progress >= 1 ? fmtSize(t.size) : fmtSize(t.completed ?? t.downloaded) + ' / ' + fmtSize(t.size);
  set('size', sizeTxt, v => r.size.textContent = v);
  set('dl', t.dlspeed > 0 ? '↓ ' + fmtSpeed(t.dlspeed) : '', v => r.dl.textContent = v);
  set('ul', t.upspeed > 0 ? '↑ ' + fmtSpeed(t.upspeed) : '', v => r.ul.textContent = v);
  set('eta', t.progress < 1 && !isStopped(t) && t.eta < 8640000 && t.eta >= 0 ? fmtDur(t.eta) + ' left' : '', v => r.eta.textContent = v);
  set('ratio', 'R ' + fmtRatio(t.ratio), v => r.ratio.textContent = v);
  set('peers', (t.num_seeds || t.num_leechs) ? `${t.num_seeds}s · ${t.num_leechs}p` : '', v => { r.peers.textContent = v; r.peers.title = 'Connected seeds · peers'; });
  set('cat', t.category || '', v => r.cat.textContent = v);
  set('tags', t.tags || '', v => r.tags.innerHTML = torrentTags(t).map(x => `<span class="tag">#${esc(x)}</span>`).join(''));
  const stopped = isStopped(t);
  set('tg', stopped, v => { r.toggle.innerHTML = v ? I.play : I.pause; r.toggle.title = v ? 'Start' : 'Stop'; });
}
function renderList(arr) {
  const list = $('#list');
  list.classList.toggle('compact', S.density === 'compact');
  list.classList.toggle('selecting', S.selecting || S.selected.size > 0);
  const seen = new Set();
  for (const t of arr) {
    let o = rows.get(t.hash);
    if (!o) { o = makeRow(t); rows.set(t.hash, o); }
    updateRow(o, t);
    seen.add(t.hash);
  }
  for (const [hash, o] of rows) if (!seen.has(hash)) { o.el.remove(); rows.delete(hash); }
  const order = arr.map(t => t.hash).join(',');
  if (order !== lastOrder) {
    lastOrder = order;
    const frag = document.createDocumentFragment();
    for (const t of arr) frag.append(rows.get(t.hash).el);
    $('.empty', list)?.remove();
    list.append(frag);
  }
  let empty = $('.empty', list);
  if (!arr.length) {
    const msg = S.torrents.size ? `<div class="big">Nothing.</div><p>No torrents match these filters.</p>` : `<div class="big">Empty.</div><p>Drop a .torrent file anywhere, paste a magnet link, or hit <b>Add</b>.</p>`;
    if (!empty) { empty = h('<div class="empty"><div></div></div>'); list.append(empty); }
    if (empty.firstElementChild.innerHTML !== msg) empty.firstElementChild.innerHTML = msg;
  } else if (empty) empty.remove();
}

/* ================= selection / bulk ================= */
function renderBulk() {
  const bar = $('#bulkbar');
  const n = S.selected.size;
  bar.classList.toggle('show', n > 0);
  const m = $('#mselect-btn'); m.textContent = S.selecting || n ? 'Done' : 'Select';
  if (!n) return;
  if (bar.dataset.n === String(n)) return;
  bar.dataset.n = n;
  bar.innerHTML = `<span class="count">${n}</span>
    <button data-b="start" title="Start">${I.play}</button>
    <button data-b="stop" title="Stop">${I.pause}</button>
    <button data-b="more" title="More">${I.more}</button>
    <button data-b="all" title="Select all visible">${I.all}</button>
    <span class="sep"></span>
    <button data-b="delete" class="danger" title="Delete">${I.trash}</button>
    <button data-b="clear" title="Clear selection">${I.x}</button>`;
}
function selHashes() { return [...S.selected].filter(h => S.torrents.has(h)); }
function clearSelection() { S.selected.clear(); S.selecting = false; $('#bulkbar').dataset.n = ''; render(); }
function toggleSelect(hash, range) {
  if (range && S.lastSel && S.visible.length) {
    const a = S.visible.findIndex(t => t.hash === S.lastSel), b = S.visible.findIndex(t => t.hash === hash);
    if (a >= 0 && b >= 0) { const [x, y] = a < b ? [a, b] : [b, a]; for (let i = x; i <= y; i++) S.selected.add(S.visible[i].hash); }
  } else if (S.selected.has(hash)) S.selected.delete(hash); else S.selected.add(hash);
  S.lastSel = hash;
  $('#bulkbar').dataset.n = '';
  render();
}

/* ================= torrent actions ================= */
const T = hashes => hashes.map(h => S.torrents.get(h)).filter(Boolean);
const actions = {
  start: hs => run(api.start(hs)),
  stop: hs => run(api.stop(hs)),
  toggle(hs) { const ts = T(hs); return ts.some(isStopped) ? actions.start(hs) : actions.stop(hs); },
  force: hs => run(api.act('setForceStart', hs, { value: 'true' }), 'Force started'),
  recheck: hs => run(api.act('recheck', hs), 'Recheck queued'),
  reannounce: hs => run(api.act('reannounce', hs), 'Reannounced'),
  async remove(hs) {
    const ts = T(hs);
    const title = ts.length === 1 ? `Delete “${ts[0].name}”?` : `Delete ${ts.length} torrents?`;
    const v = await form(title, [{ type: 'check', name: 'files', label: 'Also delete downloaded files', hint: 'This cannot be undone.', value: store.get('delFiles', false) }], { submit: 'Delete', danger: true });
    if (!v) return;
    store.set('delFiles', v.files);
    await run(api.del(hs, v.files), ts.length === 1 ? 'Torrent deleted' : `${ts.length} torrents deleted`);
    for (const h of hs) S.selected.delete(h);
    if (hs.includes(S.active)) closeDetail();
  },
  async category(hs) {
    const cats = Object.keys(S.categories).sort();
    const cur = T(hs)[0]?.category || '';
    const v = await form('Set category', [{ name: 'category', label: 'Category', type: 'select', value: cur, options: [['', '— None —'], ...cats.map(c => [c, c]), ['__new', '+ New category…']] }]);
    if (!v) return;
    let cat = v.category;
    if (cat === '__new') { cat = await newCategory(); if (cat == null) return; }
    await run(api.act('setCategory', hs, { category: cat }), 'Category set');
  },
  async tags(hs) {
    const ts = T(hs);
    const cur = new Set(ts.flatMap(torrentTags));
    const all = [...new Set([...S.tags, ...cur])].sort();
    const body = h(`<div><div class="field"><div class="lbl">Tags</div><div id="tagpick" style="display:flex;flex-wrap:wrap;gap:6px"></div></div>
      <div class="field"><label for="newtag">New tags</label><input class="inp" id="newtag" placeholder="comma, separated" autocapitalize="off"></div></div>`);
    const pick = $('#tagpick', body);
    const state = new Map(all.map(t => [t, cur.has(t)]));
    const draw = () => { pick.innerHTML = all.length ? all.map(t => `<button class="chip${state.get(t) ? ' on' : ''}" data-t="${esc(t)}">#${esc(t)}</button>`).join('') : '<span class="muted">No tags yet.</span>'; };
    draw();
    pick.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; state.set(b.dataset.t, !state.get(b.dataset.t)); draw(); };
    dialog({
      title: ts.length === 1 ? 'Tags' : `Tags for ${ts.length} torrents`, body, actions: [{ label: 'Cancel' }, {
        label: 'Save', kind: 'primary', onClick: async () => {
          const add = [...state].filter(([, on]) => on).map(([t]) => t).concat($('#newtag', body).value.split(',').map(s => s.trim()).filter(Boolean));
          const remove = [...state].filter(([, on]) => !on).map(([t]) => t).filter(t => cur.has(t));
          if (remove.length) await run(api.act('removeTags', hs, { tags: remove.join(',') }));
          if (add.length) await run(api.act('addTags', hs, { tags: add.join(',') }));
          toast('Tags updated');
        },
      }],
    });
  },
  async location(hs) {
    const t = T(hs)[0];
    const v = await form('Move files', [{ name: 'location', label: 'New location', value: t?.save_path || '', autofocus: true, list: savePathSuggestions() }], { submit: 'Move' });
    if (!v || !v.location) return;
    await run(api.act('setLocation', hs, { location: v.location }), 'Moving…');
  },
  async rename(hs) {
    const t = T(hs)[0]; if (!t) return;
    const v = await form('Rename torrent', [{ name: 'name', label: 'Name', value: t.name, autofocus: true }], { submit: 'Rename' });
    if (!v || !v.name) return;
    await run(api.rename(t.hash, v.name), 'Renamed');
  },
  async limits(hs) {
    const t = T(hs)[0];
    const k = x => (x > 0 ? Math.round(x / 1024) : '');
    const v = await form('Speed limits', [
      { name: 'dl', label: 'Download limit (KB/s)', type: 'number', value: hs.length === 1 ? k(t.dl_limit) : '', placeholder: 'Unlimited', min: 0 },
      { name: 'ul', label: 'Upload limit (KB/s)', type: 'number', value: hs.length === 1 ? k(t.up_limit) : '', placeholder: 'Unlimited', min: 0 },
      { name: 'ratio', label: 'Share ratio limit', type: 'number', value: hs.length === 1 && t.ratio_limit >= 0 ? t.ratio_limit : '', placeholder: 'Global setting', min: 0, hint: 'Leave empty to use the global setting.' },
    ]);
    if (!v) return;
    await run(api.act('setDownloadLimit', hs, { limit: v.dl ? Math.round(v.dl * 1024) : 0 }));
    await run(api.act('setUploadLimit', hs, { limit: v.ul ? Math.round(v.ul * 1024) : 0 }));
    const rl = v.ratio == null ? -2 : v.ratio;
    await run(api.act('setShareLimits', hs, { ratioLimit: rl, seedingTimeLimit: t?.seeding_time_limit ?? -2, inactiveSeedingTimeLimit: t?.inactive_seeding_time_limit ?? -2 })).catch(() => {});
    toast('Limits saved');
  },
  sequential: hs => run(api.act('toggleSequentialDownload', hs), 'Sequential download toggled'),
  firstlast: hs => run(api.act('toggleFirstLastPiecePrio', hs), 'First/last piece priority toggled'),
  autotmm: hs => run(api.act('setAutoManagement', hs, { enable: String(!T(hs)[0]?.auto_tmm) }), 'Automatic management toggled'),
  superseed: hs => run(api.act('setSuperSeeding', hs, { value: String(!T(hs)[0]?.super_seeding) }), 'Super seeding toggled'),
  queue: (hs, dir) => run(api.act({ up: 'increasePrio', down: 'decreasePrio', top: 'topPrio', bottom: 'bottomPrio' }[dir], hs)),
  async copy(hs, what) {
    const ts = T(hs);
    const txt = ts.map(t => what === 'magnet' ? t.magnet_uri : what === 'hash' ? t.hash : t.name).filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(txt); toast('Copied'); }
    catch {
      const ta = h(`<textarea class="inp" readonly style="min-height:120px"></textarea>`); ta.value = txt;
      dialog({ title: 'Copy', body: ta }); setTimeout(() => ta.select(), 100);
    }
  },
};
function savePathSuggestions() {
  const s = new Set();
  if (S.prefs?.save_path) s.add(S.prefs.save_path);
  for (const c of Object.values(S.categories)) if (c.savePath) s.add(c.savePath);
  for (const t of S.torrents.values()) if (t.save_path) s.add(t.save_path);
  return [...s].slice(0, 30);
}
function torrentMenu(hs, at) {
  const ts = T(hs); if (!ts.length) return;
  const one = ts.length === 1 ? ts[0] : null;
  const anyStopped = ts.some(isStopped);
  const queueing = S.server.queueing;
  menu([
    anyStopped ? { label: 'Start', icon: I.play.replace('class="i-play" ', ''), key: 'Space', run: () => actions.start(hs) } : { label: 'Stop', icon: I.pause, key: 'Space', run: () => actions.stop(hs) },
    { label: 'Force start', icon: I.bolt, run: () => actions.force(hs) },
    '-',
    { label: 'Category…', icon: I.cat, run: () => actions.category(hs) },
    { label: 'Tags…', icon: I.tag, run: () => actions.tags(hs) },
    { label: 'Move files…', icon: I.move, run: () => actions.location(hs) },
    { label: 'Rename…', icon: I.edit, run: () => actions.rename(hs), hidden: !one },
    { label: 'Speed limits…', icon: I.gauge, run: () => actions.limits(hs) },
    '-',
    { label: 'Sequential download', on: !!one?.seq_dl, icon: I.seq, run: () => actions.sequential(hs) },
    { label: 'First & last pieces first', on: !!one?.f_l_piece_prio, icon: I.seq, run: () => actions.firstlast(hs) },
    { label: 'Automatic management', on: !!one?.auto_tmm, icon: I.folder, run: () => actions.autotmm(hs) },
    { label: 'Super seeding', on: !!one?.super_seeding, icon: I.ul, run: () => actions.superseed(hs), hidden: !one || one.progress < 1 },
    { label: 'Recheck', icon: I.refresh, run: () => actions.recheck(hs) },
    { label: 'Reannounce', icon: I.radio, run: () => actions.reannounce(hs) },
    queueing ? '-' : null,
    { label: 'Move to top of queue', icon: I.top, run: () => actions.queue(hs, 'top'), hidden: !queueing },
    { label: 'Move up', icon: I.up, run: () => actions.queue(hs, 'up'), hidden: !queueing },
    { label: 'Move down', icon: I.down, run: () => actions.queue(hs, 'down'), hidden: !queueing },
    { label: 'Move to bottom', icon: I.bottom, run: () => actions.queue(hs, 'bottom'), hidden: !queueing },
    '-',
    { label: 'Copy magnet link', icon: I.link, run: () => actions.copy(hs, 'magnet') },
    { label: 'Copy name', icon: I.copy, run: () => actions.copy(hs, 'name') },
    { label: 'Copy hash', icon: I.copy, run: () => actions.copy(hs, 'hash') },
    '-',
    { label: 'Delete…', icon: I.trash, danger: true, key: 'Del', run: () => actions.remove(hs) },
  ].filter(Boolean), at, one ? one.name : `${ts.length} torrents`);
}

/* ================= categories / tags ================= */
async function newCategory() {
  const v = await form('New category', [
    { name: 'name', label: 'Name', autofocus: true, placeholder: 'movies' },
    { name: 'path', label: 'Save path (optional)', placeholder: 'Default', list: savePathSuggestions() },
  ], { submit: 'Create' });
  if (!v || !v.name) return null;
  await run(api.createCategory(v.name, v.path || ''), 'Category created');
  return v.name;
}
async function editCategory(name) {
  const v = await form('Edit category', [{ name: 'path', label: `Save path for “${name}”`, value: S.categories[name]?.savePath || '', autofocus: true, list: savePathSuggestions() }]);
  if (!v) return;
  await run(post('torrents/editCategory', { category: name, savePath: v.path }), 'Category updated');
}
async function newTag() {
  const v = await form('New tag', [{ name: 'tags', label: 'Tag name(s)', autofocus: true, placeholder: 'comma, separated' }], { submit: 'Create' });
  if (!v || !v.tags) return;
  await run(api.createTags(v.tags), 'Tag created');
}

/* ================= detail panel ================= */
const D = { props: null, files: null, trackers: null, peers: null, pieces: null, timer: null, hash: null, fetching: false, peersRid: 0 };
function openDetail(hash) {
  if (!S.torrents.has(hash)) return;
  const wasOpen = !!S.active;
  S.active = hash;
  if (D.hash !== hash) { Object.assign(D, { props: null, files: null, trackers: null, peers: null, pieces: null, hash, peersRid: 0 }); }
  $('#app').classList.add('has-detail');
  if (isPhone() && !wasOpen) history.pushState({ flux: 'detail' }, '');
  buildDetail();
  render();
  fetchDetail();
  clearInterval(D.timer);
  D.timer = setInterval(() => !document.hidden && fetchDetail(), Math.max(2000, S.interval));
}
function closeDetail(fromPop) {
  if (!S.active) return;
  S.active = null; D.hash = null;
  clearInterval(D.timer);
  $('#app').classList.remove('has-detail');
  if (!fromPop && history.state?.flux === 'detail') history.back();
  render();
}
window.addEventListener('popstate', () => { if (S.active) closeDetail(true); });

async function fetchDetail() {
  const hash = D.hash; if (!hash || D.fetching) return;
  D.fetching = true;
  try {
    const tab = S.dtab;
    const jobs = [api.props(hash).then(p => D.props = p), api.pieces(hash).then(p => D.pieces = p).catch(() => {})];
    if (tab === 'files') jobs.push(api.files(hash).then(f => D.files = f));
    if (tab === 'trackers') jobs.push(api.trackers(hash).then(f => D.trackers = f));
    if (tab === 'peers') jobs.push(api.peers(hash, 0).then(p => D.peers = p.peers || {}));
    await Promise.all(jobs);
    if (D.hash === hash) renderDetailLive(true);
  } catch (e) { if (e instanceof AuthError) showLogin(); }
  D.fetching = false;
}

function buildDetail() {
  const el = $('#detail');
  el.innerHTML = `
    <div class="d-head"><div class="t"><h2 id="d-name"></h2><div class="st" id="d-state"></div></div><button class="d-close" id="d-more" title="More">${I.more}</button><button class="d-close" id="d-close" title="Close (Esc)">${I.x}</button></div>
    <div class="d-big"><div class="p num" id="d-pct"></div><div class="side" id="d-side"></div></div>
    <div class="pieces"><canvas id="d-pieces" height="1"></canvas></div>
    <div class="d-actions" id="d-actions"></div>
    <div class="tabs" id="d-tabs">${['overview', 'files', 'trackers', 'peers'].map(k => `<button data-t="${k}" class="${S.dtab === k ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}<span class="badge" data-badge="${k}"></span></button>`).join('')}</div>
    <div class="d-body" id="d-body"></div>`;
  $('#d-close').onclick = () => closeDetail();
  $('#d-more').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); torrentMenu([D.hash], { x: r.left - 180, y: r.bottom + 6 }); };
  $('#d-tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.dtab = b.dataset.t; $$('#d-tabs button').forEach(x => x.classList.toggle('on', x === b)); $('#d-body').innerHTML = '<p class="muted">Loading…</p>'; $('#d-body').dataset.sig = ''; fetchDetail(); renderDetailLive(); };
  $('#d-actions').onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, hs = [D.hash];
    actions[a] && actions[a](hs);
  };
  $('#d-body').dataset.sig = '';
}

function renderDetailLive(full) {
  const t = S.torrents.get(S.active); if (!t || !$('#d-name')) return;
  const el = $('#detail');
  el.style.setProperty('--c', `var(--${({ dl: 'accent', stall: 'accent', seed: 'seed', done: 'stop', stop: 'stop', check: 'warn', queue: 'warn', err: 'err' })[cls(t)]})`);
  setText($('#d-name'), t.name);
  setText($('#d-state'), stateLabel(t) + (t.progress < 1 && !isStopped(t) && t.eta < 8640000 ? ' · ' + fmtDur(t.eta) + ' left' : ''));
  const pc = t.progress >= 1 ? '100' : (Math.floor(t.progress * 1000) / 10).toFixed(1);
  const pHtml = `${pc}<small>%</small>`; if ($('#d-pct').innerHTML !== pHtml) $('#d-pct').innerHTML = pHtml;
  const side = `<span>${fmtSize(t.completed ?? t.downloaded)} of ${fmtSize(t.size)}</span><span class="a">↓ ${fmtSpeed(t.dlspeed)}</span><span class="s">↑ ${fmtSpeed(t.upspeed)}</span>`;
  if ($('#d-side').innerHTML !== side) $('#d-side').innerHTML = side;
  const stopped = isStopped(t);
  const acts = `<button class="ibtn primary" data-a="toggle">${stopped ? I.play.replace('class="i-play" ', '') + 'Start' : I.pause + 'Stop'}</button>
    <button class="ibtn" data-a="category">${I.cat}${esc(t.category || 'Category')}</button>
    <button class="ibtn" data-a="tags">${I.tag}Tags</button>
    <button class="ibtn" data-a="location">${I.move}Move</button>
    <button class="ibtn" data-a="remove" style="color:var(--err)">${I.trash}</button>`;
  const ad = $('#d-actions'); if (ad.dataset.sig !== acts) { ad.dataset.sig = acts; ad.innerHTML = acts; }
  drawPieces();
  const body = $('#d-body');
  let html = '';
  if (S.dtab === 'overview') html = overviewHtml(t, D.props);
  else if (S.dtab === 'files') html = D.files ? filesHtml(D.files) : '';
  else if (S.dtab === 'trackers') html = D.trackers ? trackersHtml(D.trackers) : '';
  else if (S.dtab === 'peers') html = D.peers ? peersHtml(D.peers) : '';
  if (html && body.dataset.sig !== html) {
    // preserve focus inside selects (files tab)
    if (document.activeElement && body.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
    body.dataset.sig = html; body.innerHTML = html;
  }
  if (D.files) setText($('[data-badge="files"]'), String(D.files.length));
  if (D.trackers) setText($('[data-badge="trackers"]'), String(D.trackers.filter(x => !x.url.startsWith('** [')).length));
  if (D.peers) setText($('[data-badge="peers"]'), String(Object.keys(D.peers).length));
}
function drawPieces() {
  const c = $('#d-pieces'); if (!c) return;
  const p = D.pieces;
  const t = S.torrents.get(S.active);
  const cs = getComputedStyle(document.documentElement);
  const W = 600; if (c.width !== W) c.width = W;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, 1);
  const acc = cs.getPropertyValue('--accent').trim(), warn = cs.getPropertyValue('--warn').trim();
  if (!p || !p.length) { g.fillStyle = acc; g.fillRect(0, 0, W * (t?.progress || 0), 1); return; }
  const per = p.length / W;
  for (let x = 0; x < W; x++) {
    const a = Math.floor(x * per), b = Math.max(a + 1, Math.floor((x + 1) * per));
    let have = 0, dl = 0;
    for (let i = a; i < b; i++) { if (p[i] === 2) have++; else if (p[i] === 1) dl++; }
    const n = b - a;
    if (have) { g.globalAlpha = 0.35 + 0.65 * (have / n); g.fillStyle = acc; g.fillRect(x, 0, 1, 1); }
    else if (dl) { g.globalAlpha = 1; g.fillStyle = warn; g.fillRect(x, 0, 1, 1); }
  }
  g.globalAlpha = 1;
}
function kv(rows) { return '<dl class="kv">' + rows.filter(r => r && r[1] != null && r[1] !== '').map(([k, v, txt]) => `<dt>${esc(k)}</dt><dd class="${txt ? 'txt' : ''}">${v}</dd>`).join('') + '</dl>'; }
function overviewHtml(t, p) {
  p = p || {};
  const lim = x => x > 0 ? fmtSpeed(x) : '∞';
  return `<div class="kv-sec">Transfer</div>` + kv([
    ['Downloaded', esc(fmtSize(p.total_downloaded ?? t.downloaded)) + (p.total_downloaded_session != null ? ` <span class="muted">(${esc(fmtSize(p.total_downloaded_session))} session)</span>` : '')],
    ['Uploaded', esc(fmtSize(p.total_uploaded ?? t.uploaded)) + (p.total_uploaded_session != null ? ` <span class="muted">(${esc(fmtSize(p.total_uploaded_session))} session)</span>` : '')],
    ['Ratio', esc(fmtRatio(p.share_ratio ?? t.ratio))],
    ['Wasted', p.total_wasted != null ? esc(fmtSize(p.total_wasted)) : null],
    ['Seeds', `${t.num_seeds} <span class="muted">of ${t.num_complete}</span>`],
    ['Peers', `${t.num_leechs} <span class="muted">of ${t.num_incomplete}</span>`],
    ['Connections', p.nb_connections != null ? `${p.nb_connections} <span class="muted">/ ${p.nb_connections_limit ?? '∞'}</span>` : null],
    ['Availability', t.availability >= 0 ? t.availability.toFixed(2) : null],
    ['Avg speed', p.dl_speed_avg != null ? `↓ ${esc(fmtSpeed(p.dl_speed_avg))} · ↑ ${esc(fmtSpeed(p.up_speed_avg))}` : null],
    ['Limits', `↓ ${lim(t.dl_limit)} · ↑ ${lim(t.up_limit)}`],
    ['Active time', esc(fmtDur(p.time_elapsed ?? t.time_active))],
    ['Seeding time', p.seeding_time != null ? esc(fmtDur(p.seeding_time)) : null],
    ['Next announce', p.reannounce != null ? esc(fmtDur(p.reannounce)) : null],
  ]) + `<div class="kv-sec">Torrent</div>` + kv([
    ['Size', esc(fmtSize(t.size)) + (t.total_size && t.total_size !== t.size ? ` <span class="muted">of ${esc(fmtSize(t.total_size))}</span>` : '')],
    ['Pieces', p.pieces_num != null ? `${p.pieces_have} / ${p.pieces_num} × ${esc(fmtSize(p.piece_size))}` : null],
    ['Save path', esc(p.save_path ?? t.save_path), true],
    ['Category', esc(t.category || '—'), true],
    ['Tags', esc(t.tags || '—'), true],
    ['Added', esc(fmtDate(t.added_on))],
    ['Completed', t.completion_on > 0 ? esc(fmtDate(t.completion_on)) : null],
    ['Last activity', esc(fmtAgo(t.last_activity))],
    ['Created', p.creation_date > 0 ? esc(fmtDate(p.creation_date)) + (p.created_by ? ` <span class="muted">by ${esc(p.created_by)}</span>` : '') : null],
    ['Comment', p.comment ? linkify(p.comment) : null, true],
    ['Hash', `<span style="font-size:11px">${esc(t.infohash_v1 || t.hash)}</span>`],
    ['Tracker', t.tracker ? esc(trackerHost(t.tracker)) : '—'],
    ['Flags', [t.seq_dl && 'sequential', t.f_l_piece_prio && 'first/last', t.auto_tmm && 'auto-managed', t.force_start && 'forced', t.super_seeding && 'super-seed', t.private && 'private'].filter(Boolean).join(', ') || null, true],
  ]);
}
function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'); }
const PRIO = [[0, 'Skip'], [1, 'Normal'], [6, 'High'], [7, 'Max']];
function filesHtml(files) {
  if (!files.length) return '<p class="muted">No files yet (metadata not fetched).</p>';
  const tools = `<div class="files-tools"><span class="muted" style="flex:1;font-size:12px">${files.length} file${files.length > 1 ? 's' : ''}</span>
    <button class="ibtn" data-fall="1">Download all</button><button class="ibtn" data-fall="0">Skip all</button></div>`;
  const sorted = files.map((f, i) => ({ ...f, index: f.index ?? i })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return tools + sorted.map(f => {
    const parts = f.name.split('/'); const fn = parts.pop(); const dir = parts.length ? parts.join('/') + '/' : '';
    const pr = f.priority === 0 ? 0 : f.priority >= 7 ? 7 : f.priority >= 6 ? 6 : 1;
    return `<div class="file${f.priority === 0 ? ' skip' : ''}"><div class="fn"><span class="dir">${esc(dir)}</span>${esc(fn)}</div>
      <select data-fid="${f.index}" aria-label="Priority">${PRIO.map(([v, l]) => `<option value="${v}" ${v === pr ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div class="fm"><span>${esc(fmtSize(f.size))}</span><span class="bar"><i style="width:${(f.progress * 100).toFixed(1)}%"></i></span><span>${(f.progress * 100).toFixed(f.progress < 1 ? 1 : 0)}%</span></div></div>`;
  }).join('');
}
const TRK_STATUS = { 0: ['Disabled', ''], 1: ['Not contacted', ''], 2: ['Working', 'ok'], 3: ['Updating', ''], 4: ['Not working', 'bad'] };
function trackersHtml(list) {
  const real = list.filter(x => !x.url.startsWith('** ['));
  const meta = list.filter(x => x.url.startsWith('** ['));
  return `<div class="files-tools"><span class="muted" style="flex:1;font-size:12px">${meta.map(m => `${esc(m.url.replace(/\*\*/g, '').trim())}: ${m.num_peers >= 0 ? m.num_peers : '–'}`).join(' · ')}</span><button class="ibtn" data-addtrk>${I.plus}Add</button></div>`
    + (real.length ? real.map(x => {
      const [lbl, c] = TRK_STATUS[x.status] || ['?', ''];
      return `<div class="trk"><div class="u">${esc(x.url)}</div><span class="badge ${c}">${lbl}</span>
        <div class="m">tier ${x.tier} · ${x.num_seeds >= 0 ? x.num_seeds : '–'} seeds · ${x.num_leeches >= 0 ? x.num_leeches : '–'} leech · ${x.num_downloaded >= 0 ? x.num_downloaded : '–'} done${x.msg ? ' · ' + esc(x.msg) : ''}</div>
        <button class="rm" data-rmtrk="${esc(x.url)}" title="Remove">${I.trash}</button></div>`;
    }).join('') : '<p class="muted">No trackers.</p>');
}
function peersHtml(peers) {
  const arr = Object.entries(peers).map(([k, p]) => ({ k, ...p })).sort((a, b) => (b.dl_speed + b.up_speed) - (a.dl_speed + a.up_speed) || b.progress - a.progress);
  if (!arr.length) return '<p class="muted">No connected peers.</p>';
  return arr.map(p => `<div class="peer"><span class="flag" title="${esc(p.country || '')}">${flag(p.country_code)}</span>
    <span class="ip">${esc(p.ip || p.k)}${p.port ? '<span class="muted">:' + p.port + '</span>' : ''}</span>
    <span class="sp">${p.dl_speed ? `<div class="a">↓ ${esc(fmtSpeed(p.dl_speed))}</div>` : ''}${p.up_speed ? `<div class="s">↑ ${esc(fmtSpeed(p.up_speed))}</div>` : ''}${!p.dl_speed && !p.up_speed ? '<span class="muted">idle</span>' : ''}</span>
    <span class="cl">${esc(p.client || '?')} · ${(p.progress * 100).toFixed(0)}% · ${esc(p.connection || '')} ${esc(p.flags || '')}</span></div>`).join('');
}
function onDetailBody(e) {
  const fall = e.target.closest('[data-fall]');
  if (fall && D.files) {
    const ids = D.files.map((f, i) => f.index ?? i);
    run(api.filePrio(D.hash, ids, fall.dataset.fall === '1' ? 1 : 0)).then(fetchDetail);
    return;
  }
  const add = e.target.closest('[data-addtrk]');
  if (add) {
    form('Add trackers', [{ name: 'urls', label: 'Tracker URLs (one per line)', type: 'textarea', autofocus: true }], { submit: 'Add' })
      .then(v => v && v.urls.trim() && run(api.addTrackers(D.hash, v.urls.trim()), 'Trackers added').then(fetchDetail));
    return;
  }
  const rm = e.target.closest('[data-rmtrk]');
  if (rm) run(api.removeTrackers(D.hash, [rm.dataset.rmtrk]), 'Tracker removed').then(fetchDetail);
}

/* ================= add torrent ================= */
let pendingFiles = [];
async function addDialog({ urls = '', files = [] } = {}) {
  pendingFiles = [...files];
  if (!S.prefs) S.prefs = await api.prefs().catch(() => ({}));
  const cats = Object.keys(S.categories).sort();
  const last = store.get('addDefaults', {});
  const body = h(`<div>
    <div class="field"><label for="a-urls">Magnet links or URLs</label><textarea class="inp" id="a-urls" placeholder="magnet:?xt=urn:btih:…  (one per line)" autofocus></textarea></div>
    <div class="field"><div class="dropzone" id="a-drop"><b>Choose .torrent files</b> or drop them here</div><div class="filelist" id="a-files"></div></div>
    <div class="row2">
      <div class="field"><label for="a-cat">Category</label><select class="inp" id="a-cat"><option value="">— None —</option>${cats.map(c => `<option ${c === last.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="field"><label for="a-tags">Tags</label><input class="inp" id="a-tags" placeholder="comma, separated" list="a-tags-l" autocapitalize="off"><datalist id="a-tags-l">${S.tags.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
    </div>
    <div class="field"><label for="a-path">Save to</label><input class="inp" id="a-path" placeholder="${esc(S.prefs.save_path || 'Default location')}" list="a-path-l" autocapitalize="off" spellcheck="false"><datalist id="a-path-l">${savePathSuggestions().map(p => `<option value="${esc(p)}">`).join('')}</datalist><div class="hint">Leave empty to use the category or default path.</div></div>
    <label class="check"><input type="checkbox" id="a-start" ${last.stopped ? '' : 'checked'}><span class="switch"></span><span class="txt">Start immediately</span></label>
    <label class="check"><input type="checkbox" id="a-seq" ${last.seq ? 'checked' : ''}><span class="switch"></span><span class="txt">Sequential download<small>Download pieces in order, handy for streaming.</small></span></label>
    <label class="check"><input type="checkbox" id="a-fl" ${last.fl ? 'checked' : ''}><span class="switch"></span><span class="txt">First & last pieces first</span></label>
    <label class="check"><input type="checkbox" id="a-skip"><span class="switch"></span><span class="txt">Skip hash check</span></label>
  </div>`);
  $('#a-urls', body).value = urls;
  const drawFiles = () => { $('#a-files', body).innerHTML = pendingFiles.map((f, i) => `<div>${I.folder}<span>${esc(f.name)}</span><button data-rm="${i}">${I.x}</button></div>`).join(''); };
  drawFiles();
  $('#a-files', body).onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { pendingFiles.splice(+b.dataset.rm, 1); drawFiles(); } };
  const dz = $('#a-drop', body), fin = $('#file-in');
  dz.onclick = () => {
    fin.value = '';
    fin.onchange = () => {
      const files = [...fin.files], torrents = files.filter(f => /\.torrent$/i.test(f.name));
      if (torrents.length !== files.length) toast('Only .torrent files can be added', true);
      pendingFiles.push(...torrents);
      drawFiles();
    };
    fin.click();
  };
  dz.ondragover = e => { e.preventDefault(); e.stopPropagation(); dz.classList.add('over'); };
  dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = e => { e.preventDefault(); e.stopPropagation(); dz.classList.remove('over'); pendingFiles.push(...[...e.dataTransfer.files].filter(f => /\.torrent$/i.test(f.name))); drawFiles(); hideDrop(); };
  dialog({
    title: 'Add torrents', body, actions: [{ label: 'Cancel' }, {
      label: 'Add', kind: 'primary', onClick: async () => {
        const u = $('#a-urls', body).value.trim();
        if (!u && !pendingFiles.length) { toast('Add a magnet link or a .torrent file first', true); return false; }
        const fd = new FormData();
        if (u) fd.append('urls', u);
        for (const f of pendingFiles) fd.append('torrents', f, f.name);
        const cat = $('#a-cat', body).value, tags = $('#a-tags', body).value.trim(), path = $('#a-path', body).value.trim();
        const start = $('#a-start', body).checked, seq = $('#a-seq', body).checked, fl = $('#a-fl', body).checked;
        if (cat) fd.append('category', cat);
        if (tags) fd.append('tags', tags);
        if (path) { fd.append('savepath', path); fd.append('autoTMM', 'false'); }
        fd.append('paused', String(!start)); fd.append('stopped', String(!start));
        if (seq) fd.append('sequentialDownload', 'true');
        if (fl) fd.append('firstLastPiecePrio', 'true');
        if ($('#a-skip', body).checked) fd.append('skip_checking', 'true');
        store.set('addDefaults', { category: cat, stopped: !start, seq, fl });
        const r = await run(api.add(fd));
        // Older qBittorrent versions return Ok./Fails.; 5.2+ returns JSON counts.
        // A successful JSON response contains "failure_count": 0, not a rejection.
        if (typeof r === 'string' && /^Fails\.?$/i.test(r.trim())) { toast('qBittorrent rejected it (duplicate or invalid?)', true); return false; }
        const n = (u ? u.split(/\n+/).filter(Boolean).length : 0) + pendingFiles.length;
        const structured = r && typeof r === 'object';
        const added = structured ? (r.success_count || 0) : n;
        const pending = structured ? (r.pending_count || 0) : 0;
        const failed = structured ? (r.failure_count || 0) : 0;
        if (!added && !pending) { toast('qBittorrent rejected it (duplicate or invalid?)', true); return false; }
        const summary = [];
        if (added) summary.push(added === 1 ? 'Torrent added' : `${added} torrents added`);
        if (pending) summary.push(`${pending} ${pending === 1 ? 'torrent' : 'torrents'} pending`);
        if (failed) summary.push(`${failed} failed (duplicate or invalid?)`);
        toast(summary.join(' · '), failed > 0);
        pendingFiles = [];
      },
    }],
  });
}

/* drag & drop + paste */
let dragDepth = 0;
const hideDrop = () => { dragDepth = 0; $('#dropover').classList.remove('show'); };
window.addEventListener('dragenter', e => { if (!e.dataTransfer?.types?.includes('Files') || $('.dialog')) return; e.preventDefault(); dragDepth++; $('#dropover').classList.add('show'); });
window.addEventListener('dragleave', e => { if (!$('#dropover').classList.contains('show')) return; if (--dragDepth <= 0) hideDrop(); });
window.addEventListener('dragover', e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
window.addEventListener('drop', e => {
  if (!e.dataTransfer?.files?.length || $('.dialog')) return;
  e.preventDefault(); hideDrop();
  const files = [...e.dataTransfer.files].filter(f => /\.torrent$/i.test(f.name));
  if (files.length) addDialog({ files }); else toast('Only .torrent files can be dropped', true);
});
window.addEventListener('paste', e => {
  if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName) || $('.dialog')) return;
  const txt = e.clipboardData?.getData('text') || '';
  if (/^(magnet:|https?:\/\/.*\.torrent|[a-f0-9]{40}$)/im.test(txt.trim())) { e.preventDefault(); addDialog({ urls: txt.trim() }); }
});

/* ================= settings ================= */
async function settingsDialog() {
  let prefs = {};
  try { prefs = S.prefs = await api.prefs(); } catch (e) { if (e instanceof AuthError) return showLogin(); }
  const k = x => (x > 0 ? Math.round(x / 1024) : '');
  const has = key => key in prefs;
  const sec = t => `<div class="set-sec">${t}</div>`;
  const chk = (key, label, hint) => has(key) ? `<label class="check"><input type="checkbox" data-p="${key}" ${prefs[key] ? 'checked' : ''}><span class="switch"></span><span class="txt">${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}</span></label>` : '';
  const num = (key, label, opt = {}) => has(key) ? `<div class="field"><label>${esc(label)}</label><input class="inp" type="number" data-p="${key}" data-kb="${opt.kb ? 1 : ''}" value="${opt.kb ? k(prefs[key]) : prefs[key] < 0 && opt.neg ? '' : prefs[key]}" placeholder="${esc(opt.ph || '')}" min="${opt.min ?? 0}" step="any"></div>` : '';
  const txt = (key, label) => has(key) ? `<div class="field"><label>${esc(label)}</label><input class="inp" data-p="${key}" value="${esc(prefs[key])}" autocapitalize="off" spellcheck="false"></div>` : '';
  const area = (key, label, hint, ph) => has(key) ? `<div class="field"><label>${esc(label)}</label><textarea class="inp" data-p="${key}" placeholder="${esc(ph || '')}" spellcheck="false">${esc(prefs[key])}</textarea>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>` : '';
  const txtH = (key, label, hint, ph) => has(key) ? `<div class="field"><label>${esc(label)}</label><input class="inp" data-p="${key}" value="${esc(prefs[key])}" placeholder="${esc(ph || '')}" autocapitalize="off" spellcheck="false">${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>` : '';
  const pad = n => String(n ?? 0).padStart(2, '0');
  const timeF = (which, label) => has(`schedule_${which}_hour`) ? `<div class="field"><label>${esc(label)}</label><input class="inp" type="time" data-time="${which}" value="${pad(prefs[`schedule_${which}_hour`])}:${pad(prefs[`schedule_${which}_min`])}"></div>` : '';
  const DAYS = [[0, 'Every day'], [1, 'Weekdays'], [2, 'Weekends'], [3, 'Monday'], [4, 'Tuesday'], [5, 'Wednesday'], [6, 'Thursday'], [7, 'Friday'], [8, 'Saturday'], [9, 'Sunday']];
  const sel = (key, label, opts, hint) => has(key) ? `<div class="field"><label>${esc(label)}</label><select class="inp" data-p="${key}">${opts.map(([v, l]) => `<option value="${v}" ${prefs[key] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>` : '';
  const accents = { lime: '#c8ff2e', orange: '#ff6a1a', blue: '#3d7bff', pink: '#ff3d9a', violet: '#a46bff' };
  const startPausedKey = has('add_stopped_enabled') ? 'add_stopped_enabled' : 'start_paused_enabled';
  const body = h(`<div>
    ${sec('Appearance')}
    <div class="field"><div class="lbl">Theme</div><div class="seg" id="s-theme"><button data-v="dark">Dark</button><button data-v="light">Light</button></div></div>
    <div class="field"><div class="lbl">Accent</div><div class="swatches" id="s-accent">${Object.entries(accents).map(([n, c]) => `<button data-v="${n}" style="background:${c}" title="${n}"></button>`).join('')}</div></div>
    <div class="field"><div class="lbl">List density</div><div class="seg" id="s-density"><button data-v="cozy">Cards</button><button data-v="compact">Compact</button></div></div>
    <div class="field"><div class="lbl">Refresh every</div><div class="seg" id="s-interval">${[[1000, '1s'], [1500, '1.5s'], [3000, '3s'], [5000, '5s']].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>

    ${sec('Speed')}
    <div class="row2">${num('dl_limit', 'Download limit (KB/s)', { kb: 1, ph: 'Unlimited' })}${num('up_limit', 'Upload limit (KB/s)', { kb: 1, ph: 'Unlimited' })}</div>
    <div class="row2">${num('alt_dl_limit', 'Turtle download (KB/s)', { kb: 1, ph: 'Unlimited' })}${num('alt_up_limit', 'Turtle upload (KB/s)', { kb: 1, ph: 'Unlimited' })}</div>
    ${chk('scheduler_enabled', 'Schedule turtle mode', 'Turn on turtle mode automatically during the window below.')}
    <div class="row2">${timeF('from', 'From')}${timeF('to', 'To')}</div>
    ${sel('scheduler_days', 'Days', DAYS)}

    ${sec('Downloads')}
    ${txt('save_path', 'Default save path')}
    ${chk('temp_path_enabled', 'Keep incomplete torrents elsewhere')}
    ${txt('temp_path', 'Incomplete path')}
    ${chk(startPausedKey, 'Add torrents stopped')}
    ${chk('auto_tmm_enabled', 'Automatic torrent management by default')}
    ${chk('preallocate_all', 'Pre-allocate disk space')}
    ${chk('incomplete_files_ext', 'Append .!qB to incomplete files')}

    ${sec('Queue & seeding')}
    ${chk('queueing_enabled', 'Torrent queueing')}
    <div class="row2">${num('max_active_downloads', 'Max active downloads', { min: -1 })}${num('max_active_uploads', 'Max active uploads', { min: -1 })}</div>
    ${num('max_active_torrents', 'Max active torrents', { min: -1 })}
    ${chk('dont_count_slow_torrents', 'Ignore slow torrents in these limits')}
    ${chk('max_ratio_enabled', 'Stop seeding at ratio')}
    ${num('max_ratio', 'Ratio limit')}

    ${sec('Connection')}
    <div class="row2">${num('listen_port', 'Listening port', { min: 0 })}${num('max_connec', 'Global max connections', { min: -1 })}</div>
    ${chk('upnp', 'UPnP / NAT-PMP port forwarding')}
    ${chk('dht', 'DHT (decentralized network)')}
    ${chk('pex', 'Peer exchange (PeX)')}
    ${chk('lsd', 'Local peer discovery')}
    ${has('encryption') ? `<div class="field"><label>Encryption</label><select class="inp" data-p="encryption">${[[0, 'Prefer encryption'], [1, 'Require encryption'], [2, 'Disable encryption']].map(([v, l]) => `<option value="${v}" ${prefs.encryption === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}

    ${sec('Web UI')}
    ${chk('alternative_webui_enabled', 'Use this alternative Web UI', 'Turn off to go back to the stock qBittorrent interface. Reload after saving.')}
    ${txtH('alternative_webui_path', 'Alternative Web UI folder')}
    <div class="hint" style="margin:6px 0 12px;color:var(--warn)">Careful: wrong address, port, HTTPS or login settings can lock you out of the Web UI until you fix qBittorrent.conf.</div>
    <div class="row2">${txtH('web_ui_address', 'Listen address', '', '* (all interfaces)')}${num('web_ui_port', 'Port', { min: 1 })}</div>
    ${chk('web_ui_upnp', 'Forward the Web UI port with UPnP')}
    ${chk('use_https', 'Use HTTPS instead of HTTP')}
    ${txtH('web_ui_https_cert_path', 'Certificate file', 'Path on the qBittorrent machine.', '/config/ssl/cert.pem')}
    ${txtH('web_ui_https_key_path', 'Key file', '', '/config/ssl/key.pem')}

    <div class="set-sec">Web UI login</div>
    ${txtH('web_ui_username', 'Username')}
    ${has('web_ui_username') ? `<div class="field"><label>New password</label><input class="inp" type="password" id="s-pass" placeholder="Leave empty to keep the current one" autocomplete="new-password"><div class="hint">qBittorrent requires at least 6 characters.</div></div>` : ''}
    ${chk('bypass_local_auth', 'Skip login for clients on localhost')}
    ${chk('bypass_auth_subnet_whitelist_enabled', 'Skip login for clients in these networks')}
    ${area('bypass_auth_subnet_whitelist', 'Allowed networks', 'One per line, e.g. 192.168.1.0/24', '192.168.1.0/24')}
    <div class="row2">${num('web_ui_max_auth_fail_count', 'Ban after failed logins', { min: 0 })}${num('web_ui_ban_duration', 'Ban duration (seconds)', { min: 0 })}</div>
    ${num('web_ui_session_timeout', 'Session timeout (seconds)', { min: 0 })}

    <div class="set-sec">Web UI security</div>
    ${chk('web_ui_clickjacking_protection_enabled', 'Clickjacking protection')}
    ${chk('web_ui_csrf_protection_enabled', 'CSRF protection')}
    ${chk('web_ui_secure_cookie_enabled', 'Secure cookie (HTTPS only)')}
    ${chk('web_ui_host_header_validation_enabled', 'Host header validation')}
    ${txtH('web_ui_domain_list', 'Server domains', 'Separate with ; — use * to allow any.', '*')}
    ${chk('web_ui_reverse_proxy_enabled', 'Behind a reverse proxy')}
    ${txtH('web_ui_reverse_proxies_list', 'Trusted proxies', 'IP addresses, separated with ;')}
    ${chk('web_ui_use_custom_http_headers_enabled', 'Add custom HTTP headers')}
    ${area('web_ui_custom_http_headers', 'Custom headers', 'One per line: Header: value')}
    <div class="field"><div class="hint num">qBittorrent ${esc(S.version)} · Web API ${esc(S.webapi)} · Flux 1.0${DEMO ? ' · demo mode' : ''}</div></div>
    <button class="ibtn" id="s-logout" style="width:100%">${I.logout}Sign out</button>
  </div>`);
  const segBind = (id, cur, fn) => { const el = $(id, body); const upd = v => $$('button', el).forEach(b => b.classList.toggle('on', b.dataset.v === String(v))); upd(cur); el.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; fn(b.dataset.v); upd(b.dataset.v); }; };
  segBind('#s-theme', S.theme, v => { S.theme = v; store.set('theme', v); applyTheme(); });
  segBind('#s-accent', S.accent, v => { S.accent = v; store.set('accent', v); applyTheme(); });
  segBind('#s-density', S.density, v => { S.density = v; store.set('density', v); render(); });
  segBind('#s-interval', S.interval, v => { S.interval = +v; store.set('interval', +v); poll.soon(); });
  $('#s-logout', body).onclick = async () => { try { await api.logout(); } catch {} location.reload(); };
  dialog({
    title: 'Settings', body, wide: true, actions: [{ label: 'Close' }, {
      label: 'Save', kind: 'primary', onClick: async () => {
        const out = {};
        for (const inp of $$('[data-p]', body)) {
          const key = inp.dataset.p;
          let v;
          if (inp.type === 'checkbox') v = inp.checked;
          else if (inp.type === 'number') { v = inp.value === '' ? (inp.dataset.kb ? 0 : -1) : Number(inp.value); if (inp.dataset.kb) v = Math.round(v * 1024); }
          else if (inp.tagName === 'SELECT') v = Number(inp.value);
          else v = inp.value;
          if (v !== prefs[key]) out[key] = v;
        }
        for (const inp of $$('[data-time]', body)) {
          const w = inp.dataset.time, [hh, mm] = (inp.value || '0:0').split(':').map(Number);
          if (hh !== prefs[`schedule_${w}_hour`]) out[`schedule_${w}_hour`] = hh;
          if (mm !== prefs[`schedule_${w}_min`]) out[`schedule_${w}_min`] = mm;
        }
        const pass = $('#s-pass', body)?.value;
        if (pass) { if (pass.length < 6) { toast('Password must be at least 6 characters', true); return false; } out.web_ui_password = pass; }
        if (out[startPausedKey] != null) { out.start_paused_enabled = out[startPausedKey]; out.add_stopped_enabled = out[startPausedKey]; }
        if (!Object.keys(out).length) return;
        await run(api.setPrefs(out), 'Settings saved');
        if (out.alternative_webui_enabled === false || 'alternative_webui_path' in out) setTimeout(() => location.reload(), 800);
        else if (['web_ui_port', 'use_https', 'web_ui_address'].some(k => k in out)) {
          const url = `${(out.use_https ?? prefs.use_https) ? 'https' : 'http'}://${location.hostname}:${out.web_ui_port ?? prefs.web_ui_port}/`;
          dialog({ title: 'Web UI moved', body: `<p>qBittorrent now serves the Web UI at <b class="num">${esc(url)}</b> (if the listen address still allows this host).</p>`, actions: [{ label: 'Stay' }, { label: 'Open new address', kind: 'primary', onClick: () => { location.href = url; } }] });
        }
      },
    }],
  });
}
function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.dataset.accent = S.accent;
  $('meta[name="theme-color"]').content = S.theme === 'light' ? '#f4f3ee' : '#0a0a0b';
  drawSpark(); drawPieces();
}

function shortcutsDialog() {
  const rowsK = [['/', 'Search'], ['N', 'Add torrent'], ['J / K', 'Move through list'], ['Enter', 'Open details'], ['Space', 'Start / stop'], ['X', 'Select'], ['Shift+click', 'Select range'], ['⌘/Ctrl+A', 'Select all visible'], ['Del', 'Delete'], ['D', 'Toggle density'], ['T', 'Toggle turtle mode'], [',', 'Settings'], ['Esc', 'Close / clear']];
  dialog({ title: 'Keyboard', body: kv(rowsK.map(([k, v]) => [v, `<kbd style="font:12px var(--mono);border:1px solid var(--line-2);border-radius:6px;padding:2px 7px">${esc(k)}</kbd>`])) });
}

function filtersSheet() {
  const body = h(`<div class="filters" id="filter-sheet-body" style="padding:0">${$('#filters').innerHTML}</div>`);
  body.addEventListener('click', onFilterClick);
  body.addEventListener('contextmenu', onFilterContext);
  dialog({ title: 'Filters', body });
}

/* ================= login & boot ================= */
function showLogin() {
  poll.stop();
  $('#boot').classList.add('hidden');
  $('#login').classList.remove('hidden');
  setTimeout(() => $('#lu').focus(), 50);
}
$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#login-err'); err.textContent = '';
  try {
    const r = await api.login($('#lu').value, $('#lp').value);
    if (/fail/i.test(r)) { err.textContent = 'Wrong username or password.'; return; }
    $('#login').classList.add('hidden');
    boot();
  } catch (ex) {
    err.textContent = ex instanceof AuthError ? 'Too many failed attempts — your IP is temporarily banned.' : 'Could not reach qBittorrent.';
  }
});

async function boot() {
  try {
    S.version = await api.version();
    S.webapi = await api.webapi().catch(() => '2.0');
    if (!verGte(S.webapi, '2.11.0')) { api.stopName = 'pause'; api.startName = 'resume'; }
  } catch (e) {
    if (e instanceof AuthError) return showLogin();
    $('#boot').classList.add('hidden');
    toast('Cannot reach the qBittorrent API.', true);
    return;
  }
  $('#boot').style.opacity = '0'; setTimeout(() => $('#boot').classList.add('hidden'), 300);
  S.rid = 0;
  poll.start();
  api.prefs().then(p => S.prefs = p).catch(() => {});
}

/* ================= events ================= */
function bind() {
  configureFilePicker();
  applyTheme();
  const sortSel = $('#sort');
  sortSel.innerHTML = SORTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  sortSel.value = S.sort.key;
  sortSel.onchange = () => { S.sort.key = sortSel.value; S.sort.dir = ['name', 'eta', 'priority', 'state'].includes(sortSel.value) ? 1 : -1; store.set('sort', S.sort); render(); };
  $('#sortdir').onclick = () => { S.sort.dir *= -1; store.set('sort', S.sort); render(); };
  $('#q').addEventListener('input', debounce(e => { S.q = e.target.value.trim(); render(); }, 80));
  $('#filters').addEventListener('click', onFilterClick);
  $('#filters').addEventListener('contextmenu', onFilterContext);
  $('#chips').addEventListener('click', onFilterClick);
  $('#add-btn').onclick = () => addDialog();
  $('#settings-btn').onclick = settingsDialog;
  $('#help-btn').onclick = shortcutsDialog;
  $('#theme-btn').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; store.set('theme', S.theme); applyTheme(); };
  $('#density-btn').onclick = () => { S.density = S.density === 'compact' ? 'cozy' : 'compact'; store.set('density', S.density); render(); };
  const toggleSelecting = () => { if (S.selecting || S.selected.size) clearSelection(); else { S.selecting = true; render(); } };
  $('#mselect-btn').onclick = toggleSelecting;
    $('#alt-btn').onclick = () => run(api.toggleAlt(), S.server.use_alt_speed_limits ? 'Turtle mode off' : 'Turtle mode on');
  $('#tabbar').onclick = e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    const t = b.dataset.tab;
    if (t === 'add') addDialog();
    else if (t === 'filters') filtersSheet();
    else if (t === 'alt') $('#alt-btn').click();
    else if (t === 'settings') settingsDialog();
    else if (t === 'list') { $('#list').scrollTo({ top: 0, behavior: 'smooth' }); }
  };
  $('#bulkbar').onclick = e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    const hs = selHashes(), a = b.dataset.b;
    if (a === 'clear') clearSelection();
    else if (a === 'all') { S.visible.forEach(t => S.selected.add(t.hash)); $('#bulkbar').dataset.n = ''; render(); }
    else if (a === 'more') { const r = b.getBoundingClientRect(); torrentMenu(hs, { x: r.left, y: r.top - 420 }); }
    else if (a === 'delete') actions.remove(hs).then(() => { if (!selHashes().length) clearSelection(); });
    else actions[a](hs);
  };
  $('#detail').addEventListener('click', e => { if (e.target.closest('#d-body')) onDetailBody(e); });
  $('#detail').addEventListener('change', e => {
    const s = e.target.closest('[data-fid]'); if (!s) return;
    run(api.filePrio(D.hash, [s.dataset.fid], s.value)).then(() => { s.blur(); fetchDetail(); });
  });

  // list interactions
  const list = $('#list');
  let lp = null, lpFired = false;
  list.addEventListener('click', e => {
    if (lpFired) { lpFired = false; return; }
    const row = e.target.closest('.row'); if (!row) return;
    const hash = row.dataset.hash;
    if (e.target.closest('.toggle')) { actions.toggle([hash]); return; }
    if (e.target.closest('.sel') || e.metaKey || e.ctrlKey || e.shiftKey || (S.selecting || S.selected.size) && isPhone() || S.selecting) { toggleSelect(hash, e.shiftKey); return; }
    if (S.selected.size) { S.selected.clear(); $('#bulkbar').dataset.n = ''; }
    S.cursor = hash;
    if (S.active === hash && !isPhone()) closeDetail(); else openDetail(hash);
  });
  list.addEventListener('dblclick', e => { const row = e.target.closest('.row'); if (row && !e.target.closest('button')) actions.toggle([row.dataset.hash]); });
  list.addEventListener('contextmenu', e => {
    const row = e.target.closest('.row'); if (!row) return;
    e.preventDefault();
    const hash = row.dataset.hash;
    const hs = S.selected.has(hash) ? selHashes() : [hash];
    torrentMenu(hs, { x: e.clientX, y: e.clientY });
  });
  list.addEventListener('touchstart', e => {
    const row = e.target.closest('.row'); if (!row || e.target.closest('button')) return;
    const x0 = e.touches[0].clientX, y0 = e.touches[0].clientY;
    lp = { row, x0, y0, t: setTimeout(() => { lpFired = true; navigator.vibrate?.(12); toggleSelect(row.dataset.hash); S.selecting = true; render(); }, 450) };
  }, { passive: true });
  const cancelLp = e => { if (!lp) return; if (e.type === 'touchmove') { const t = e.touches[0]; if (Math.hypot(t.clientX - lp.x0, t.clientY - lp.y0) < 10) return; } clearTimeout(lp.t); lp = null; };
  list.addEventListener('touchmove', cancelLp, { passive: true });
  list.addEventListener('touchend', cancelLp);
  list.addEventListener('touchcancel', cancelLp);

  // keyboard
  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    if (e.key === 'Escape' && tag === 'INPUT' && document.activeElement.id === 'q') { document.activeElement.blur(); return; }
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || $('.dialog, .menu') || !$('#login').classList.contains('hidden')) return;
    const vis = S.visible;
    const curIdx = () => vis.findIndex(t => t.hash === (S.cursor || S.active));
    const focus = hash => { S.cursor = hash; const o = rows.get(hash); o?.el.scrollIntoView({ block: 'nearest' }); if (S.active) openDetail(hash); else { $$('.row.active').forEach(r => r.classList.remove('active')); o?.el.classList.add('active'); } };
    if (e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); $('#q').focus(); $('#q').select(); }
    else if (e.key === 'n' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); addDialog(); }
    else if (e.key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); const i = curIdx(); if (vis[i + 1]) focus(vis[i + 1].hash); else if (i < 0 && vis[0]) focus(vis[0].hash); }
    else if (e.key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); const i = curIdx(); if (i > 0) focus(vis[i - 1].hash); }
    else if (e.key === 'Enter' && S.cursor) openDetail(S.cursor);
    else if (e.key === ' ') { e.preventDefault(); const hs = S.selected.size ? selHashes() : [S.cursor || S.active].filter(Boolean); if (hs.length) actions.toggle(hs); }
    else if (e.key === 'x' && S.cursor) toggleSelect(S.cursor);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && (S.selected.size || S.cursor || S.active)) { e.preventDefault(); actions.remove(S.selected.size ? selHashes() : [S.cursor || S.active]); }
    else if (e.key === 'a' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); vis.forEach(t => S.selected.add(t.hash)); $('#bulkbar').dataset.n = ''; render(); }
    else if (e.key === 'd') $('#density-btn').click();
    else if (e.key === 't') $('#alt-btn').click();
    else if (e.key === ',') settingsDialog();
    else if (e.key === '?') shortcutsDialog();
    else if (e.key === 'Escape') { if (S.selected.size || S.selecting) clearSelection(); else if (S.active) closeDetail(); }
  });
  addEventListener('resize', debounce(() => { drawSpark(); }, 100));
}

/* ================= start ================= */
async function start() {
  if (DEMO && !window.__fluxMock) {
    await new Promise(res => { const s = document.createElement('script'); s.src = 'mock.js'; s.onload = res; s.onerror = res; document.head.append(s); });
  }
  bind();
  boot();
}
start();
})();
