/* Flux demo mode: a fake qBittorrent WebUI API v2 that runs in the browser. Loaded only with ?demo. */
(() => {
'use strict';
window.__fluxMock = true;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const hex = n => [...Array(n)].map(() => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
const GB = 1024 ** 3, MB = 1024 ** 2;
const now = () => Math.floor(Date.now() / 1000);

const NAMES = [
  ['debian-13.2.0-amd64-DVD-1.iso', 'linux', 'iso', 3.9 * GB],
  ['ubuntu-25.10-desktop-amd64.iso', 'linux', 'iso', 5.8 * GB],
  ['Fedora-Workstation-Live-43.iso', 'linux', 'iso', 2.4 * GB],
  ['archlinux-2026.12.01-x86_64.iso', 'linux', 'iso', 1.3 * GB],
  ['linuxmint-22.2-cinnamon-64bit.iso', 'linux', 'iso', 2.9 * GB],
  ['Big Buck Bunny (2008) 4K 60fps', 'films', 'blender,4k', 12.1 * GB],
  ['Sintel (2010) 1080p', 'films', 'blender', 1.4 * GB],
  ['Tears of Steel (2012) 4K', 'films', 'blender,4k', 6.3 * GB],
  ['Night of the Living Dead (1968) Restored', 'films', 'public-domain', 2.2 * GB],
  ['Nosferatu (1922) Remaster', 'films', 'public-domain', 1.8 * GB],
  ['Internet Archive — Grateful Dead 1977-05-08 FLAC', 'music', 'flac', 0.9 * GB],
  ['Free Music Archive — Full Dataset', 'datasets', 'research', 879 * GB],
  ['Wikipedia English Dump 2026-11', 'datasets', 'research', 24.6 * GB],
  ['OpenStreetMap Planet 2026-11-28.osm.pbf', 'datasets', 'maps', 81.3 * GB],
  ['ImageNet Validation Set', 'datasets', 'research,ml', 6.4 * GB],
  ['raspios-bookworm-arm64-lite.img.xz', 'linux', 'iso,arm', 0.45 * GB],
  ['Project Gutenberg Top 1000 EPUB', 'books', '', 1.1 * GB],
  ['LibreOffice_25.8_MacOS_aarch64.dmg', 'software', '', 0.32 * GB],
  ['Blender 5.0 Splash Scenes', 'software', 'blender', 3.7 * GB],
  ['Elephants Dream (2006) 1080p', 'films', 'blender', 0.8 * GB],
  ['NASA Apollo 11 Mission Audio — Full', 'music', 'nasa,public-domain', 14.2 * GB],
  ['Kali Linux 2026.4 Installer amd64', 'linux', 'iso', 4.1 * GB],
  ['Common Voice Corpus 21 (en)', 'datasets', 'ml', 92.5 * GB],
  ['FreeBSD-15.0-RELEASE-amd64-dvd1.iso', 'linux', 'iso', 4.6 * GB],
  ['Spring (2019) Blender Open Movie 4K', 'films', 'blender,4k', 3.3 * GB],
  ['Jazz Age Classics 1920s (78rpm transfers)', 'music', 'public-domain,flac', 7.7 * GB],
];
const TRACKERS = ['udp://tracker.opentrackr.org:1337/announce', 'udp://open.stealth.si:80/announce', 'https://torrent.ubuntu.com/announce', 'http://bttracker.debian.org:6969/announce', 'udp://tracker.torrent.eu.org:451/announce', ''];
const STATES = ['downloading', 'downloading', 'downloading', 'stalledDL', 'uploading', 'uploading', 'stalledUP', 'stalledUP', 'stoppedUP', 'stoppedUP', 'stoppedDL', 'queuedDL', 'checkingDL', 'metaDL', 'error'];

const torrents = {};
const categories = {
  linux: { name: 'linux', savePath: '/data/torrents/linux' },
  films: { name: 'films', savePath: '/data/media/films' },
  music: { name: 'music', savePath: '/data/media/music' },
  datasets: { name: 'datasets', savePath: '/data/datasets' },
  books: { name: 'books', savePath: '/data/books' },
  software: { name: 'software', savePath: '' },
};
let tags = ['iso', 'blender', '4k', 'public-domain', 'flac', 'research', 'maps', 'ml', 'arm', 'nasa'];
let altMode = false, dlLimit = 0, ulLimit = 0, rid = 0;
const prefs = {
  save_path: '/data/torrents', temp_path_enabled: true, temp_path: '/data/incomplete', add_stopped_enabled: false, auto_tmm_enabled: true, preallocate_all: false, incomplete_files_ext: true,
  dl_limit: 0, up_limit: 5 * MB, alt_dl_limit: 2 * MB, alt_up_limit: 256 * 1024, scheduler_enabled: false,
  queueing_enabled: true, max_active_downloads: 4, max_active_uploads: 8, max_active_torrents: 12, dont_count_slow_torrents: true, max_ratio_enabled: false, max_ratio: 2,
  listen_port: 51413, max_connec: 500, upnp: true, dht: true, pex: true, lsd: true, encryption: 0, alternative_webui_enabled: true,
  schedule_from_hour: 8, schedule_from_min: 0, schedule_to_hour: 20, schedule_to_min: 0, scheduler_days: 1,
  alternative_webui_path: '/config/flux', web_ui_address: '*', web_ui_port: 8080, web_ui_upnp: false, use_https: false, web_ui_https_cert_path: '', web_ui_https_key_path: '',
  web_ui_username: 'admin', bypass_local_auth: false, bypass_auth_subnet_whitelist_enabled: true, bypass_auth_subnet_whitelist: '192.168.1.0/24',
  web_ui_max_auth_fail_count: 5, web_ui_ban_duration: 3600, web_ui_session_timeout: 3600,
  web_ui_clickjacking_protection_enabled: true, web_ui_csrf_protection_enabled: true, web_ui_secure_cookie_enabled: true, web_ui_host_header_validation_enabled: true,
  web_ui_domain_list: '*', web_ui_reverse_proxy_enabled: false, web_ui_reverse_proxies_list: '', web_ui_use_custom_http_headers_enabled: false, web_ui_custom_http_headers: '',
};

function make(i, name, cat, tg, size, state) {
  const hash = hex(40);
  state = state || STATES[i % STATES.length];
  const done = /UP$|^uploading$/.test(state);
  const progress = done ? 1 : state === 'metaDL' ? 0 : state === 'queuedDL' ? 0 : rnd(0.02, 0.97);
  const tracker = TRACKERS[i % TRACKERS.length];
  torrents[hash] = {
    name, category: cat, tags: tg, size, total_size: size, progress, state,
    completed: size * progress, downloaded: size * progress, uploaded: done ? size * rnd(0.1, 4) : size * progress * rnd(0, 0.4),
    dlspeed: 0, upspeed: 0, eta: 8640000, ratio: 0, num_seeds: 0, num_complete: Math.floor(rnd(5, 900)), num_leechs: 0, num_incomplete: Math.floor(rnd(0, 200)),
    added_on: now() - Math.floor(rnd(60, 86400 * 90)), completion_on: done ? now() - Math.floor(rnd(60, 86400 * 30)) : -1, last_activity: now() - Math.floor(rnd(0, 7200)),
    save_path: categories[cat]?.savePath || prefs.save_path, tracker, magnet_uri: `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(name)}`,
    dl_limit: 0, up_limit: 0, ratio_limit: -2, seeding_time_limit: -2, inactive_seeding_time_limit: -2, priority: done ? 0 : i + 1, availability: rnd(0.5, 40),
    seq_dl: i % 7 === 0, f_l_piece_prio: false, auto_tmm: true, force_start: false, super_seeding: false, time_active: Math.floor(rnd(600, 86400 * 10)), private: false,
    infohash_v1: hash,
    _files: fakeFiles(name, size), _pieces: Math.max(64, Math.min(4000, Math.round(size / (4 * MB)))),
  };
  return hash;
}
function fakeFiles(name, size) {
  if (/\.(iso|img\.xz|dmg|pbf)$/.test(name)) return [{ name, size, priority: 1 }];
  const n = 2 + Math.floor(Math.random() * 7);
  const parts = [...Array(n)].map(() => Math.random());
  const sum = parts.reduce((a, b) => a + b, 0);
  return parts.map((p, i) => ({ name: `${name}/${i === 0 ? 'README.txt' : i === 1 ? 'Extras/cover.jpg' : `Part ${String(i - 1).padStart(2, '0')}.${pick(['mkv', 'flac', 'bin', 'zip'])}`}`, size: Math.round(size * p / sum), priority: i === 1 && Math.random() < 0.5 ? 0 : 1 }));
}
NAMES.forEach(([n, c, t, s], i) => make(i, n, c, t, Math.round(s)));
for (const t of Object.values(torrents)) t.ratio = t.downloaded ? t.uploaded / t.downloaded : 0;

function tick() {
  for (const t of Object.values(torrents)) {
    const active = !/^(stopped|paused|queued|error|checking|missing)/.test(t.state);
    if (t.state === 'checkingDL') { if (Math.random() < 0.05) t.state = 'stoppedDL'; continue; }
    if (t.state === 'metaDL' && Math.random() < 0.1) t.state = 'downloading';
    if (!active) { t.dlspeed = 0; t.upspeed = 0; t.num_seeds = 0; t.num_leechs = 0; continue; }
    if (t.progress < 1 && t.state !== 'metaDL') {
      const stalled = t.state === 'stalledDL';
      if (Math.random() < (stalled ? 0.15 : 0.01)) t.state = stalled ? 'downloading' : 'stalledDL';
      const cap = altMode ? prefs.alt_dl_limit : (t.dl_limit || 18 * MB);
      t.dlspeed = stalled ? 0 : Math.round(Math.max(0, Math.min(cap, (t.dlspeed || rnd(0.5, 6) * MB) * rnd(0.8, 1.22))));
      t.completed = Math.min(t.size, t.completed + t.dlspeed * 1.5);
      t.downloaded = t.completed;
      t.progress = t.completed / t.size;
      t.eta = t.dlspeed ? Math.round((t.size - t.completed) / t.dlspeed) : 8640000;
      t.num_seeds = stalled ? 0 : Math.floor(rnd(3, 60)); t.num_leechs = Math.floor(rnd(0, 30));
      if (t.progress >= 1) { t.progress = 1; t.state = 'uploading'; t.completion_on = now(); t.eta = 8640000; t.dlspeed = 0; }
    }
    if (t.progress >= 1) {
      if (Math.random() < 0.04) t.state = t.state === 'uploading' ? 'stalledUP' : 'uploading';
      t.upspeed = t.state === 'uploading' ? Math.round(rnd(20, altMode ? 120 : 1600) * 1024) : 0;
      t.num_leechs = t.upspeed ? Math.floor(rnd(1, 12)) : 0; t.num_seeds = 0;
    } else t.upspeed = Math.round(rnd(0, 300) * 1024);
    t.uploaded += t.upspeed * 1.5;
    t.ratio = t.downloaded ? t.uploaded / t.downloaded : 0;
    if (t.dlspeed || t.upspeed) t.last_activity = now();
  }
}
setInterval(tick, 1500); tick();

function serverState() {
  const all = Object.values(torrents);
  return {
    dl_info_speed: all.reduce((a, t) => a + t.dlspeed, 0), up_info_speed: all.reduce((a, t) => a + t.upspeed, 0),
    dl_info_data: 48.2 * GB, up_info_data: 131.9 * GB, alltime_dl: 9.1 * 1024 * GB, alltime_ul: 22.4 * 1024 * GB,
    dl_rate_limit: altMode ? prefs.alt_dl_limit : dlLimit, up_rate_limit: altMode ? prefs.alt_up_limit : ulLimit,
    connection_status: 'connected', dht_nodes: 412, free_space_on_disk: 1.73 * 1024 * GB, global_ratio: '2.41',
    use_alt_speed_limits: altMode, queueing: prefs.queueing_enabled, refresh_interval: 1500,
  };
}
function maindata(r) {
  rid++;
  const out = { rid, server_state: serverState() };
  const strip = t => { const { _files, _pieces, ...rest } = t; return rest; };
  out.torrents = Object.fromEntries(Object.entries(torrents).map(([k, t]) => [k, strip(t)]));
  if (!r || r === '0') {
    out.full_update = true; out.categories = categories; out.tags = tags;
  } else { out.categories = categories; out.tags = tags; }
  out.trackers = {};
  for (const [k, t] of Object.entries(torrents)) if (t.tracker) (out.trackers[t.tracker] ||= []).push(k);
  if (removed.length) { out.torrents_removed = removed.splice(0); }
  if (removedCats.length) out.categories_removed = removedCats.splice(0);
  if (removedTags.length) out.tags_removed = removedTags.splice(0);
  return out;
}
const removed = [], removedCats = [], removedTags = [];

function peers(hash) {
  const t = torrents[hash]; const out = {};
  const n = (t?.num_seeds || 0) + (t?.num_leechs || 0);
  const cc = ['DE', 'US', 'NL', 'FR', 'JP', 'BR', 'SE', 'CA', 'PL', 'GB', 'FI', 'UA'];
  const clients = ['qBittorrent/5.1.2', 'Transmission 4.0.6', 'Deluge 2.1.1', 'libtorrent (Rasterbar) 2.0.10', 'BiglyBT 3.7', 'μTorrent 3.6'];
  for (let i = 0; i < Math.min(n, 25); i++) {
    const ip = `${Math.floor(rnd(11, 223))}.${Math.floor(rnd(0, 255))}.${Math.floor(rnd(0, 255))}.${Math.floor(rnd(1, 254))}`;
    out[ip + ':' + (40000 + i)] = { ip, port: 40000 + i, country_code: pick(cc).toLowerCase(), client: pick(clients), progress: Math.random(), dl_speed: Math.random() < 0.6 ? Math.round(rnd(1, 900) * 1024) : 0, up_speed: Math.random() < 0.3 ? Math.round(rnd(1, 200) * 1024) : 0, connection: pick(['BT', 'μTP']), flags: pick(['D X E', 'U H E P', 'd I', 'D X']) };
  }
  return { rid: 1, full_update: true, peers: out };
}

function json(o) { return new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } }); }
function text(s, status = 200) { return new Response(s, { status, headers: { 'content-type': 'text/plain' } }); }

