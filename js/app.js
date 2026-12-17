import * as Api from './api.js';
import { icon, esc, LANG_NAMES, metaLine, formatViews, cover, posterCard, listRow, spinner, errorBox, emptyBox, timeAgo, watchHref } from './ui.js';

const SAWERIA = 'https://saweria.co/hanzreally';
const TELEGRAM = 'https://t.me/hanzdevoffc';
const CHUNK = 50;
const HISTORY_MAX = 100;

const store = {
    get(key, fallback) {
        try {
            const raw = localStorage.getItem(`pk.${key}`);
            return raw == null ? fallback : JSON.parse(raw);
        } catch (_) {
            return fallback;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(`pk.${key}`, JSON.stringify(value));
        } catch (_) {}
    }
};

const savedLang = store.get('lang', 'id');
const state = {
    lang: LANG_NAMES[savedLang] ? savedLang : 'id',
    token: 0,
    items: new Map(),
    cache: { home: {}, detail: {} }
};
let watchCtx = null;
let closeTimer = null;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const view = $('#view');

function watchedList() {
    const list = store.get('history', []);
    return Array.isArray(list) ? list.filter((x) => x && /^\d{10,}$/.test(String(x.slug)) && Number.isFinite(x.n)) : [];
}

function saveHistory(list) {
    store.set('history', list.slice(0, HISTORY_MAX));
}

function remember(entry) {
    const list = watchedList().filter((x) => x.slug !== entry.slug);
    list.unshift({ ...entry, at: Date.now() });
    saveHistory(list);
}

function lastOf(slug) {
    return watchedList().find((x) => x.slug === slug) || null;
}

function forget(slug) {
    saveHistory(watchedList().filter((x) => x.slug !== slug));
}

function register(list) {
    list.forEach((item) => state.items.set(item.slug, item));
}

function parseRoute() {
    return location.hash
        .replace(/^#\/?/, '')
        .split('/')
        .map((p) => {
            try {
                return decodeURIComponent(p);
            } catch (_) {
                return p;
            }
        });
}

function setTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === name));
}

function go(path) {
    const next = `#/${path}`;
    if (location.hash === next) render();
    else location.hash = next;
}

function iconButton(name, label, attrs = '') {
    return `<button class="icon-btn" aria-label="${esc(label)}" ${attrs}>${icon(name, 22)}</button>`;
}

function pageNav({ title, lead = '', trail = '' }) {
    return `<header class="nav"><div class="nav-row">
        <div class="nav-lead">${lead}</div>
        <div class="nav-title">${esc(title)}</div>
        <div class="nav-trail">${trail}</div>
    </div></header>`;
}

function largeTitle(title, trail = '', logo = false) {
    return `<div class="head">
        <div class="brand-line">${logo ? '<img class="brand-logo" src="assets/logo.svg" alt="" width="36" height="36">' : ''}<h1 class="large">${esc(title)}</h1></div>
        ${trail ? `<div class="head-trail">${trail}</div>` : ''}
    </div>`;
}

async function getDetail(id) {
    const key = `${state.lang}:${id}`;
    if (!state.cache.detail[key]) {
        const d = await Api.detail(id, state.lang);
        const saved = lastOf(id);
        const item = d.item ||
            state.items.get(id) ||
            (saved ? { type: 'drama', slug: id, name: saved.name, cover: saved.cover, genres: [], views: 0 } : { type: 'drama', slug: id, name: 'Drama', cover: '', genres: [], views: 0 });
        item.total = d.episodes.length || item.total;
        state.cache.detail[key] = { item, episodes: d.episodes };
    }
    return state.cache.detail[key];
}

function numbersOf(det) {
    return det.episodes.map((e) => e.number).filter((n) => Number.isFinite(n));
}

