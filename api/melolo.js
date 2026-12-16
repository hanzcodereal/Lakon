const melolo = require('../lib/melolo');

module.exports = async (req, res) => {
    const { action, lang, q, type, slug, n } = req.query;
    try {
        let data;
        if (action === 'home') data = await melolo.home(lang);
        else if (action === 'search') data = await melolo.search(q, lang);
        else if (action === 'detail') data = await melolo.detail(type, slug, lang);
        else if (action === 'episode') data = await melolo.episode(slug, n, lang);
        else if (action === 'chapter') data = await melolo.chapter(slug, n, lang);
        else {
            res.status(400).json({ ok: false, error: 'Aksi tidak dikenal' });
            return;
        }
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
        res.status(200).json({ ok: true, data });
    } catch (e) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(502).json({ ok: false, error: e.message || 'Gagal mengambil data dari Melolo' });
    }
};
