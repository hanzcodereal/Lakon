const BASE_URL = 'https://melolo.com';
const LANGS = new Set(['en', 'id', 'ru', 'th', 'pt', 'jp', 'fr', 'vi', 'es']);
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const memory = new Map();
let lastGood = 0;

const builtin = [
    (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
    (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
    (u) => `https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(u)}`
];

function proxies() {
    let custom = '';
    try {
        custom = (localStorage.getItem('lakon.proxy') || '').trim();
    } catch (_) {}
    const list = [];
    if (custom && custom.includes('{url}')) {
        list.push((u) => custom.replace('{url}', encodeURIComponent(u)));
    }
    return list.concat(builtin);
}

export function prefixFor(lang) {
    const clean = String(lang || 'en').trim().toLowerCase();
    if (!clean || clean === 'en' || !LANGS.has(clean)) return '';
    return `/${clean}`;
}

async function pull(url, make) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 18000);
    try {
        const res = await fetch(make(url), { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
    } finally {
        clearTimeout(timer);
    }
}

function flightFromHtml(html) {
    const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
    let out = '';
    let m;
    while ((m = re.exec(html)) !== null) {
        try {
            out += JSON.parse(m[1]);
        } catch (_) {}
    }
    return out;
}

async function fetchFlight(path, lang) {
    const url = `${BASE_URL}${prefixFor(lang)}${path}`;
    if (memory.has(url)) return memory.get(url);
    const list = proxies();
    const order = list.map((_, i) => i).sort((a, b) => (a === lastGood ? -1 : b === lastGood ? 1 : a - b));
    for (const i of order) {
        try {
            const html = await pull(url, list[i]);
            const text = flightFromHtml(html) || html;
            if (text.length < 200) throw new Error('empty');
            lastGood = i;
            memory.set(url, text);
            if (memory.size > 24) memory.delete(memory.keys().next().value);
            return text;
        } catch (_) {}
    }
    throw new Error('Tidak bisa terhubung ke Melolo lewat proxy yang tersedia');
}

function extractBalancedJson(str, startIdx) {
    const open = str[startIdx];
    const close = open === '{' ? '}' : ']';
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = startIdx; i < str.length; i++) {
        const ch = str[i];
        if (escape) {
            escape = false;
            continue;
        }
        if (ch === '\\') {
            escape = true;
            continue;
        }
        if (ch === '"') {
            inString = !inString;
            continue;
        }
        if (inString) continue;
        if (ch === open) depth++;
        else if (ch === close) {
            depth--;
            if (depth === 0) {
                try {
                    return JSON.parse(str.slice(startIdx, i + 1));
                } catch (_) {
                    return null;
                }
            }
        }
    }
    return null;
}

function parseTextChunks(rsc) {
    const chunks = new Map();
    const re = /^([0-9a-f]+):T([0-9a-f]+),/gm;
    let m;
    while ((m = re.exec(rsc)) !== null) {
        const byteLen = parseInt(m[2], 16);
        const bytes = encoder.encode(rsc.slice(m.index + m[0].length, m.index + m[0].length + byteLen + 8));
        chunks.set(`$${m[1]}`, decoder.decode(bytes.subarray(0, byteLen)));
    }
    return chunks;
}

function mapItem(item) {
    if (!item || typeof item !== 'object') return null;
    const isDrama = Boolean(item.series_slug || item.type === 'series' || item.episode_list);
    const slug = item.series_slug || item.novels_slug || '';
    if (!slug || !item.name) return null;
    const out = {
        type: isDrama ? 'drama' : 'novel',
        name: item.name,
        slug,
        cover: item.cover_url || '',
        rating: item.rating || null,
        total: item.episode_num || (Array.isArray(item.episode_list) ? item.episode_list.length : null),
        genres: Array.isArray(item.genre_list) ? item.genre_list.map((g) => (g.name || '').trim()).filter(Boolean) : [],
        desc: item.short_desc || item.desc || ''
    };
    if (Array.isArray(item.episode_list) && item.episode_list.length > 0) {
        out.episodes = item.episode_list.map((ep) => ({ episode: Number(ep.episode_id), url: ep.url }));
    }
    return out;
}

function episodeListFrom(rsc) {
    const marker = '"episode_list":[';
    const lists = [];
    let pos = 0;
    while (true) {
        const idx = rsc.indexOf(marker, pos);
        if (idx === -1) break;
        const arr = extractBalancedJson(rsc, idx + '"episode_list":'.length);
        if (Array.isArray(arr) && arr.length > 0 && arr[0] && arr[0].url) {
            lists.push(arr.map((ep) => ({ episode: Number(ep.episode_id), url: ep.url })));
        }
        pos = idx + marker.length;
    }
    if (!lists.length) return [];
    lists.sort((a, b) => b.length - a.length);
    return lists[0];
}

function collectItems(rsc) {
    const map = new Map();
    const re = /"cover_url":"https?:\/\/[^"]+"/g;
    let m;
    while ((m = re.exec(rsc)) !== null) {
        const braceIdx = rsc.lastIndexOf('{', m.index);
        if (braceIdx === -1 || m.index - braceIdx > 200) continue;
        const mapped = mapItem(extractBalancedJson(rsc, braceIdx));
        if (mapped) {
            const key = `${mapped.type}:${mapped.slug}`;
            const prev = map.get(key);
            if (!prev || (mapped.episodes ? mapped.episodes.length : 0) > (prev.episodes ? prev.episodes.length : 0)) {
                map.set(key, mapped);
            }
        }
    }
    return [...map.values()];
}

