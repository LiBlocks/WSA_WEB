// History as you scroll: the site's own stages and milestones (wsa-data.js) as one line down the page, with a different sky behind each chapter.
const W = window.WSA, reduced = matchMedia('(prefers-reduced-motion: reduce)');
const LOOK = {
    'foundations': { img: 'images/gallery/missions/aegis-dawn-launchpad.jpg', tint: '255, 178, 107', intro: 'Reusable-booster experiments with Aegis, and the first AutoLand software.' },
    'landing-control': { img: 'images/gallery/missions/autoland-pad-landing.jpg', tint: '123, 192, 255', intro: 'Experimental AutoLand builds, from a failed B1 to the one that became V2.0.' },
    'infrastructure': { img: 'images/history/kgoss.jpg', tint: '125, 227, 192', intro: 'The KGOSS-1 station, the Astra-1 telescope and the LunaLink-1 relay.' },
    'exploration': { img: 'images/history/fammok.jpg', tint: '255, 143, 107', intro: 'Landings on the Mun, Minmus and Duna, a rescue, a rover and an asteroid.' },
    'guidance': { img: 'images/gallery/missions/fsx-3-mach-5.jpg', tint: '183, 155, 255', intro: 'A Mk2 spaceplane reaches orbit, and AutoLand learns to land on a target pad.' },
    'next-gen': { img: 'images/gallery/missions/aegis-in-space.jpg', tint: '255, 216, 107', intro: 'What is being built next: Lyra, AutoLand V3.0 and a booster catch.' },
};
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.append(e); return e; };
const letters = (host, text, base = 0) => { for (const [i, ch] of [...text].entries()) { const s = el('span', 'pr-letter', host, ch === ' ' ? ' ' : ch); s.style.setProperty('--d', base + i * 22 + 'ms'); } };

// the big title: three lines, as wide as the screen allows
const big = document.querySelector('.hs-bigword');
function buildTitle() {
    big.replaceChildren();
    const zh = window.WSAi18n?.lang === 'zh-Hant', whole = window.WSAi18n?.tr ? window.WSAi18n.tr('Everything WSA has flown') : 'Everything WSA has flown';
    for (const [k, line] of (zh ? [whole] : ['Everything', 'WSA has', 'flown']).entries()) letters(el('span', 'hs-line', big), line, k * 160);
    fitTitle();
}
function fitTitle() {
    big.style.fontSize = '100px';
    const w = Math.max(...[...big.children].map(l => l.getBoundingClientRect().width)) || 1;
    big.style.fontSize = Math.min(100 * (innerWidth * (innerWidth < 860 ? 0.9 : 0.78)) / w, innerHeight * 0.3) + 'px';
}
buildTitle(); addEventListener('resize', fitTitle); addEventListener('wsa-langchange', buildTitle);

const back = document.querySelector('.hs-back'), host = document.getElementById('hs-chapters'), rail = document.querySelector('.hs-rail');
const chapters = W.STAGES.map((stage, i) => {
    const look = LOOK[stage.id] || LOOK.foundations;
    const layer = el('div', 'hs-layer', back), img = el('img', '', layer); img.src = look.img; img.alt = ''; img.decoding = 'async'; if (i) img.loading = 'lazy';
    const sec = el('section', 'hs-chap', host); sec.id = 'ch-' + stage.id; sec.setAttribute('aria-labelledby', 'ch-' + stage.id + '-t');
    const head = el('div', 'hs-head', sec);
    el('p', 'hs-count', head, (i + 1) + ' / ' + W.STAGES.length);
    const h2 = el('h2', 'pr-word hs-title', head); h2.id = 'ch-' + stage.id + '-t'; h2.textContent = stage.title;
    el('p', 'hs-intro', head, look.intro);
    const list = el('ol', 'hs-list', sec);
    for (const m of W.MILESTONES.filter(m => m.stage === stage.id)) {
        const st = W.STATUSES[m.status] || { label: m.status, tone: 'planned' };
        const card = el('li', 'hs-card pr-pane', list);
        const chip = el('span', 'pr-chip', card); chip.dataset.tone = st.tone; el('i', '', chip); el('span', '', chip, st.label);
        el('h3', '', card, m.title); el('p', '', card, m.description);
        if (m.href) { const a = el('a', '', card, m.linkLabel || 'Mission record'); a.href = m.href; }
    }
    const dot = el('a', '', rail); dot.href = '#ch-' + stage.id; dot.setAttribute('aria-label', stage.title); el('span', '', dot, stage.title);
    return { sec, layer, dot, tint: look.tint };
});

// which chapter is under the middle of the screen
let now = -1;
function pick() {
    const mid = innerHeight * 0.45;
    let best = -1;
    chapters.forEach((c, i) => { const r = c.sec.getBoundingClientRect(); if (r.top <= mid) best = i; });
    const heroLeft = document.querySelector('.hs-hero').getBoundingClientRect().bottom > innerHeight * 0.5;
    if (heroLeft || best < 0) best = -1;
    if (best === now) return;
    now = best;
    chapters.forEach((c, i) => { c.layer.classList.toggle('on', i === Math.max(now, 0)); if (i === now) c.dot.setAttribute('aria-current', 'true'); else c.dot.removeAttribute('aria-current'); });
    document.body.style.setProperty('--hs-tint', chapters[Math.max(now, 0)].tint);
}
let tick = 0;
addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; pick(); }); }, { passive: true });
addEventListener('resize', pick); pick();
chapters[0].layer.classList.add('on');

// cards arrive as they are reached
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('.hs-card').forEach(c => reduced.matches ? c.classList.add('in') : seen.observe(c));
