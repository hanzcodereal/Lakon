const PATHS = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    link: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>'
};

export function icon(name, size = 20) {
    return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
}

export const mark = (size = 28) =>
    `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 256 256" aria-hidden="true"><path d="M63 52H107V160H157L193 182L157 204H63Z" fill="currentColor" stroke="currentColor" stroke-width="10" stroke-linejoin="round"/></svg>`;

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
    jp: '日本語'
};

export function countLabel(item) {
    if (!item.total) return '';
    return item.type === 'drama' ? `${item.total} episode` : `${item.total} bab`;
}

export function metaLine(item) {
    const parts = [item.type === 'drama' ? 'Drama' : 'Novel'];
    const count = countLabel(item);
    if (count) parts.push(count);
    return parts.join(' · ');
}

export function cover(item, cls = '') {
    const initial = esc((item.name || '?').trim().charAt(0).toUpperCase());
    const img = item.cover
        ? `<img src="${esc(item.cover)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
        : '';
    return `<span class="cover ${cls}" data-initial="${initial}">${img}</span>`;
}

export function posterCard(item) {
    return `<a class="poster" href="#/${item.type}/${encodeURIComponent(item.slug)}">
        ${cover(item)}
        <span class="poster-title">${esc(item.name)}</span>
        <span class="poster-meta">${esc(metaLine(item))}</span>
    </a>`;
}

export function listRow(item) {
    const rating = item.rating ? `<span class="rate">${icon('star', 12)}${esc(item.rating)}</span>` : '';
    const genres = item.genres.slice(0, 3).join(' · ');
    return `<a class="row-item" href="#/${item.type}/${encodeURIComponent(item.slug)}">
        ${cover(item, 'cover-s')}
        <span class="row-body">
            <span class="row-title">${esc(item.name)}</span>
            <span class="row-sub">${esc(metaLine(item))}${rating ? ' ' + rating : ''}</span>
            ${genres ? `<span class="row-sub">${esc(genres)}</span>` : ''}
        </span>
        ${icon('next', 18)}
    </a>`;
}

export function spinner(label = 'Memuat') {
    return `<div class="state"><span class="spin" role="status" aria-label="${esc(label)}"></span></div>`;
}

export function errorBox(message) {
    return `<div class="state state-msg">
        <p class="state-title">Gagal memuat</p>
        <p class="state-text">${esc(message)}</p>
        <button class="btn btn-secondary" data-act="retry">Coba lagi</button>
        <button class="btn btn-text" data-act="settings">Atur proxy</button>
    </div>`;
}

export function emptyBox(title, text) {
    return `<div class="state state-msg"><p class="state-title">${esc(title)}</p><p class="state-text">${esc(text)}</p></div>`;
}
