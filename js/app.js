import * as Api from './api.js';
import { icon, mark, esc, LANG_NAMES, metaLine, cover, posterCard, listRow, spinner, errorBox, emptyBox } from './ui.js';

const SAWERIA = 'https://saweria.co/hanzreally';
const TELEGRAM = 'https://t.me/hanzdevoffc';
const CREDIT_CHANNEL = 'https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325';
const VERSION = '1.0.0';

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

const state = {
    lang: store.get('lang', 'id'),
    filter: 'all',
    token: 0,
    hls: null,
    range: {},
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
    return store.get('hist', []);
}

function remember(entry) {
    const list = recent().filter((x) => !(x.type === entry.type && x.slug === entry.slug));
    list.unshift({ ...entry, at: Date.now() });
    store.set('hist', list.slice(0, 12));
}

function lastOf(type, slug) {
    return recent().find((x) => x.type === type && x.slug === slug) || null;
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
    if (state.hls) {
        state.hls.destroy();
        state.hls = null;
    }
    document.body.classList.remove('immersive');
}

function go(path) {
    const next = `#/${path}`;
    if (location.hash === next) render();
    else location.hash = next;
}

async function getDetail(type, slug) {
    const key = `${state.lang}:${type}:${slug}`;
    if (!state.cache.detail[key]) state.cache.detail[key] = await Api.detail(type, slug, state.lang);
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
    if (root === 'drama' || root === 'novel') {
        setTab('home');
        return viewDetail(tk, root, a);
    }
    if (root === 'tonton') {
        setTab('home');
        return viewWatch(tk, a, parseInt(b, 10) || 1);
    }
    if (root === 'baca') {
        setTab('home');
        return viewRead(tk, a, parseInt(b, 10) || 1);
    }
    go('');
}

function segmented() {
    const items = [
        ['all', 'Semua'],
        ['drama', 'Drama'],
        ['novel', 'Novel']
    ];
    return `<div class="segmented" role="tablist">${items
        .map(([k, v]) => `<button role="tab" class="${state.filter === k ? 'is-on' : ''}" data-filter="${k}" aria-selected="${state.filter === k}">${v}</button>`)
        .join('')}</div>`;
}

function heroCard(item) {
    return `<a class="hero" href="#/drama/${encodeURIComponent(item.slug)}">
        ${cover(item, 'cover-l')}
        <span class="hero-body">
            <span class="hero-kicker">Teratas di beranda</span>
            <span class="hero-title">${esc(item.name)}</span>
            <span class="hero-desc">${esc(item.desc)}</span>
            <span class="hero-meta">${esc(metaLine(item))}</span>
            <span class="btn btn-primary">${icon('play', 18)}Tonton sekarang</span>
        </span>
    </a>`;
}

function resumeCard(h) {
    const label = h.type === 'drama' ? `Episode ${h.n}` : `Bab ${h.n}`;
    const target = h.type === 'drama' ? `tonton/${encodeURIComponent(h.slug)}/${h.n}` : `baca/${encodeURIComponent(h.slug)}/${h.n}`;
    return `<a class="resume" href="#/${target}">
        ${cover(h, 'cover-xs')}
        <span class="resume-body"><span class="resume-title">${esc(h.name)}</span><span class="resume-sub">${label}</span></span>
    </a>`;
}

function drawHome(data) {
    const slot = $('#slot');
    if (!slot) return;
    const hist = recent();
    let html = segmented();
    if (state.filter === 'all') {
        if (hist.length) html += `<section><h2 class="section">Lanjutkan</h2><div class="rail rail-wide">${hist.slice(0, 8).map(resumeCard).join('')}</div></section>`;
        if (data.dramas.length) {
            html += heroCard(data.dramas[0]);
            const rest = data.dramas.slice(1);
            if (rest.length) html += `<section><h2 class="section">Drama</h2><div class="rail">${rest.map(posterCard).join('')}</div></section>`;
        }
        if (data.novels.length) html += `<section><h2 class="section">Novel</h2><div class="grid">${data.novels.map(posterCard).join('')}</div></section>`;
    } else {
        const list = state.filter === 'drama' ? data.dramas : data.novels;
        html += list.length ? `<div class="grid grid-top">${list.map(posterCard).join('')}</div>` : emptyBox('Belum ada data', 'Belum ada judul di kategori ini untuk bahasa yang dipilih');
    }
    slot.innerHTML = html;
}

