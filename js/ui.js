const PATHS = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'
};

export function icon(name, size = 20) {
    return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
}

export function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const LANG_NAMES = {
    id: 'Indonesia',
    en: 'English',
    es: 'Español',
    pt: 'Português',
    fr: 'Français',
    vi: 'Tiếng Việt',
    th: 'ไทย',
    ru: 'Русский',
    ja: '日本語'
};

export function formatViews(n) {
    if (!n) return '';
    if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace('.', ',')} jt`;
    if (n >= 1000) return `${Math.round(n / 1000)} rb`;
    return String(n);
}

export function timeAgo(at) {
    const seconds = Math.max(0, (Date.now() - at) / 1000);
    if (seconds < 60) return 'Baru saja';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} menit lalu`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} jam lalu`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Kemarin';
    if (days < 7) return `${days} hari lalu`;
    return new Date(at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function metaLine(item) {
    const parts = [];
    if (item.total) parts.push(`${item.total} episode`);
    if (item.isNew) parts.push('Baru');
    else if (item.hot) parts.push('Populer');
    return parts.length ? parts.join(' · ') : 'Drama';
}

export function cover(item, cls = '') {
    const initial = esc((item.name || '?').trim().charAt(0).toUpperCase());
    const img = item.cover
        ? `<img src="${esc(item.cover)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
        : '';
    return `<span class="cover ${cls}" data-initial="${initial}">${img}</span>`;
}

export function watchHref(slug, n) {
    return n ? `#/tonton/${encodeURIComponent(slug)}/${n}` : `#/tonton/${encodeURIComponent(slug)}`;
}

export function posterCard(item) {
    return `<a class="poster" href="${watchHref(item.slug)}">
        ${cover(item)}
        <span class="poster-title">${esc(item.name)}</span>
        <span class="poster-meta">${esc(metaLine(item))}</span>
    </a>`;
}

export function listRow(item) {
    const views = formatViews(item.views);
    const second = item.genres.length ? item.genres.slice(0, 3).join(' · ') : views ? `${views} tayangan` : '';
    return `<a class="row-item" href="${watchHref(item.slug)}">
        ${cover(item, 'cover-s')}
        <span class="row-body">
            <span class="row-title">${esc(item.name)}</span>
            <span class="row-sub">${esc(metaLine(item))}</span>
            ${second ? `<span class="row-sub">${esc(second)}</span>` : ''}
        </span>
        ${icon('next', 18)}
    </a>`;
}

export function spinner(label = 'Memuat') {
    return `<div class="state"><span class="spin" role="status" aria-label="${esc(label)}"></span></div>`;
}

export function errorBox(message) {
    return `<div class="state">
        <p class="state-title">Gagal memuat</p>
        <p class="state-text">${esc(message)}</p>
        <button class="btn btn-secondary" data-act="retry">Coba lagi</button>
    </div>`;
}

export function emptyBox(title, text, iconName = '') {
    return `<div class="state">${iconName ? `<span class="state-icon">${icon(iconName, 28)}</span>` : ''}<p class="state-title">${esc(title)}</p><p class="state-text">${esc(text)}</p></div>`;
}
