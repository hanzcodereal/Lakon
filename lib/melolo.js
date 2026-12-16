const BASE_URL = 'https://melolo.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const LANGS = new Set(['en', 'id', 'ru', 'th', 'pt', 'jp', 'fr', 'vi', 'es']);

function prefixFor(lang) {
    const clean = String(lang || 'en').trim().toLowerCase();
    if (!clean || clean === 'en' || !LANGS.has(clean)) return '';
    return `/${clean}`;
}

async function fetchRsc(path, lang) {
    const sep = path.includes('?') ? '&' : '?';
    const url = `${BASE_URL}${prefixFor(lang)}${path}${sep}_rsc`;
    const res = await fetch(url, {
        signal: AbortSignal.timeout(20000),
        headers: {
            'User-Agent': UA,
            RSC: '1',
            Accept: 'text/x-component, */*',
            Referer: `${BASE_URL}/`
        }
    });
    if (!res.ok) throw new Error(`Melolo membalas HTTP ${res.status}`);
    return String(await res.text());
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
        const startPos = m.index + m[0].length;
        const buf = Buffer.from(rsc.slice(startPos), 'utf8');
        chunks.set(`$${m[1]}`, buf.subarray(0, byteLen).toString('utf8'));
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
        genres: Array.isArray(item.genre_list) ? item.genre_list.map((g) => ((g && g.name) || '').trim()).filter(Boolean) : [],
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

async function home(lang) {
    const items = collectItems(await fetchRsc('/', lang));
    if (!items.length) throw new Error('Data beranda tidak ditemukan');
    return {
        dramas: items.filter((x) => x.type === 'drama'),
        novels: items.filter((x) => x.type === 'novel')
    };
}

async function search(query, lang) {
    const q = String(query || '').trim();
    if (!q) return [];
    const rsc = await fetchRsc(`/search?q=${encodeURIComponent(q)}`, lang);
    let results = [];
    const pdIdx = rsc.indexOf('"page_data":[');
    if (pdIdx !== -1) {
        const arr = extractBalancedJson(rsc, pdIdx + '"page_data":'.length);
        if (Array.isArray(arr)) results = arr.map(mapItem).filter(Boolean);
    }
    if (!results.length) results = collectItems(rsc);
    return results;
}

async function detail(type, slug, lang) {
    const folder = type === 'novel' ? 'novels' : 'dramas';
    const rsc = await fetchRsc(`/${folder}/${encodeURIComponent(slug)}`, lang);
    let target = collectItems(rsc).find((x) => x.slug === slug) || null;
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

async function episode(slug, num, lang) {
    const n = Math.max(1, parseInt(num, 10) || 1);
    const rsc = await fetchRsc(`/dramas/${encodeURIComponent(slug)}/ep${n}`, lang);
    const items = collectItems(rsc);
    const target = items.find((x) => x.slug === slug && x.episodes && x.episodes.length) || items.find((x) => x.slug === slug);
    const episodes = target && target.episodes && target.episodes.length ? target.episodes : episodeListFrom(rsc);
    const found = episodes.find((e) => e.episode === n);
    if (!found) throw new Error(`Episode ${n} tidak ditemukan`);
    return found;
}

async function chapter(slug, num, lang) {
    const n = Math.max(1, parseInt(num, 10) || 1);
    const rsc = await fetchRsc(`/novels/${encodeURIComponent(slug)}/chapter-${n}`, lang);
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

module.exports = { home, search, detail, episode, chapter };
