import * as Api from './api.js';
import { icon, mark, esc, LANG_NAMES, metaLine, formatViews, cover, posterCard, listRow, spinner, errorBox, emptyBox } from './ui.js';

const SAWERIA = 'https://saweria.co/hanzreally';
const TELEGRAM = 'https://t.me/hanzdevoffc';
const CHUNK = 50;

const store = {
    get(key, fallback) {
        try {
            const raw = localStorage.getItem(`lakon.${key}`);
            return raw == null ? fallback : JSON.parse(raw);
        } catch (_) {
            return fallback;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(`lakon.${key}`, JSON.stringify(value));
        } catch (_) {}
    }
};

const savedLang = store.get('lang', 'id');

const state = {
    lang: LANG_NAMES[savedLang] ? savedLang : 'id',
    token: 0,
    range: {},
    items: new Map(),
    cache: { home: {}, detail: {} }
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const view = $('#view');

function link(href, label, cls = '') {
    return `<a class="${cls}" href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function nav({ title, back = false, trailing = '' }) {
    return `<header class="nav"><div class="nav-row">
        <div class="nav-lead">${back ? `<button class="nav-btn" data-back aria-label="Kembali">${icon('back', 22)}<span>Kembali</span></button>` : ''}</div>
        <div class="nav-title">${esc(title)}</div>
        <div class="nav-trail">${trailing}</div>
    </div></header>`;
}

function iconButton(name, label, attrs = '') {
    return `<button class="icon-btn" aria-label="${esc(label)}" ${attrs}>${icon(name, 22)}</button>`;
}

function supportLink() {
    return `<a class="icon-btn" href="${SAWERIA}" target="_blank" rel="noopener noreferrer" aria-label="Dukung developer">${icon('coffee', 22)}</a>`;
}

function recent() {
    return store.get('hist', []).filter((x) => x && /^\d{10,}$/.test(x.slug));
}

function remember(entry) {
    const list = recent().filter((x) => x.slug !== entry.slug);
    list.unshift({ ...entry, at: Date.now() });
    store.set('hist', list.slice(0, 12));
}

function lastOf(slug) {
    return recent().find((x) => x.slug === slug) || null;
}

function register(list) {
    list.forEach((item) => state.items.set(item.slug, item));
}

function parseRoute() {
    const raw = location.hash.replace(/^#\/?/, '');
    return raw
        .split('/')
        .filter((p, i) => p !== '' || i > 0)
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

function teardown() {
    document.body.classList.remove('immersive');
}

function go(path) {
    const next = `#/${path}`;
    if (location.hash === next) render();
    else location.hash = next;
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

async function render() {
    const tk = ++state.token;
    teardown();
    const [root, a, b] = parseRoute();
    window.scrollTo(0, 0);
    if (!root) {
        setTab('home');
        return viewHome(tk);
    }
    if (root === 'cari') {
        setTab('search');
        return viewSearch(tk, a || '');
    }
    if (root === 'tentang') {
        setTab('about');
        return viewAbout();
    }
    if (root === 'drama' && /^\d+$/.test(a || '')) {
        setTab('home');
        return viewDetail(tk, a);
    }
    if (root === 'tonton' && /^\d+$/.test(a || '')) {
        setTab('home');
        return viewWatch(tk, a, parseInt(b, 10) || 1);
    }
    go('');
}

function heroCard(item) {
    const views = formatViews(item.views);
    const meta = [metaLine(item), views ? `${views} tayangan` : ''].filter(Boolean).join(' · ');
    return `<a class="hero" href="#/drama/${encodeURIComponent(item.slug)}">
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
    return `<a class="resume" href="#/tonton/${encodeURIComponent(h.slug)}/${h.n}">
        ${cover(h, 'cover-xs')}
        <span class="resume-body"><span class="resume-title">${esc(h.name)}</span><span class="resume-sub">Episode ${h.n}</span></span>
    </a>`;
}

function drawHome(data) {
    const slot = $('#slot');
    if (!slot) return;
    const hist = recent();
    const hero = data.featured[0] || data.collections[0] || null;
    const rail = data.featured.slice(1);
    const skip = new Set([...(hero ? [hero.slug] : []), ...rail.map((x) => x.slug)]);
    const rest = data.collections.filter((x) => !skip.has(x.slug));
    let html = '';
    if (hist.length) html += `<section><h2 class="section first">Lanjutkan</h2><div class="rail rail-wide">${hist.slice(0, 8).map(resumeCard).join('')}</div></section>`;
    if (hero) html += heroCard(hero);
    if (rail.length) html += `<section><h2 class="section">Pilihan</h2><div class="rail">${rail.map(posterCard).join('')}</div></section>`;
    if (rest.length) html += `<section><h2 class="section">Semua drama</h2><div class="grid">${rest.map(posterCard).join('')}</div></section>`;
    if (!hero && !rest.length) html = emptyBox('Belum ada data', 'Belum ada drama untuk bahasa yang dipilih');
    if (data.hasMore) html += `<div class="more"><button class="btn btn-secondary" data-act="more">Muat lebih banyak</button></div>`;
    slot.innerHTML = html;
}

async function viewHome(tk) {
    document.title = 'Lakon';
    view.innerHTML =
        nav({ title: 'Lakon', trailing: supportLink() + iconButton('globe', 'Bahasa konten', 'data-act="settings"') }) +
        `<div class="page"><h1 class="large">Lakon</h1><div id="slot">${spinner()}</div></div>`;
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
    document.title = 'Cari · Lakon';
    view.innerHTML =
        nav({ title: 'Cari' }) +
        `<div class="page"><h1 class="large">Cari</h1>
        <form class="search" id="sform" role="search">${icon('search', 18)}<input type="search" name="q" value="${esc(q)}" placeholder="Judul drama" enterkeyhint="search" autocomplete="off" autocapitalize="off"></form>
        <div id="slot"></div></div>`;
    const slot = $('#slot');
    if (!q) {
        slot.innerHTML = emptyBox('Cari judul', 'Ketik judul drama lalu tekan cari');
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
            ? `<p class="count">${found.results.length} hasil untuk ${esc(q)}</p><div class="group">${found.results.map(listRow).join('')}</div>${chips}`
            : emptyBox('Tidak ada hasil', `Tidak ada judul yang cocok dengan ${q}`) + chips;
    } catch (e) {
        if (tk !== state.token) return;
        slot.innerHTML = errorBox(e.message);
    }
}

function settingRow({ iconName, title, value = '', href = '', act = '' }) {
    const inner = `<span class="set-ico">${icon(iconName, 18)}</span><span class="set-title">${esc(title)}</span>${value ? `<span class="set-value">${esc(value)}</span>` : ''}${icon(href ? 'link' : 'next', 16)}`;
    if (href) return `<a class="set-row" href="${href}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
    return `<button class="set-row" data-act="${act}">${inner}</button>`;
}

function viewAbout() {
    document.title = 'Tentang · Lakon';
    view.innerHTML =
        nav({ title: 'Tentang' }) +
        `<div class="page"><h1 class="large">Tentang</h1>
        <div class="profile">
            <img class="avatar" src="assets/dev.jpg" alt="Hanz Dev Official" width="88" height="88">
            <div class="profile-body"><p class="profile-name">Hanz Dev Official</p><p class="profile-role">Developer Lakon</p></div>
        </div>
        <div class="group">
            ${settingRow({ iconName: 'send', title: 'Telegram', value: '@hanzdevoffc', href: TELEGRAM })}
            ${settingRow({ iconName: 'coffee', title: 'Dukung lewat Saweria', value: 'Traktir kopi', href: SAWERIA })}
        </div>
        <h2 class="section">Pengaturan</h2>
        <div class="group">
            ${settingRow({ iconName: 'globe', title: 'Bahasa konten', value: LANG_NAMES[state.lang] || state.lang, act: 'settings' })}
            ${settingRow({ iconName: 'sliders', title: 'Riwayat tontonan', act: 'settings' })}
        </div></div>`;
}

function rangeTabs(count, current) {
    if (count <= 60) return '';
    const pages = Math.ceil(count / CHUNK);
    let html = '<div class="ranges">';
    for (let i = 0; i < pages; i++) {
        const from = i * CHUNK + 1;
        const to = Math.min(count, (i + 1) * CHUNK);
        html += `<button class="range ${i === current ? 'is-on' : ''}" data-range="${i}">${from}–${to}</button>`;
    }
    return html + '</div>';
}

function chipGrid(slug, numbers, current, last) {
    const part = numbers.length > 60 ? numbers.slice(current * CHUNK, (current + 1) * CHUNK) : numbers;
    return part.map((n) => `<a class="chip ${last === n ? 'is-last' : ''}" href="#/tonton/${encodeURIComponent(slug)}/${n}">${n}</a>`).join('');
}

function numbersOf(det) {
    return det.episodes.map((e) => e.number).filter((n) => Number.isFinite(n));
}

function drawDetail(det) {
    const data = det.item;
    const last = lastOf(data.slug);
    const numbers = numbersOf(det);
    const start = last ? last.n : numbers[0] || 1;
    const views = formatViews(data.views);
    const rangeIndex = state.range[data.slug] || 0;
    const primary = `<a class="btn btn-primary btn-wide" href="#/tonton/${encodeURIComponent(data.slug)}/${start}">${icon('play', 18)}${last ? `Lanjutkan episode ${start}` : `Tonton episode ${start}`}</a>`;
    return `<div class="page page-detail">
        <div class="detail-head">
            ${cover(data, 'cover-l')}
            <div class="detail-body">
                <h1 class="title">${esc(data.name)}</h1>
                <p class="sub">${esc(metaLine(data))}</p>
                ${views ? `<p class="sub">${esc(views)} tayangan</p>` : ''}
                ${data.genres.length ? `<p class="sub">${esc(data.genres.slice(0, 4).join(' · '))}</p>` : ''}
            </div>
        </div>
        ${numbers.length ? primary : ''}
        ${numbers.length ? `<h2 class="section">Episode</h2><div id="ranges">${rangeTabs(numbers.length, rangeIndex)}</div><div class="chips" id="chips" data-slug="${esc(data.slug)}">${chipGrid(data.slug, numbers, rangeIndex, last ? last.n : 0)}</div>` : emptyBox('Belum ada episode', 'Drama ini belum punya daftar episode')}
    </div>`;
}

async function viewDetail(tk, id) {
    view.innerHTML = nav({ title: '', back: true }) + `<div class="page">${spinner()}</div>`;
    try {
        const det = await getDetail(id);
        if (tk !== state.token) return;
        document.title = `${det.item.name} · Lakon`;
        view.innerHTML = nav({ title: det.item.name, back: true }) + drawDetail(det);
    } catch (e) {
        if (tk !== state.token) return;
        view.innerHTML = nav({ title: '', back: true }) + `<div class="page">${errorBox(e.message)}</div>`;
    }
}

function mountVideo(url, onEnd) {
    const v = $('#vid');
    const note = $('#vnote');
    v.addEventListener('error', () => {
        note.hidden = false;
        note.innerHTML = `<p>Video tidak bisa diputar di browser ini.</p>${link(esc(url), 'Buka video langsung', 'btn btn-secondary')}`;
    });
    v.addEventListener('ended', onEnd);
    v.src = url;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
}

async function viewWatch(tk, id, n) {
    view.innerHTML = nav({ title: `Episode ${n}`, back: true }) + `<div class="page">${spinner()}</div>`;
    document.body.classList.add('immersive');
    try {
        const det = await getDetail(id);
        const numbers = numbersOf(det);
        const ep = det.episodes.find((e) => e.number === n);
        if (!ep) throw new Error(`Episode ${n} tidak ditemukan`);
        const played = await Api.stream(ep.id, state.lang);
        if (tk !== state.token) return;
        const item = det.item;
        const total = numbers.length;
        document.title = `${item.name} episode ${n} · Lakon`;
        remember({ slug: id, name: item.name, cover: item.cover, n });
        const hasPrev = numbers.includes(n - 1);
        const hasNext = numbers.includes(n + 1);
        const prev = hasPrev ? `<a class="btn btn-secondary" href="#/tonton/${encodeURIComponent(id)}/${n - 1}">${icon('back', 18)}Sebelumnya</a>` : `<span class="btn btn-secondary is-off">${icon('back', 18)}Sebelumnya</span>`;
        const next = hasNext ? `<a class="btn btn-primary" href="#/tonton/${encodeURIComponent(id)}/${n + 1}">Berikutnya${icon('next', 18)}</a>` : `<span class="btn btn-primary is-off">Berikutnya${icon('next', 18)}</span>`;
        const rangeIndex = Math.max(0, Math.floor(numbers.indexOf(n) / CHUNK));
        state.range[id] = rangeIndex;
        view.innerHTML =
            nav({ title: `Episode ${n}`, back: true }) +
            `<div class="page page-watch">
                <div class="stage"><video id="vid" controls playsinline preload="auto"></video><div class="stage-note" id="vnote" hidden></div></div>
                <div class="watch-info">
                    <a class="title title-link" href="#/drama/${encodeURIComponent(id)}">${esc(item.name)}</a>
                    <p class="sub">Episode ${n} dari ${total}</p>
                    <div class="pair">${prev}${next}</div>
                    <h2 class="section">Semua episode</h2>
                    <div id="ranges">${rangeTabs(total, rangeIndex)}</div>
                    <div class="chips" id="chips" data-slug="${esc(id)}">${chipGrid(id, numbers, rangeIndex, n)}</div>
                </div>
            </div>`;
        mountVideo(played.url, () => {
            if (hasNext) go(`tonton/${encodeURIComponent(id)}/${n + 1}`);
        });
    } catch (e) {
        if (tk !== state.token) return;
        view.innerHTML = nav({ title: `Episode ${n}`, back: true }) + `<div class="page">${errorBox(e.message)}</div>`;
    }
}

function openSheet() {
    const sheet = $('#sheet');
    $('#sheet-body').innerHTML = `
        <div class="sheet-head"><h2>Pengaturan</h2><button class="btn btn-text" data-act="close">Selesai</button></div>
        <h3 class="section">Bahasa konten</h3>
        <div class="group">${Object.entries(LANG_NAMES)
            .map(([k, v]) => `<button class="set-row" data-lang="${k}"><span class="set-title">${v}</span>${state.lang === k ? `<span class="set-on">${icon('check', 18)}</span>` : ''}</button>`)
            .join('')}</div>
        <div class="sheet-action"><button class="btn btn-secondary btn-wide" data-act="clear-history">Hapus riwayat</button></div>`;
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('is-open'));
}

function closeSheet() {
    const sheet = $('#sheet');
    sheet.classList.remove('is-open');
    setTimeout(() => {
        sheet.hidden = true;
    }, 320);
}

function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.add('is-on');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('is-on'), 2200);
}

document.addEventListener('click', (e) => {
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
        const idx = parseInt(el.dataset.range, 10);
        const chips = $('#chips');
        const slug = chips.dataset.slug;
        const det = state.cache.detail[`${state.lang}:${slug}`];
        if (!det) return;
        const numbers = numbersOf(det);
        const last = lastOf(slug);
        state.range[slug] = idx;
        $('#ranges').innerHTML = rangeTabs(numbers.length, idx);
        chips.innerHTML = chipGrid(slug, numbers, idx, last ? last.n : 0);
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
    else if (act === 'settings') openSheet();
    else if (act === 'close') closeSheet();
    else if (act === 'more') loadMore(el);
    else if (act === 'clear-history') {
        store.set('hist', []);
        toast('Riwayat dihapus');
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

$('#brand-mark').innerHTML = mark(28);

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
