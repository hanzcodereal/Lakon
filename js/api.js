async function call(params) {
    const res = await fetch(`api/melolo?${new URLSearchParams(params)}`);
    let body = null;
    try {
        body = await res.json();
    } catch (_) {}
    if (!res.ok || !body || !body.ok) {
        throw new Error(body && body.error ? body.error : 'Tidak bisa terhubung ke server');
    }
    return body.data;
}

export const home = (lang) => call({ action: 'home', lang });
export const search = (q, lang) => call({ action: 'search', q, lang });
export const detail = (type, slug, lang) => call({ action: 'detail', type, slug, lang });
export const episode = (slug, n, lang) => call({ action: 'episode', slug, n, lang });
export const chapter = (slug, n, lang) => call({ action: 'chapter', slug, n, lang });