async function render() {
    const tk = ++state.token;
    closeSheetNow();
    watchCtx = null;
    document.body.classList.remove('immersive');
    const [root, a, b] = parseRoute();
    window.scrollTo(0, 0);
    if (root === 'cari') {
        setTab('search');
        return viewSearch(tk, a || '');
    }
    if (root === 'riwayat') {
        setTab('history');
        return viewHistory();
    }
    if (root === 'tonton' && /^\d+$/.test(a || '')) {
        setTab(null);
        return viewWatch(tk, a, b);
    }
    if (root === 'drama' && /^\d+$/.test(a || '')) return go(`tonton/${a}`);
    if (root === '' || root === undefined) {
        setTab('home');
        return viewHome(tk);
    }
    go('');
}

function heroCard(item) {
    const views = formatViews(item.views);
    const meta = [metaLine(item), views ? `${views} tayangan` : ''].filter(Boolean).join(' · ');
    return `<a class="hero" href="${watchHref(item.slug)}">
        ${cover(item, 'cover-l')}
        <span class="hero-body">
            <span class="hero-kicker">Unggulan</span>
            <span class="hero-title">${esc(item.name)}</span>
            <span class="hero-desc">${esc(item.genres.slice(0, 4).join(' · '))}</span>
            <span class="hero-meta">${esc(meta)}</span>
            <span class="btn btn-primary">${icon('play', 18)}Tonton sekarang</span>
        </span>
    </a>`;
}

function resumeCard(h) {
    return `<a class="resume" href="${watchHref(h.slug, h.n)}">
        ${cover(h, 'cover-s')}
        <span class="resume-body"><span class="resume-title">${esc(h.name)}</span><span class="resume-sub">Lanjut episode ${h.n}</span></span>
    </a>`;
}

function drawHome(data) {
    const slot = $('#slot');
    if (!slot) return;
    const hist = watchedList();
    const hero = data.featured[0] || data.collections[0] || null;
    const rail = data.featured.slice(1);
    const skip = new Set([...(hero ? [hero.slug] : []), ...rail.map((x) => x.slug)]);
    const rest = data.collections.filter((x) => !skip.has(x.slug));
    let html = '';
    if (hist.length) html += `<section><h2 class="section first">Lanjutkan</h2><div class="rail">${hist.slice(0, 8).map(resumeCard).join('')}</div></section>`;
    if (hero) html += heroCard(hero);
    if (rail.length) html += `<section><h2 class="section">Pilihan</h2><div class="rail">${rail.map(posterCard).join('')}</div></section>`;
    if (rest.length) html += `<section><h2 class="section">Semua drama</h2><div class="grid">${rest.map(posterCard).join('')}</div></section>`;
    if (!hero && !rest.length) html = emptyBox('Belum ada data', 'Belum ada drama untuk bahasa yang dipilih', 'home');
    if (data.hasMore) html += `<div class="more"><button class="btn btn-secondary" data-act="more">Muat lebih banyak</button></div>`;
    slot.innerHTML = html;
}

async function viewHome(tk) {
    document.title = 'Pentas Kilat';
    view.innerHTML =
        pageNav({ title: 'Pentas Kilat', trail: iconButton('globe', 'Bahasa konten', 'data-act="settings"') }) +
        `<div class="page">${largeTitle('Pentas Kilat', '', true)}<div id="slot">${spinner()}</div></div>`;
    try {
        if (!state.cache.home[state.lang]) {
            const data = await Api.home(state.lang);
            register(data.featured);
            register(data.collections);
            state.cache.home[state.lang] = data;
        }
        if (tk !== state.token) return;
        drawHome(state.cache.home[state.lang]);
    } catch (e) {
        if (tk !== state.token) return;
        $('#slot').innerHTML = errorBox(e.message);
    }
}

async function loadMore(btn) {
    const data = state.cache.home[state.lang];
    if (!data || !data.cursor) return;
    btn.disabled = true;
    btn.textContent = 'Memuat';
    try {
        const page = await Api.home(state.lang, data.cursor);
        register(page.collections);
        const have = new Set(data.collections.map((x) => x.slug));
        page.collections.forEach((c) => {
            if (!have.has(c.slug)) data.collections.push(c);
        });
        data.cursor = page.cursor;
        data.hasMore = page.hasMore;
        drawHome(data);
    } catch (e) {
        toast(e.message);
        btn.disabled = false;
        btn.textContent = 'Muat lebih banyak';
    }
}

