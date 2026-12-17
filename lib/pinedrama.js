const BASE_URL = 'https://api.tiktokv.com';
const USER_AGENT = 'com.ss.android.ttmd.video/48.1.5 (Linux; U; Android 14; en_US; Pixel 8; Build/AP2A; Cronet/119.0.6045.193)';
const COMMON_PARAMS = {
  aid: '845221',
  app_name: 'tiktok_drama',
  version_code: '2024801050',
  version_name: '48.1.5',
  manifest_version_code: '2024801050',
  update_version_code: '2024801050',
  os: 'android',
  os_version: '14',
  device_type: 'Pixel 8',
  device_brand: 'Google',
  channel: 'googleplay',
  language: 'en',
  region: 'US',
  device_id: '7000000000000000000',
  iid: '7000000000000000001',
  openudid: '0123456789abcdef',
  resolution: '1080*2400',
  dpi: '420'
};
const APP_LANGS = new Set(['id', 'en', 'es', 'pt', 'fr', 'vi', 'th', 'ru', 'ja']);
const CATALOG_TTL = 10 * 60 * 1000;
const PAGE_SIZE = 20;
const collectionCache = new Map();
const catalogs = new Map();

function langQuery(lang) {
  return APP_LANGS.has(lang) ? { app_language: lang } : {};
}

function preserveIds(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      let j = i;
      while (j < text.length && text[j] >= '0' && text[j] <= '9') j++;
      const token = text.slice(i, j);
      const prev = text[i - 1];
      const next = text[j];
      const decimalNeighbor = next === '.' || next === 'e' || next === 'E' || prev === '.' || prev === 'e' || prev === 'E';
      if (token.length >= 16 && prev !== '-' && !decimalNeighbor) out += `"${token}"`;
      else out += token;
      i = j - 1;
      continue;
    }
    out += ch;
  }
  return JSON.parse(out);
}

function toIdString(value) {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) throw new Error('Pass 64-bit IDs as strings');
  const id = String(value ?? '').trim();
  if (!/^\d{1,19}$/.test(id)) throw new Error(`Invalid ID: ${value}`);
  return id;
}

async function api(path, { method = 'GET', body, query, retries = 3 } = {}) {
  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries({ ...COMMON_PARAMS, ...query })) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
        },
        body,
        signal: AbortSignal.timeout(15000)
      });
      const text = await response.text();
      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
        if (![429, 500, 502, 503, 504].includes(response.status)) throw error;
        lastError = error;
      } else {
        const data = preserveIds(text);
        if (data && typeof data === 'object' && 'status_code' in data && Number(data.status_code) !== 0) {
          const error = new Error(`Sumber data menolak permintaan (${data.status_code})`);
          error.code = data.status_code;
          error.response = data;
          throw error;
        }
        return data;
      }
    } catch (error) {
      if (error && error.response) throw error;
      lastError = error;
    }
    if (attempt < retries) await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
  }
  throw lastError;
}

function normalizeCollection(item) {
  const tags = Array.isArray(item.theme_tag_list) ? item.theme_tag_list.map((tag) => String(tag.name ?? '')).filter(Boolean) : [];
  const cover = item.cover?.url_list?.[0] ?? '';
  const id = String(item.collection_id_str ?? item.collection_id ?? '');
  return {
    id,
    title: String(item.title ?? ''),
    cover,
    category: item.category ?? null,
    categories: String(item.categories ?? ''),
    tags,
    episodeCount: Number(item.num_videos ?? item.full_video_ids?.length ?? 0),
    views: Number(item.num_watched ?? 0),
    limitedFree: Boolean(item.is_limited_free),
    hot: Boolean(item.label_hot),
    new: Boolean(item.label_new),
    ...(Array.isArray(item.full_video_ids) ? { fullVideoIds: item.full_video_ids.map(String) } : {})
  };
}

function cacheCollections(collections, lang) {
  for (const item of collections) if (item.id) collectionCache.set(`${lang || ''}:${item.id}`, item);
}

function normalizeFilters(groups) {
  const result = [];
  for (let index = 0; index < (groups ?? []).length; index++) {
    const raw = groups[index]?.category_filters ?? [];
    const groupKey = String(raw[0]?.name_en ?? index);
    for (const item of raw) {
      if (!item.category_id) continue;
      result.push({
        group: groupKey,
        groupIndex: index,
        id: String(item.category_id),
        type: item.filter_type ?? null,
        name: String(item.name ?? ''),
        nameEn: String(item.name_en ?? ''),
        ...(item.recent_days !== undefined ? { recentDays: Number(item.recent_days) } : {})
      });
    }
  }
  return result;
}