export async function home(lang) {
    const rsc = await fetchFlight('/', lang);
    const items = collectItems(rsc);
    if (!items.length) throw new Error('Data beranda tidak ditemukan');
    return {
        dramas: items.filter((x) => x.type === 'drama'),
        novels: items.filter((x) => x.type === 'novel')
    };
}

export async function search(query, lang) {
    const q = String(query || '').trim();
    if (!q) return [];
    const rsc = await fetchFlight(`/search?q=${encodeURIComponent(q)}`, lang);
    let results = [];
    const pdIdx = rsc.indexOf('"page_data":[');
    if (pdIdx !== -1) {
        const arr = extractBalancedJson(rsc, pdIdx + '"page_data":'.length);
        if (Array.isArray(arr)) results = arr.map(mapItem).filter(Boolean);
    }
    if (!results.length) results = collectItems(rsc);
    return results;
}

export async function detail(type, slug, lang) {
    const folder = type === 'novel' ? 'novels' : 'dramas';
    const rsc = await fetchFlight(`/${folder}/${encodeURIComponent(slug)}`, lang);
    const items = collectItems(rsc);
    let target = items.find((x) => x.slug === slug) || null;
    if (!target) {
        const idx = rsc.indexOf('"novelsObj":{');
        if (idx !== -1) {
            const obj = extractBalancedJson(rsc, idx + '"novelsObj":'.length);
            if (obj) target = mapItem(obj);
        }
    }
    if (!target) throw new Error('Detail tidak ditemukan');
    const allNum = rsc.match(/"all_num":(\d+)/);
    if (allNum && !target.total) target.total = Number(allNum[1]);
    if (type !== 'novel' && (!target.episodes || !target.episodes.length)) {
        const list = episodeListFrom(rsc);
        if (list.length) target.episodes = list;
    }
    if (target.episodes && target.episodes.length) target.total = target.episodes.length;
    return target;
}

export async function episode(slug, num, lang) {
    const n = Math.max(1, parseInt(num, 10) || 1);
    const rsc = await fetchFlight(`/dramas/${encodeURIComponent(slug)}/ep${n}`, lang);
    const items = collectItems(rsc);
    const target = items.find((x) => x.slug === slug && x.episodes && x.episodes.length) || items.find((x) => x.slug === slug);
    const episodes = target && target.episodes && target.episodes.length ? target.episodes : episodeListFrom(rsc);
    const found = episodes.find((e) => e.episode === n) || null;
    if (!found) throw new Error(`Episode ${n} tidak ditemukan`);
    return found;
}

export async function chapter(slug, num, lang) {
    const n = Math.max(1, parseInt(num, 10) || 1);
    const rsc = await fetchFlight(`/novels/${encodeURIComponent(slug)}/chapter-${n}`, lang);
    const chunks = parseTextChunks(rsc);
    const objIdx = rsc.indexOf('"novelsObj":{');
    if (objIdx === -1) throw new Error('Data bab tidak ditemukan');
    const obj = extractBalancedJson(rsc, objIdx + '"novelsObj":'.length);
    if (!obj) throw new Error('Data bab tidak ditemukan');
    const epKey = Object.keys(obj.episode || {}).find((k) => /^episode_\d+$/i.test(k));
    const refId = epKey ? obj.episode[epKey] : '';
    const content = refId && chunks.has(refId) ? chunks.get(refId) : typeof refId === 'string' && !refId.startsWith('$') ? refId : '';
    if (!content) throw new Error('Teks bab kosong atau belum tersedia');
    return { name: obj.name || slug, slug, chapter: n, total: obj.episode_num || null, content };
}

export function clearCache() {
    memory.clear();
}