async function viewSearch(tk, q) {
    document.title = 'Cari · Pentas Kilat';
    view.innerHTML =
        pageNav({ title: 'Cari' }) +
        `<div class="page">${largeTitle('Cari')}
        <form class="search" id="sform" role="search">${icon('search', 18)}<input type="search" name="q" value="${esc(q)}" placeholder="Judul drama" aria-label="Judul drama" enterkeyhint="search" autocomplete="off" autocapitalize="off"></form>
        <div id="slot"></div></div>`;
    const slot = $('#slot');
    if (!q) {
        slot.innerHTML = emptyBox('Cari judul drama', 'Ketik judul lalu tekan cari', 'search');
        return;
    }
    slot.innerHTML = spinner();
    try {
        const found = await Api.search(q, state.lang);
        if (tk !== state.token) return;
        register(found.results);
        const chips = found.suggestions.length
            ? `<h2 class="section">Saran pencarian</h2><div class="suggest">${found.suggestions
                  .slice(0, 8)
                  .map((s) => `<a class="suggest-chip" href="#/cari/${encodeURIComponent(s)}">${esc(s)}</a>`)
                  .join('')}</div>`
            : '';
        slot.innerHTML = found.results.length
            ? `<p class="count">${found.results.length} hasil untuk “${esc(q)}”</p><div class="group">${found.results.map(listRow).join('')}</div>${chips}`
            : emptyBox('Tidak ada hasil', `Tidak ada judul yang cocok dengan “${q}”`, 'search') + chips;
    } catch (e) {
        if (tk !== state.token) return;
        slot.innerHTML = errorBox(e.message);
    }
}

function historyRow(h) {
    return `<div class="row-item">
        <a class="row-main" href="${watchHref(h.slug, h.n)}">
            ${cover(h, 'cover-s')}
            <span class="row-body">
                <span class="row-title">${esc(h.name)}</span>
                <span class="row-sub">Episode ${h.n} · ${esc(timeAgo(h.at))}</span>
            </span>
        </a>
        <button class="row-remove" data-remove="${esc(h.slug)}" aria-label="Hapus dari riwayat">${icon('x', 18)}</button>
    </div>`;
}

function viewHistory() {
    document.title = 'Riwayat · Pentas Kilat';
    const list = watchedList();
    const trail = list.length ? `<button class="btn btn-text" data-act="clear-history">Hapus semua</button>` : '';
    view.innerHTML =
        pageNav({ title: 'Riwayat' }) +
        `<div class="page">${largeTitle('Riwayat', trail)}${
            list.length
                ? `<p class="count">${list.length} drama ditonton</p><div class="group">${list.map(historyRow).join('')}</div>`
                : emptyBox('Belum ada riwayat', 'Drama yang kamu tonton akan muncul di sini', 'history')
        }</div>`;
}

function rangeTabs(count, current) {
    if (count <= CHUNK) return '';
    const pages = Math.ceil(count / CHUNK);
    let html = '<div class="ranges">';
    for (let i = 0; i < pages; i++) {
        const from = i * CHUNK + 1;
        const to = Math.min(count, (i + 1) * CHUNK);
        html += `<button class="range ${i === current ? 'is-on' : ''}" data-range="${i}">${from}–${to}</button>`;
    }
    return html + '</div>';
}

function chipGrid(slug, numbers, current, playing) {
    const part = numbers.length > CHUNK ? numbers.slice(current * CHUNK, (current + 1) * CHUNK) : numbers;
    return part.map((n) => `<a class="chip ${playing === n ? 'is-on' : ''}" href="${watchHref(slug, n)}">${n}</a>`).join('');
}