function normalizeVideo(item) {
  const aweme = item?.video?.aweme ?? item?.aweme ?? item?.video ?? item ?? {};
  const video = aweme.video ?? {};
  const playUrls = (video.play_addr?.url_list ?? []).map(String);
  const h264Urls = (video.play_addr_h264?.url_list ?? []).map(String);
  const formatUrls = [];
  const formats = (video.bit_rate ?? []).map((entry) => {
    const urls = (entry.play_addr?.url_list ?? []).map(String);
    formatUrls.push(...urls);
    return {
      quality: String(entry.gear_name ?? ''),
      bitrate: entry.bit_rate ?? null,
      fps: entry.fps ?? null,
      codec: entry.is_bytevc1 ? 'bytevc1' : 'h264',
      size: entry.play_addr?.data_size ?? null,
      width: entry.play_addr?.width ?? null,
      height: entry.play_addr?.height ?? null,
      urls
    };
  }).filter((entry) => entry.urls.length);
  const stats = aweme.statistics ?? {};
  const author = aweme.author ?? {};
  return {
    id: String(aweme.aweme_id ?? item?.video_id ?? ''),
    collectionId: String(item?.collection_id ?? ''),
    title: String(aweme.desc ?? aweme.preview_title ?? ''),
    duration: video.duration ?? aweme.duration ?? null,
    cover: String(video.cover?.url_list?.[0] ?? video.origin_cover?.url_list?.[0] ?? ''),
    playUrl: playUrls[0] ?? h264Urls[0] ?? formatUrls[0] ?? '',
    playUrls,
    h264Urls,
    formats,
    author: {
      id: String(author.uid ?? ''),
      username: String(author.unique_id ?? ''),
      nickname: String(author.nickname ?? '')
    },
    stats: {
      plays: Number(stats.play_count ?? 0),
      likes: Number(stats.digg_count ?? 0),
      comments: Number(stats.comment_count ?? 0),
      shares: Number(stats.share_count ?? 0),
      collects: Number(stats.collect_count ?? 0)
    }
  };
}

async function landing(lang) {
  const data = await api('/tiktok/v1/paid_content/mini_drama/guest_landing', { query: langQuery(lang) });
  const collections = (data.collections ?? []).map(normalizeCollection);
  cacheCollections(collections, lang);
  return collections;
}

async function browse({ cursor, count = PAGE_SIZE, lang } = {}) {
  const payload = { count };
  if (cursor) payload.cursor = String(cursor);
  const data = await api('/tiktok/md/mini_drama/category_filter/v1/', {
    method: 'POST',
    query: langQuery(lang),
    body: JSON.stringify(payload)
  });
  const collections = (data.collections ?? []).map(normalizeCollection);
  cacheCollections(collections, lang);
  return {
    collections,
    filters: normalizeFilters(data.category_filter_lists),
    cursor: String(data.cursor ?? ''),
    hasMore: Boolean(data.has_more)
  };
}

async function home({ count = PAGE_SIZE, cursor, lang } = {}) {
  const [featured, page] = await Promise.all([landing(lang), browse({ count, cursor, lang })]);
  return {
    featured,
    collections: page.collections,
    filters: page.filters,
    cursor: page.cursor,
    hasMore: page.hasMore
  };
}

async function episodePanel(collectionId) {
  const id = toIdString(collectionId);
  const data = await api('/tiktok/md/collection/episode_panel/v1/', { query: { collection_id: id } });
  return {
    collectionId: id,
    creatorUid: String(data.creator_uid ?? ''),
    shortCutNumber: Number(data.short_cut_num ?? 0),
    purchaseSchema: String(data.purchase_schema ?? ''),
    episodes: (data.episode_list ?? []).map((episode) => ({
      id: String(episode.video_id ?? ''),
      number: episode.num ?? episode.seq_id ?? null,
      seqId: episode.seq_id ?? null,
      paid: Boolean(episode.is_paid),
      purchased: Boolean(episode.has_purchased),
      limitedFree: Boolean(episode.is_limited_free),
      intro: Boolean(episode.is_intro)
    }))
  };
}

async function details(collectionId, { includeMeta = true, lang } = {}) {
  const id = toIdString(collectionId);
  const panelPromise = episodePanel(id);
  let collection = collectionCache.get(`${lang || ''}:${id}`) ?? null;
  if (includeMeta && !collection) {
    const [landingResult, browseResult] = await Promise.allSettled([landing(lang), browse({ lang })]);
    if (landingResult.status === 'fulfilled') collection = landingResult.value.find((item) => item.id === id) ?? collection;
    if (!collection && browseResult.status === 'fulfilled') collection = browseResult.value.collections.find((item) => item.id === id) ?? collection;
  }
  const panel = await panelPromise;
  return { ...panel, collection };
}

