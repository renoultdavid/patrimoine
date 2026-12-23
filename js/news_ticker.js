/* ==================== BANDEAU FLASH ACTUS ÉCO (STYLE CNEWS / BLOOMBERG) ==================== */
(function () {
  const FEEDS = [
    { source: 'BFM Éco', url: 'https://www.bfmtv.com/rss/economie/', color: '#38BDF8' },
    { source: 'BFM Patrimoine', url: 'https://www.bfmtv.com/rss/economie/patrimoine/', color: '#10B981' },
    { source: 'BFM Entreprises', url: 'https://www.bfmtv.com/rss/economie/entreprises/', color: '#F59E0B' },
    { source: 'Franceinfo Éco', url: 'https://www.francetvinfo.fr/economie.rss', color: '#A78BFA' },
  ];

  let items = [];
  let idx = 0;
  let timer = null;
  let paused = false;

  function relTimeFr(dateStr) {
    const t = new Date(dateStr).getTime();
    if (!t || Number.isNaN(t)) return '';
    const min = Math.max(1, Math.round((Date.now() - t) / 60000));
    if (min < 60) return `il y a ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `il y a ${h} h`;
    return `il y a ${Math.round(h / 24)} j`;
  }

  function parseRssXml(xmlText, source, color) {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    return Array.from(doc.querySelectorAll('item'))
      .slice(0, 10)
      .map((el) => {
        const title = el.querySelector('title')?.textContent?.trim() || '';
        const link = el.querySelector('link')?.textContent?.trim() || '#';
        const pubDate = el.querySelector('pubDate')?.textContent?.trim() || '';
        if (!title) return null;
        return { title, link, pubDate, ts: new Date(pubDate || 0).getTime() || 0, source, color };
      })
      .filter(Boolean);
  }

  async function fetchFeed(feed) {
    // 1) allorigins XML direct
    try {
      const r = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(feed.url)}`, { cache: 'no-store' });
      if (r.ok) {
        const txt = await r.text();
        if (txt && txt.includes('<item')) {
          return parseRssXml(txt, feed.source, feed.color);
        }
      }
    } catch (_) {}

    // 2) Secours rss2json
    const r2 = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`, { cache: 'no-store' });
    if (!r2.ok) throw new Error('rss fail');
    const data = await r2.json();
    if (data.status !== 'ok' || !Array.isArray(data.items)) throw new Error('rss invalid');
    return data.items.slice(0, 10).map((it) => ({
      title: it.title || '',
      link: it.link || '#',
      pubDate: it.pubDate || '',
      ts: new Date(it.pubDate || 0).getTime() || 0,
      source: feed.source,
      color: feed.color,
    })).filter((x) => x.title);
  }

  function injectBar() {
    if (document.getElementById('eco-news-ticker')) return document.getElementById('eco-news-ticker');
    const anchor =
      document.querySelector('.topbar') ||
      document.querySelector('.main-header') ||
      document.querySelector('main');
    if (!anchor) return null;

    const bar = document.createElement('div');
    bar.id = 'eco-news-ticker';
    bar.style.cssText =
      'display:flex;align-items:center;gap:10px;padding:7px 14px;margin:0 0 10px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.18);font-size:12.5px;overflow:hidden;min-height:36px;';
    bar.innerHTML = `
      <span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;font-size:10.5px;font-weight:800;letter-spacing:.04em;color:#FFFFFF;background:#DC2626;padding:3px 8px;border-radius:6px;">
        <span style="width:6px;height:6px;border-radius:999px;background:#fff;"></span>ÉCO
      </span>
      <span id="eco-ticker-src" style="flex-shrink:0;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:5px;background:rgba(56,189,248,0.16);color:#7DD3FC;">BFM Éco</span>
      <a id="eco-ticker-link" href="#" target="_blank" rel="noopener noreferrer"
         style="flex:1;min-width:0;color:#F1F5F9;text-decoration:none;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity 0.25s ease;">
        Chargement des actualités économiques…
      </a>
      <span id="eco-ticker-time" style="flex-shrink:0;font-size:11px;color:#94A3B8;white-space:nowrap;"></span>
      <div style="display:flex;gap:4px;flex-shrink:0;">
        <button type="button" id="eco-ticker-prev" aria-label="Titre précédent" style="cursor:pointer;width:22px;height:22px;border-radius:6px;border:1px solid rgba(148,163,184,0.28);background:#1E293B;color:#E2E8F0;font-size:12px;line-height:1;">‹</button>
        <button type="button" id="eco-ticker-next" aria-label="Titre suivant" style="cursor:pointer;width:22px;height:22px;border-radius:6px;border:1px solid rgba(148,163,184,0.28);background:#1E293B;color:#E2E8F0;font-size:12px;line-height:1;">›</button>
      </div>
    `;

    // Insérer juste sous le bandeau supérieur (topbar)
    if (anchor.classList?.contains('topbar') || anchor.classList?.contains('main-header')) {
      anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    } else {
      anchor.prepend(bar);
    }

    bar.addEventListener('mouseenter', () => { paused = true; });
    bar.addEventListener('mouseleave', () => { paused = false; });
    bar.querySelector('#eco-ticker-prev')?.addEventListener('click', () => step(-1));
    bar.querySelector('#eco-ticker-next')?.addEventListener('click', () => step(1));
    return bar;
  }

  function renderCurrent() {
    if (!items.length) return;
    const it = items[idx % items.length];
    const linkEl = document.getElementById('eco-ticker-link');
    const srcEl = document.getElementById('eco-ticker-src');
    const timeEl = document.getElementById('eco-ticker-time');
    if (!linkEl) return;
    linkEl.style.opacity = '0';
    setTimeout(() => {
      linkEl.textContent = it.title;
      linkEl.href = it.link;
      if (srcEl) {
        srcEl.textContent = it.source;
        srcEl.style.color = it.color;
        srcEl.style.background = `${it.color}26`;
      }
      if (timeEl) timeEl.textContent = relTimeFr(it.pubDate);
      linkEl.style.opacity = '1';
    }, 180);
  }

  function step(dir) {
    if (!items.length) return;
    idx = (idx + dir + items.length) % items.length;
    renderCurrent();
  }

  async function init() {
    const bar = injectBar();
    if (!bar) return;

    const results = await Promise.allSettled(FEEDS.map((f) => fetchFeed(f)));
    const seen = new Set();
    const collected = [];
    results.forEach((r) => {
      if (r.status === 'fulfilled') {
        r.value.forEach((it) => {
          const key = it.title.toLowerCase().slice(0, 48);
          if (!seen.has(key)) {
            seen.add(key);
            collected.push(it);
          }
        });
      }
    });
    items = collected.sort((a, b) => b.ts - a.ts);
    if (!items.length) {
      const linkEl = document.getElementById('eco-ticker-link');
      if (linkEl) linkEl.textContent = 'Actualités économiques momentanément indisponibles.';
      return;
    }

    renderCurrent();
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      if (!paused) step(1);
    }, 5000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 250));
  } else {
    setTimeout(init, 250);
  }
})();