function mountVideo(url, onEnd) {
    const v = $('#vid');
    const note = $('#vnote');
    v.addEventListener('canplay', () => {
        note.hidden = true;
    });
    v.addEventListener('error', () => {
        note.hidden = false;
        note.innerHTML = `<p>Video tidak bisa diputar di browser ini.</p><a class="btn btn-secondary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Buka video langsung</a>`;
    });
    v.addEventListener('ended', onEnd);
    v.src = url;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
}

function watchFailed(message) {
    const note = $('#vnote');
    if (!note) return;
    note.hidden = false;
    note.innerHTML = `<p>${esc(message)}</p><button class="btn btn-secondary" data-act="retry">Coba lagi</button>`;
}

async function viewWatch(tk, id, raw) {
    document.body.classList.add('immersive');
    const startAt = lastOf(id)?.n || 1;
    if (!/^\d+$/.test(raw || '')) {
        history.replaceState(null, '', watchHref(id, startAt));
    }
    const n = /^\d+$/.test(raw || '') ? parseInt(raw, 10) : startAt;
    document.title = 'Menonton · Pentas Kilat';
    view.innerHTML = `<div class="watch">
        <header class="watch-top">
            <button class="watch-btn" data-back aria-label="Kembali">${icon('back', 24)}</button>
            <div class="watch-title"><p class="watch-name" id="wname">Memuat</p><p class="watch-sub" id="wsub">Episode ${n}</p></div>
            <button class="watch-btn" data-act="episodes" id="wlist" aria-label="Daftar episode" disabled>${icon('list', 22)}</button>
        </header>
        <div class="watch-stage">
            <video id="vid" controls playsinline preload="auto"></video>
            <div class="watch-note" id="vnote">${spinner()}</div>
        </div>
        <footer class="watch-bar" id="wbar"></footer>
    </div>`;
    try {
        const det = await getDetail(id);
        if (tk !== state.token) return;
        const numbers = numbersOf(det);
        const item = det.item;
        const ep = det.episodes.find((e) => e.number === n);
        if (!ep) throw new Error(`Episode ${n} tidak ditemukan`);
        const played = await Api.stream(ep.id, state.lang);
        if (tk !== state.token) return;
        const total = numbers.length;
        const hasPrev = numbers.includes(n - 1);
        const hasNext = numbers.includes(n + 1);
        const rangeIndex = Math.max(0, Math.floor(numbers.indexOf(n) / CHUNK));
        document.title = `${item.name} · Episode ${n} · Pentas Kilat`;
        $('#wname').textContent = item.name;
        $('#wsub').textContent = `Episode ${n} dari ${total}`;
        $('#wlist').disabled = false;
        $('#wbar').innerHTML =
            (hasPrev
                ? `<a class="pill" href="${watchHref(id, n - 1)}">${icon('back', 18)}Sebelumnya</a>`
                : `<span class="pill is-off">${icon('back', 18)}Sebelumnya</span>`) +
            (hasNext
                ? `<a class="pill pill-main" href="${watchHref(id, n + 1)}">Berikutnya${icon('next', 18)}</a>`
                : `<span class="pill pill-main is-off">Berikutnya${icon('next', 18)}</span>`);
        watchCtx = { id, name: item.name, numbers, n, range: rangeIndex };
        remember({ slug: id, name: item.name, cover: item.cover, n });
        mountVideo(played.url, () => {
            if (hasNext) go(`tonton/${encodeURIComponent(id)}/${n + 1}`);
        });
    } catch (e) {
        if (tk !== state.token) return;
        watchFailed(e.message);
    }
}

function episodesHtml() {
    const c = watchCtx;
    return `<div class="sheet-grab"></div>
        <div class="sheet-head"><h2>Daftar episode</h2><button class="btn btn-text" data-act="close">Tutup</button></div>
        <p class="count">${esc(c.name)} · ${c.numbers.length} episode</p>
        <div id="ranges">${rangeTabs(c.numbers.length, c.range)}</div>
        <div class="chips">${chipGrid(c.id, c.numbers, c.range, c.n)}</div>`;
}