async function videoByIds(videoIds, lang) {
  const ids = (Array.isArray(videoIds) ? videoIds : [videoIds]).map(toIdString);
  if (!ids.length) return [];
  const videos = [];
  for (let start = 0; start < ids.length; start += 5) {
    const chunk = ids.slice(start, start + 5);
    const data = await api('/tiktok/v1/paid_content/mini_drama/video_by_ids', {
      method: 'POST',
      query: langQuery(lang),
      body: `{"video_ids":[${chunk.join(',')}]}`
    });
    videos.push(...(data.video_list ?? []).map(normalizeVideo));
    if (start + 5 < ids.length) await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return videos;
}

async function stream(videoId, lang) {
  const videos = await videoByIds(videoId, lang);
  return videos[0] ?? null;
}

async function suggestionLists(keyword, lang) {
  const query = String(keyword ?? '').trim();
  if (!query) throw new Error('keyword required');
  const [sugResult, guideResult] = await Promise.allSettled([
    api('/aweme/v1/search/drama/sug/', { query: { keyword: query, ...langQuery(lang) } }),
    api('/aweme/v1/search/drama/suggest/guide/', { query: { keyword: query, ...langQuery(lang) } })
  ]);
  const sug = sugResult.status === 'fulfilled'
    ? (sugResult.value.sug_list ?? []).map((item) => String(item.content ?? item.word ?? '')).filter(Boolean)
    : [];
  const guide = guideResult.status === 'fulfilled'
    ? (guideResult.value.suggest_words?.words ?? []).map((item) => String(item.word ?? '')).filter(Boolean)
    : [];
  return { query, sug, guide };
}

async function suggest(keyword, lang) {
  const { query, sug, guide } = await suggestionLists(keyword, lang);
  return { query, suggestions: [...new Set([...sug, ...guide])], sug, guide };
}

function catalogState(lang) {
  const key = lang || '';
  let state = catalogs.get(key);
  if (!state || Date.now() - state.at > CATALOG_TTL) {
    state = { at: Date.now(), items: [], seen: new Set(), cursor: '', pages: 0, complete: false };
    catalogs.set(key, state);
  }
  return state;
}

async function extendCatalog(lang, pages) {
  const state = catalogState(lang);
  for (let i = 0; i < pages && !state.complete; i++) {
    const page = await browse({ cursor: state.cursor || undefined, lang });
    state.pages++;
    for (const item of page.collections) {
      if (state.seen.has(item.id)) continue;
      state.seen.add(item.id);
      state.items.push(item);
    }
    state.cursor = page.cursor;
    if (!page.hasMore || !page.cursor) state.complete = true;
  }
  return state;
}

function fold(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function rank(items, phrase, strict = false) {
  const query = fold(phrase);
  const all = query.split(' ').filter(Boolean);
  const terms = all.filter((term) => term.length >= 2);
  const useTerms = terms.length ? terms : all;
  if (!useTerms.length) return [];
  const scored = [];
  for (const item of items) {
    const words = fold(item.title).split(' ').filter(Boolean);
    const title = words.join(' ');
    const body = fold(`${item.categories} ${item.tags.join(' ')}`).split(' ').filter(Boolean);
    let score = 0;
    let hits = 0;
    for (const term of useTerms) {
      let weight = 0;
      if (words.includes(term)) weight = 4;
      else if (term.length >= 3 && words.some((w) => w.startsWith(term))) weight = 3;
      else if (term.length >= 4 && title.includes(term)) weight = 2;
      else if (body.some((w) => w === term || (term.length >= 3 && w.startsWith(term)))) weight = 1;
      if (weight) {
        score += weight;
        hits++;
      }
    }
    if (!hits) continue;
    const complete = hits === useTerms.length;
    if (strict && !complete) continue;
    if (!complete && (useTerms.length < 2 || hits * 2 < useTerms.length || score < 4)) continue;
    if (title.includes(query)) score += 6;
    scored.push({ item, score, complete });
  }
  scored.sort((a, b) => Number(b.complete) - Number(a.complete) || b.score - a.score || b.item.views - a.item.views);
  return scored.map((entry) => entry.item);
}

async function search(keyword, { limit = 20, maxPages = 20, lang, includeSuggestions = true } = {}) {
  const query = String(keyword ?? '').trim();
  if (!query) throw new Error('keyword required');
  const suggestionPromise = includeSuggestions
    ? suggest(query, lang).catch(() => ({ query, suggestions: [], sug: [], guide: [] }))
    : Promise.resolve({ query, suggestions: [], sug: [], guide: [] });

  let state = catalogState(lang);
  let matches = [];
  try {
    state = await extendCatalog(lang, 4);
    matches = rank(state.items, query);
    while (matches.length < limit && !state.complete && state.pages < maxPages) {
      state = await extendCatalog(lang, 2);
      matches = rank(state.items, query);
    }
  } catch (error) {
    if (!state.items.length) throw error;
    matches = rank(state.items, query);
  }

  const suggestionData = await suggestionPromise;
  const results = [];
  const used = new Set();
  const pushAll = (list) => {
    for (const item of list) {
      if (results.length >= limit) break;
      if (used.has(item.id)) continue;
      used.add(item.id);
      results.push(item);
    }
  };
  pushAll(matches);
  if (results.length < 5) {
    for (const guideTitle of suggestionData.guide.slice(0, 3)) {
      if (results.length >= limit) break;
      pushAll(rank(state.items, guideTitle, true));
    }
  }

  return {
    query,
    suggestions: suggestionData.suggestions,
    results,
    count: results.length,
    scannedCollections: state.items.length,
    searchedPages: state.pages
  };
}

module.exports = { landing, browse, home, episodePanel, details, videoByIds, stream, suggest, search };