async function viewHome(tk) {
    document.title = 'Lakon';
    view.innerHTML =
        nav({ title: 'Lakon', trailing: supportLink() + iconButton('globe', 'Bahasa konten', 'data-act="settings"') }) +
        `<div class="page"><h1 class="large">Lakon</h1><div id="slot">${spinner()}</div></div>`;
    try {
        if (!state.cache.home[state.lang]) state.cache.home[state.lang] = await Api.home(state.lang);
        if (tk !== state.token) return;
        drawHome(state.cache.home[state.lang]);
    } catch (e) {
        if (tk !== state.token) return;
        $('#slot').innerHTML = errorBox(e.message);
    }
}

async function viewSearch(tk, q) {
    document.title = 'Cari · Lakon';
    view.innerHTML =
        nav({ title: 'Cari' }) +
        `<div class="page"><h1 class="large">Cari</h1>
        <form class="search" id="sform" role="search">${icon('search', 18)}<input type="search" name="q" value="${esc(q)}" placeholder="Judul drama atau novel" enterkeyhint="search" autocomplete="off" autocapitalize="off"></form>
        <div id="slot"></div></div>`;
    const slot = $('#slot');
    if (!q) {
        slot.innerHTML = emptyBox('Cari judul', 'Hasil diambil langsung dari Melolo dalam bahasa yang kamu pilih');
        return;
    }
    slot.innerHTML = spinner();
    try {
        const results = await Api.search(q, state.lang);
        if (tk !== state.token) return;
        slot.innerHTML = results.length
            ? `<p class="count">${results.length} hasil untuk ${esc(q)}</p><div class="group">${results.map(listRow).join('')}</div>`
            : emptyBox('Tidak ada hasil', `Tidak ada judul yang cocok dengan ${q}`);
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
            ${settingRow({ iconName: 'sliders', title: 'Proxy dan riwayat', act: 'settings' })}
        </div>
        <h2 class="section">Sumber data</h2>
        <div class="group">
            ${settingRow({ iconName: 'film', title: 'Melolo', value: 'melolo.com', href: 'https://melolo.com' })}
            ${settingRow({ iconName: 'link', title: 'Scraper oleh IzzXd', value: 'Saluran', href: CREDIT_CHANNEL })}
        </div>
        <p class="foot">Lakon tidak menyimpan video maupun novel. Semua konten dimuat dari Melolo. Versi ${VERSION}</p></div>`;
}

function rangeTabs(total, current) {
    if (total <= 60) return '';
    const size = 50;
    const count = Math.ceil(total / size);
    let html = '<div class="ranges">';
    for (let i = 0; i < count; i++) {
        const from = i * size + 1;
        const to = Math.min(total, (i + 1) * size);
        html += `<button class="range ${i === current ? 'is-on' : ''}" data-range="${i}">${from}–${to}</button>`;
    }
    return html + '</div>';
}

function chipGrid(type, slug, total, current, last) {
    const size = 50;
    const useRange = total > 60;
    const from = useRange ? current * size + 1 : 1;
    const to = useRange ? Math.min(total, (current + 1) * size) : total;
    const root = type === 'drama' ? 'tonton' : 'baca';
    let html = '';
    for (let n = from; n <= to; n++) {
        html += `<a class="chip ${last === n ? 'is-last' : ''}" href="#/${root}/${encodeURIComponent(slug)}/${n}">${n}</a>`;
    }
    return html;
}

function drawDetail(type, data) {
    const last = lastOf(type, data.slug);
    const start = last ? last.n : 1;
    const total = data.total || (data.episodes ? data.episodes.length : 0);
    const root = type === 'drama' ? 'tonton' : 'baca';
    const unit = type === 'drama' ? 'episode' : 'bab';
    const primary = `<a class="btn btn-primary btn-wide" href="#/${root}/${encodeURIComponent(data.slug)}/${start}">${icon(type === 'drama' ? 'play' : 'book', 18)}${last ? `Lanjutkan ${unit} ${start}` : type === 'drama' ? 'Tonton episode 1' : 'Baca bab 1'}</a>`;
    const rating = data.rating ? `<span class="rate">${icon('star', 14)}${esc(data.rating)}</span>` : '';
    const rangeIndex = state.range[data.slug] || 0;
    const capped = Math.min(total, 2000);
    return `<div class="page page-detail">
        <div class="detail-head">
            ${cover(data, 'cover-l')}
            <div class="detail-body">
                <h1 class="title">${esc(data.name)}</h1>
                <p class="sub">${esc(metaLine(data))} ${rating}</p>
                ${data.genres.length ? `<p class="sub">${esc(data.genres.slice(0, 4).join(' · '))}</p>` : ''}
            </div>
        </div>
        ${primary}
        ${data.desc ? `<p class="desc">${esc(data.desc)}</p>` : ''}
        ${capped ? `<h2 class="section">${type === 'drama' ? 'Episode' : 'Bab'}</h2><div id="ranges">${rangeTabs(capped, rangeIndex)}</div><div class="chips" id="chips">${chipGrid(type, data.slug, capped, rangeIndex, last ? last.n : 0)}</div>` : ''}
    </div>`;
}

async function viewDetail(tk, type, slug) {
    view.innerHTML = nav({ title: '', back: true }) + `<div class="page">${spinner()}</div>`;
    try {
        const data = await getDetail(type, slug);
        if (tk !== state.token) return;
        document.title = `${data.name} · Lakon`;
        view.innerHTML = nav({ title: data.name, back: true }) + drawDetail(type, data);
        view.dataset.type = type;
        view.dataset.slug = slug;
    } catch (e) {
        if (tk !== state.token) return;
        view.innerHTML = nav({ title: '', back: true }) + `<div class="page">${errorBox(e.message)}</div>`;
    }
}

function loadHls() {
    if (window.Hls) return Promise.resolve(window.Hls);
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js';
        s.onload = () => resolve(window.Hls);
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

function mountVideo(url, onEnd) {
    const v = $('#vid');
    const note = $('#vnote');
    const fail = () => {
        note.hidden = false;
        note.innerHTML = `<p>Video tidak bisa diputar di browser ini.</p>${link(esc(url), 'Buka video langsung', 'btn btn-secondary')}`;
    };
    v.addEventListener('error', fail);
    v.addEventListener('ended', onEnd);
    if (/\.m3u8(\?|$)/i.test(url) && !v.canPlayType('application/vnd.apple.mpegurl')) {
        loadHls()
            .then((Hls) => {
                if (Hls && Hls.isSupported()) {
                    state.hls = new Hls();
                    state.hls.loadSource(url);
                    state.hls.attachMedia(v);
                } else v.src = url;
            })
            .catch(fail);
    } else v.src = url;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
}

async function viewWatch(tk, slug, n) {
    view.innerHTML = nav({ title: `Episode ${n}`, back: true }) + `<div class="page">${spinner()}</div>`;
    document.body.classList.add('immersive');
    try {
        let det = null;
        try {
            det = await getDetail('drama', slug);
        } catch (_) {}
        let ep = det && det.episodes ? det.episodes.find((e) => e.episode === n) : null;
        if (!ep) ep = await Api.episode(slug, n, state.lang);
        if (tk !== state.token) return;
        const name = det ? det.name : slug;
        const total = det ? det.total || (det.episodes ? det.episodes.length : n) : n;
        document.title = `${name} episode ${n} · Lakon`;
        remember({ type: 'drama', slug, name, cover: det ? det.cover : '', n });
        const prev = n > 1 ? `<a class="btn btn-secondary" href="#/tonton/${encodeURIComponent(slug)}/${n - 1}">${icon('back', 18)}Sebelumnya</a>` : `<span class="btn btn-secondary is-off">${icon('back', 18)}Sebelumnya</span>`;
        const next = n < total ? `<a class="btn btn-primary" href="#/tonton/${encodeURIComponent(slug)}/${n + 1}">Berikutnya${icon('next', 18)}</a>` : `<span class="btn btn-primary is-off">Berikutnya${icon('next', 18)}</span>`;
        const rangeIndex = Math.floor((n - 1) / 50);
        state.range[slug] = rangeIndex;
        view.innerHTML =
            nav({ title: `Episode ${n}`, back: true }) +
            `<div class="page page-watch">
                <div class="stage"><video id="vid" controls playsinline preload="auto"></video><div class="stage-note" id="vnote" hidden></div></div>
                <div class="watch-info">
                    <a class="title title-link" href="#/drama/${encodeURIComponent(slug)}">${esc(name)}</a>
                    <p class="sub">Episode ${n} dari ${total}</p>
                    <div class="pair">${prev}${next}</div>
                    <h2 class="section">Semua episode</h2>
                    <div id="ranges">${rangeTabs(total, rangeIndex)}</div>
                    <div class="chips" id="chips" data-type="drama" data-slug="${esc(slug)}" data-total="${total}">${chipGrid('drama', slug, total, rangeIndex, n)}</div>
                </div>
            </div>`;
        mountVideo(ep.url, () => {
            if (n < total) go(`tonton/${encodeURIComponent(slug)}/${n + 1}`);
        });
    } catch (e) {
        if (tk !== state.token) return;
        view.innerHTML = nav({ title: `Episode ${n}`, back: true }) + `<div class="page">${errorBox(e.message)}</div>`;
    }
}

function fontSize() {
    return store.get('fs', 18);
}

function applyFont() {
    const el = $('#prose');
    if (el) el.style.fontSize = `${fontSize()}px`;
}

async function viewRead(tk, slug, n) {
    view.innerHTML = nav({ title: `Bab ${n}`, back: true }) + `<div class="page">${spinner()}</div>`;
    try {
        const c = await Api.chapter(slug, n, state.lang);
        if (tk !== state.token) return;
        const key = `${state.lang}:novel:${slug}`;
        const known = state.cache.detail[key];
        remember({ type: 'novel', slug, name: c.name, cover: known ? known.cover : '', n });
        document.title = `${c.name} bab ${n} · Lakon`;
        const paragraphs = c.content
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p) => `<p>${esc(p)}</p>`)
            .join('');
        const total = c.total || n;
        const prev = n > 1 ? `<a class="btn btn-secondary" href="#/baca/${encodeURIComponent(slug)}/${n - 1}">${icon('back', 18)}Sebelumnya</a>` : `<span class="btn btn-secondary is-off">${icon('back', 18)}Sebelumnya</span>`;
        const next = n < total ? `<a class="btn btn-primary" href="#/baca/${encodeURIComponent(slug)}/${n + 1}">Berikutnya${icon('next', 18)}</a>` : `<span class="btn btn-primary is-off">Berikutnya${icon('next', 18)}</span>`;
        const tools = iconButton('minus', 'Perkecil huruf', 'data-act="fs-down"') + iconButton('plus', 'Perbesar huruf', 'data-act="fs-up"');
        view.innerHTML =
            nav({ title: `Bab ${n}`, back: true, trailing: tools }) +
            `<div class="page page-read">
                <a class="title title-link" href="#/novel/${encodeURIComponent(slug)}">${esc(c.name)}</a>
                <p class="sub">Bab ${n} dari ${total}</p>
                <article class="prose" id="prose">${paragraphs}</article>
                <div class="pair">${prev}${next}</div>
            </div>`;
        applyFont();
    } catch (e) {
        if (tk !== state.token) return;
        view.innerHTML = nav({ title: `Bab ${n}`, back: true }) + `<div class="page">${errorBox(e.message)}</div>`;
    }
}

function openSheet() {
    const sheet = $('#sheet');
    const proxy = (() => {
        try {
            return localStorage.getItem('lakon.proxy') || '';
        } catch (_) {
            return '';
        }
    })();
    $('#sheet-body').innerHTML = `
        <div class="sheet-head"><h2>Pengaturan</h2><button class="btn btn-text" data-act="close">Selesai</button></div>
        <h3 class="section">Bahasa konten</h3>
        <div class="group">${Object.entries(LANG_NAMES)
            .map(([k, v]) => `<button class="set-row" data-lang="${k}"><span class="set-title">${v}</span>${state.lang === k ? `<span class="set-on">${icon('check', 18)}</span>` : ''}</button>`)
            .join('')}</div>
        <h3 class="section">Proxy</h3>
        <div class="field"><input id="proxy-input" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://proxy.contoh.workers.dev/?u={url}" value="${esc(proxy)}"></div>
        <p class="hint">Opsional. Pakai {url} sebagai penanda alamat tujuan. Kosongkan untuk memakai proxy bawaan.</p>
        <div class="pair"><button class="btn btn-secondary" data-act="clear-history">Hapus riwayat</button><button class="btn btn-primary" data-act="save-proxy">Simpan proxy</button></div>`;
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
    const el = e.target.closest('[data-act],[data-back],[data-filter],[data-range],[data-lang]');
    if (!el) {
        if (e.target.id === 'sheet') closeSheet();
        return;
    }
    if (el.hasAttribute('data-back')) {
        if (history.length > 1) history.back();
        else go('');
        return;
    }
    if (el.dataset.filter) {
        state.filter = el.dataset.filter;
        const data = state.cache.home[state.lang];
        if (data) drawHome(data);
        return;
    }
    if (el.dataset.range !== undefined) {
        const idx = parseInt(el.dataset.range, 10);
        const chips = $('#chips');
        const slug = chips && chips.dataset.slug ? chips.dataset.slug : view.dataset.slug;
        const type = chips && chips.dataset.type ? chips.dataset.type : view.dataset.type;
        const total = chips && chips.dataset.total ? parseInt(chips.dataset.total, 10) : Math.min((state.cache.detail[`${state.lang}:${type}:${slug}`] || {}).total || 0, 2000);
        state.range[slug] = idx;
        const last = lastOf(type, slug);
        $('#ranges').innerHTML = rangeTabs(total, idx);
        chips.innerHTML = chipGrid(type, slug, total, idx, last ? last.n : 0);
        return;
    }
    if (el.dataset.lang) {
        state.lang = el.dataset.lang;
        store.set('lang', state.lang);
        state.cache = { home: {}, detail: {} };
        Api.clearCache();
        closeSheet();
        render();
        return;
    }
    const act = el.dataset.act;
    if (act === 'retry') render();
    else if (act === 'settings') openSheet();
    else if (act === 'close') closeSheet();
    else if (act === 'fs-up' || act === 'fs-down') {
        const next = Math.min(28, Math.max(14, fontSize() + (act === 'fs-up' ? 2 : -2)));
        store.set('fs', next);
        applyFont();
    } else if (act === 'save-proxy') {
        const value = $('#proxy-input').value.trim();
        if (value && !value.includes('{url}')) {
            toast('Alamat proxy harus memuat {url}');
            return;
        }
        try {
            if (value) localStorage.setItem('lakon.proxy', value);
            else localStorage.removeItem('lakon.proxy');
        } catch (_) {}
        Api.clearCache();
        toast('Proxy disimpan');
    } else if (act === 'clear-history') {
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
