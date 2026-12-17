async function call(params) {
    const res = await fetch(`api/drama?${new URLSearchParams(params)}`);
    let body = null;
    try {
        body = await res.json();
    } catch (_) {}
    if (!res.ok || !body || !body.ok) {
        throw new Error(body && body.error ? body.error : 'Tidak bisa terhubung ke server');
    }
    return body.data;
}

export const home = (lang, cursor) => call(cursor ? { action: 'home', lang, cursor } : { action: 'home', lang });
export const search = (q, lang) => call({ action: 'search', q, lang });
export const detail = (id, lang) => call({ action: 'detail', id, lang });
export const stream = (id, lang) => call({ action: 'stream', id, lang });
