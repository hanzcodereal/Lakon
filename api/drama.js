const pine = require('../lib/pinedrama');

function toItem(c) {
    return {
        type: 'drama',
        slug: c.id,
        name: c.title,
        cover: c.cover,
        total: c.episodeCount || null,
        genres: c.tags || [],
        views: c.views || 0,
        hot: Boolean(c.hot),
        isNew: Boolean(c.new)
    };
}

module.exports = async (req, res) => {
    const { action, lang, q, id, cursor } = req.query;
    try {
        let data;
        let cache = 's-maxage=300, stale-while-revalidate=600';
        if (action === 'home') {
            if (cursor) {
                const page = await pine.browse({ cursor, lang });
                data = { featured: [], collections: page.collections.map(toItem), cursor: page.cursor, hasMore: page.hasMore };
            } else {
                const page = await pine.home({ lang });
                data = { featured: page.featured.map(toItem), collections: page.collections.map(toItem), cursor: page.cursor, hasMore: page.hasMore };
            }
        } else if (action === 'search') {
            const found = await pine.search(String(q || '').slice(0, 80), { limit: 24, lang });
            data = { suggestions: found.suggestions.slice(0, 8), results: found.results.map(toItem) };
        } else if (action === 'detail') {
            const info = await pine.details(id, { lang });
            data = {
                item: info.collection ? toItem(info.collection) : null,
                episodes: info.episodes.map((e) => ({ id: e.id, number: e.number }))
            };
        } else if (action === 'stream') {
            const video = await pine.stream(id, lang);
            if (!video || !video.playUrl) throw new Error('Video tidak tersedia');
            data = { url: video.playUrl, title: video.title, duration: video.duration };
            cache = 'no-store';
        } else {
            res.status(400).json({ ok: false, error: 'Aksi tidak dikenal' });
            return;
        }
        res.setHeader('Cache-Control', cache);
        res.status(200).json({ ok: true, data });
    } catch (e) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(502).json({ ok: false, error: e.message || 'Gagal mengambil data' });
    }
};