function openEpisodes() {
    if (!watchCtx || !watchCtx.numbers.length) return;
    openSheet(episodesHtml());
}

function openSettings() {
    openSheet(`<div class="sheet-grab"></div>
        <div class="sheet-head"><h2>Bahasa konten</h2><button class="btn btn-text" data-act="close">Selesai</button></div>
        <div class="group">${Object.entries(LANG_NAMES)
            .map(([k, v]) => `<button class="set-row" data-lang="${k}"><span class="set-title">${v}</span>${state.lang === k ? `<span class="set-on">${icon('check', 18)}</span>` : ''}</button>`)
            .join('')}</div>
        <p class="sheet-foot">Dibuat oleh Hanz Dev Official</p>
        <p class="sheet-foot"><a href="${TELEGRAM}" target="_blank" rel="noopener noreferrer">Telegram</a><a href="${SAWERIA}" target="_blank" rel="noopener noreferrer">Dukung developer</a></p>`);
}

function openSheet(html) {
    const sheet = $('#sheet');
    clearTimeout(closeTimer);
    $('#sheet-body').innerHTML = html;
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('is-open'));
}

function closeSheet() {
    const sheet = $('#sheet');
    sheet.classList.remove('is-open');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
        sheet.hidden = true;
    }, 320);
}

function closeSheetNow() {
    const sheet = $('#sheet');
    clearTimeout(closeTimer);
    sheet.classList.remove('is-open');
    sheet.hidden = true;
}

function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.add('is-on');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('is-on'), 2200);
}

document.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('[data-remove]');
    if (removeBtn) {
        forget(removeBtn.dataset.remove);
        toast('Dihapus dari riwayat');
        render();
        return;
    }
    if (e.target.closest('#sheet a.chip')) {
        closeSheet();
        return;
    }
    const el = e.target.closest('[data-act],[data-back],[data-range],[data-lang]');
    if (!el) {
        if (e.target.id === 'sheet') closeSheet();
        return;
    }
    if (el.hasAttribute('data-back')) {
        if (history.length > 1) history.back();
        else go('');
        return;
    }
    if (el.dataset.range !== undefined) {
        if (!watchCtx) return;
        watchCtx.range = parseInt(el.dataset.range, 10);
        $('#sheet-body').innerHTML = episodesHtml();
        return;
    }
    if (el.dataset.lang) {
        state.lang = el.dataset.lang;
        store.set('lang', state.lang);
        state.cache = { home: {}, detail: {} };
        closeSheet();
        render();
        return;
    }
    const act = el.dataset.act;
    if (act === 'retry') render();
    else if (act === 'settings') openSettings();
    else if (act === 'episodes') openEpisodes();
    else if (act === 'close') closeSheet();
    else if (act === 'more') loadMore(el);
    else if (act === 'clear-history') {
        saveHistory([]);
        toast('Riwayat dihapus');
        render();
    }
});

document.addEventListener('submit', (e) => {
    if (e.target.id !== 'sform') return;
    e.preventDefault();
    const q = new FormData(e.target).get('q').toString().trim();
    document.activeElement.blur();
    go(q ? `cari/${encodeURIComponent(q)}` : 'cari');
});

document.addEventListener(
    'error',
    (e) => {
        if (e.target.tagName === 'IMG') e.target.classList.add('is-broken');
    },
    true
);

window.addEventListener(
    'scroll',
    () => {
        const row = $('.nav-row');
        if (row) row.classList.toggle('scrolled', window.scrollY > 44);
    },
    { passive: true }
);

window.addEventListener('hashchange', render);

function syncNav() {
    const row = $('.nav-row');
    if (!row) return;
    row.toggleAttribute('data-inline', !$('.large'));
    row.classList.toggle('scrolled', window.scrollY > 44);
}

new MutationObserver(syncNav).observe(view, { childList: true });

$$('[data-ico]').forEach((el) => {
    el.innerHTML = icon(el.dataset.ico, 24);
});

render();