async function handle(path, params, body) {
  const hs = (body.get('hashes') || '').split('|').filter(Boolean).map(h => h === 'all' ? Object.keys(torrents) : [h]).flat();
  const each = fn => { hs.forEach(h => torrents[h] && fn(torrents[h], h)); return text(''); };
  switch (path) {
    case 'auth/login': return text('Ok.');
    case 'auth/logout': return text('');
    case 'app/version': return text('v5.1.2');
    case 'app/webapiVersion': return text('2.11.4');
    case 'app/preferences': return json(prefs);
    case 'app/setPreferences': Object.assign(prefs, JSON.parse(body.get('json') || '{}')); return text('');
    case 'sync/maindata': return json(maindata(params.get('rid')));
    case 'sync/torrentPeers': return json(peers(params.get('hash')));
    case 'torrents/properties': {
      const t = torrents[params.get('hash')]; if (!t) return text('', 404);
      return json({ save_path: t.save_path, creation_date: t.added_on - 86400 * 3, piece_size: 4 * MB, comment: 'Demo torrent — see https://github.com/qbittorrent/qBittorrent/wiki', total_wasted: 12 * MB, total_uploaded: t.uploaded, total_uploaded_session: t.uploaded * 0.2, total_downloaded: t.downloaded, total_downloaded_session: t.downloaded * 0.5, up_limit: t.up_limit, dl_limit: t.dl_limit, time_elapsed: t.time_active, seeding_time: t.progress >= 1 ? 86400 * 2 : 0, nb_connections: t.num_seeds + t.num_leechs, nb_connections_limit: 100, share_ratio: t.ratio, addition_date: t.added_on, completion_date: t.completion_on, created_by: 'mktorrent 1.1', dl_speed_avg: 3.2 * MB, up_speed_avg: 410 * 1024, eta: t.eta, last_seen: now(), peers: t.num_leechs, seeds: t.num_seeds, pieces_num: t._pieces, pieces_have: Math.round(t._pieces * t.progress), reannounce: 1200, total_size: t.size });
    }
    case 'torrents/files': {
      const t = torrents[params.get('hash')]; if (!t) return text('', 404);
      return json(t._files.map((f, i) => ({ index: i, name: f.name, size: f.size, priority: f.priority, progress: f.priority ? Math.min(1, t.progress * rnd(0.9, 1.1)) : 0, availability: 1 })));
    }
    case 'torrents/trackers': {
      const t = torrents[params.get('hash')]; if (!t) return text('', 404);
      const meta = ['** [DHT] **', '** [PeX] **', '** [LSD] **'].map(u => ({ url: u, status: 2, tier: -1, num_peers: Math.floor(rnd(0, 40)), num_seeds: 0, num_leeches: 0, num_downloaded: 0, msg: '' }));
      const list = (t._trackers ||= t.tracker ? [t.tracker, TRACKERS[1]] : []);
      return json(meta.concat(list.map((u, i) => ({ url: u, status: i === 1 && Math.random() < 0.3 ? 4 : 2, tier: i, num_peers: Math.floor(rnd(0, 80)), num_seeds: Math.floor(rnd(0, 400)), num_leeches: Math.floor(rnd(0, 80)), num_downloaded: Math.floor(rnd(0, 9000)), msg: i === 1 && Math.random() < 0.3 ? 'Connection timed out' : '' }))));
    }
    case 'torrents/pieceStates': {
      const t = torrents[params.get('hash')]; if (!t) return text('', 404);
      const n = t._pieces, have = t.progress;
      return json([...Array(n)].map((_, i) => { const x = (Math.sin(i * 12.9898) * 43758.5453) % 1; const r = Math.abs(x); return t.seq_dl ? (i / n < have ? 2 : i / n < have + 0.01 ? 1 : 0) : (r < have ? 2 : r < have + 0.015 ? 1 : 0); }));
    }
    case 'torrents/stop': case 'torrents/pause': return each(t => t.state = t.progress >= 1 ? 'stoppedUP' : 'stoppedDL');
    case 'torrents/start': case 'torrents/resume': return each(t => t.state = t.progress >= 1 ? 'uploading' : 'downloading');
    case 'torrents/setForceStart': return each(t => { t.force_start = true; t.state = t.progress >= 1 ? 'forcedUP' : 'forcedDL'; });
    case 'torrents/recheck': return each(t => t.state = 'checkingDL');
    case 'torrents/reannounce': return text('');
    case 'torrents/delete': hs.forEach(h => { delete torrents[h]; removed.push(h); }); return text('');
    case 'torrents/setCategory': return each(t => t.category = body.get('category'));
    case 'torrents/addTags': { const add = body.get('tags').split(',').map(s => s.trim()).filter(Boolean); tags = [...new Set([...tags, ...add])]; return each(t => t.tags = [...new Set([...t.tags.split(',').map(s => s.trim()).filter(Boolean), ...add])].join(', ')); }
    case 'torrents/removeTags': { const rm = body.get('tags').split(','); return each(t => t.tags = t.tags.split(',').map(s => s.trim()).filter(x => x && !rm.includes(x)).join(', ')); }
    case 'torrents/setLocation': return each(t => t.save_path = body.get('location'));
    case 'torrents/rename': { const t = torrents[body.get('hash')]; if (t) t.name = body.get('name'); return text(''); }
    case 'torrents/setDownloadLimit': return each(t => t.dl_limit = +body.get('limit'));
    case 'torrents/setUploadLimit': return each(t => t.up_limit = +body.get('limit'));
    case 'torrents/setShareLimits': return each(t => t.ratio_limit = +body.get('ratioLimit'));
    case 'torrents/toggleSequentialDownload': return each(t => t.seq_dl = !t.seq_dl);
    case 'torrents/toggleFirstLastPiecePrio': return each(t => t.f_l_piece_prio = !t.f_l_piece_prio);
    case 'torrents/setAutoManagement': return each(t => t.auto_tmm = body.get('enable') === 'true');
    case 'torrents/setSuperSeeding': return each(t => t.super_seeding = body.get('value') === 'true');
    case 'torrents/increasePrio': case 'torrents/decreasePrio': case 'torrents/topPrio': case 'torrents/bottomPrio':
      if (!prefs.queueing_enabled) return text('', 409); return text('');
    case 'torrents/filePrio': { const t = torrents[body.get('hash')]; if (t) body.get('id').split('|').forEach(i => { if (t._files[i]) t._files[i].priority = +body.get('priority'); }); return text(''); }
    case 'torrents/addTrackers': { const t = torrents[body.get('hash')]; if (t) (t._trackers ||= []).push(...body.get('urls').split('\n').map(s => s.trim()).filter(Boolean)); return text(''); }
    case 'torrents/removeTrackers': { const t = torrents[body.get('hash')]; if (t && t._trackers) { const rm = body.get('urls').split('|'); t._trackers = t._trackers.filter(u => !rm.includes(u)); } return text(''); }
    case 'torrents/createCategory': categories[body.get('category')] = { name: body.get('category'), savePath: body.get('savePath') || '' }; return text('');
    case 'torrents/editCategory': if (categories[body.get('category')]) categories[body.get('category')].savePath = body.get('savePath'); return text('');
    case 'torrents/removeCategories': body.get('categories').split('\n').forEach(c => { delete categories[c]; removedCats.push(c); Object.values(torrents).forEach(t => { if (t.category === c) t.category = ''; }); }); return text('');
    case 'torrents/createTags': tags = [...new Set([...tags, ...body.get('tags').split(',').map(s => s.trim()).filter(Boolean)])]; return text('');
    case 'torrents/deleteTags': { const rm = body.get('tags').split(',').map(s => s.trim()); tags = tags.filter(t => !rm.includes(t)); removedTags.push(...rm); return text(''); }
    case 'torrents/add': {
      const urls = (body.get('urls') || '').split('\n').filter(Boolean);
      const files = body.getAll('torrents');
      const stopped = body.get('stopped') === 'true';
      [...urls.map(u => decodeURIComponent((u.match(/dn=([^&]+)/) || [])[1] || 'New torrent ' + hex(6))), ...files.map(f => f.name.replace(/\.torrent$/, ''))].forEach(n => {
        const h = make(Math.floor(rnd(0, 99)), n, body.get('category') || '', body.get('tags') || '', Math.round(rnd(0.3, 9) * GB), stopped ? 'stoppedDL' : 'metaDL');
        Object.assign(torrents[h], { progress: 0, completed: 0, downloaded: 0, uploaded: 0, added_on: now(), seq_dl: body.get('sequentialDownload') === 'true' });
      });
      return text('Ok.');
    }
    case 'transfer/toggleSpeedLimitsMode': altMode = !altMode; return text('');
    case 'transfer/setDownloadLimit': dlLimit = +body.get('limit'); return text('');
    case 'transfer/setUploadLimit': ulLimit = +body.get('limit'); return text('');
  }
  return text('Not found', 404);
}

const realFetch = window.fetch.bind(window);
window.fetch = async (input, opts = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const m = url.match(/api\/v2\/([^?]+)(?:\?(.*))?$/);
  if (!m) return realFetch(input, opts);
  await new Promise(r => setTimeout(r, rnd(20, 90)));
  let body = opts.body;
  if (body instanceof URLSearchParams) { const fd = new FormData(); for (const [k, v] of body) fd.append(k, v); body = fd; }
  if (!(body instanceof FormData)) body = new FormData();
  return handle(m[1], new URLSearchParams(m[2] || ''), body);
};
})();
