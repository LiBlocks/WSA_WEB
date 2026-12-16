// Homepage proposals, only on the experimental copy of the site and only when the address asks for one:
//   index.html?variant=reel    the trailer's look as one band of the scrolling homepage, not a page of its own
//   index.html?variant=orbit   the "Orbit" direction on the live system: the site's sections as five worlds you fly to
// Everything else about the homepage (the universe, its sections, Explore mode) is the real one. Nothing here runs
// without the address asking for it (home/main.js only loads this file then).
import { SCROLL_PATH } from './universe/environments.js';
import { SYSTEM, NOTES } from './universe/bodies.js';
import { body as bodyData, surfaceGravity } from '../celestial-bodies.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.append(e); return e; };
const sheet = href => { const l = el('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); };
const fmt = (n, d = 0) => n.toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d });

export async function applyVariant(home) {
    const v = new URLSearchParams(location.search).get('variant');
    if ((v !== 'reel' && v !== 'orbit') || !home.isV2()) return;
    root.dataset.variant = v;
    sheet('proposal.css?v=1');
    sheet('home/variants.css?v=1');
    if (v === 'reel') await reel(); else orbit(home);
}

// ---------- the reel ----------
// The trailer (trailer.html) as a band of the page: a framed screen floating over the live sky, scenes that push in,
// the name of each one huge and outlined across the frame's edge, and the record on a pane of glass. It plays while
// it is in view and the page scrolls on past it. The camera stays where the hero left it.

async function reel() {
    // without the trailer's opening scene: the hero above already is that picture
    const SCENES = (await import('../trailer-scenes.js?v=1')).SCENES.slice(1);
    const SECONDS = 7;
    const sec = document.createElement('section');
    sec.className = 'reel';
    sec.setAttribute('aria-label', 'The reel');
    sec.innerHTML = `
        <div class="reel-wrap">
            <p class="pr-word reel-word" aria-hidden="true"></p>
            <div class="reel-frame" role="group" aria-label="WSA, in seven scenes">
                <div class="reel-stage" aria-hidden="true"></div>
                <div class="reel-shade" aria-hidden="true"></div>
                <div class="reel-pane pr-pane">
                    <p class="reel-kicker"></p>
                    <h2 class="reel-title"></h2>
                    <p class="reel-line"></p>
                    <p class="reel-links"><a class="pr-btn reel-open" href="missions-archive.html">Open the record</a><a class="pr-btn ghost" href="trailer.html">Open the full trailer</a></p>
                </div>
                <div class="reel-bar">
                    <button type="button" class="pr-ico reel-prev" aria-label="Previous scene"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
                    <button type="button" class="pr-ico reel-play" aria-label="Pause"><svg class="i-pause" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg><svg class="i-play" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg></button>
                    <button type="button" class="pr-ico reel-next" aria-label="Next scene"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
                    <div class="reel-segs" role="group" aria-label="Scenes"></div>
                    <p class="reel-count" aria-hidden="true"></p>
                </div>
            </div>
        </div>`;
    document.querySelector('.hero').after(sec);
    // the camera keeps the hero's place while the band goes by
    SCROLL_PATH.splice(1, 0, { section: '.reel', pose: 'home', mood: null });

    const q = s => sec.querySelector(s);
    const frame = q('.reel-frame'), stage = q('.reel-stage'), word = q('.reel-word'), pane = q('.reel-pane');
    const kicker = q('.reel-kicker'), title = q('.reel-title'), line = q('.reel-line'), open = q('.reel-open'), segs = q('.reel-segs'), count = q('.reel-count'), play = q('.reel-play');
    const scenes = SCENES.map((s, i) => {
        const wrap = el('div', 'reel-scene' + (s.cut ? ' cut' : ''), stage), img = el('img', '', wrap);
        img.src = s.img; img.alt = ''; img.decoding = 'async'; img.loading = i < 2 ? 'eager' : 'lazy';
        wrap.style.setProperty('--ox', 30 + (i * 23) % 50 + '%'); wrap.style.setProperty('--oy', 35 + (i * 17) % 40 + '%');
        wrap.style.setProperty('--dx', (i % 2 ? 1.6 : -1.6) + '%'); wrap.style.setProperty('--dy', (i % 3 ? -1 : 1) + '%');
        const b = el('button', 'reel-seg', segs); b.type = 'button'; b.setAttribute('aria-label', s.title); el('i', '', b);
        b.style.setProperty('--dur', SECONDS + 's'); b.addEventListener('click', () => { go(i); });
        return { s, wrap, seg: b };
    });

    function fit() {
        const fw = frame.clientWidth, fh = frame.clientHeight;
        word.style.fontSize = '100px';
        const natural = Math.max(...[...word.children].map(c => c.getBoundingClientRect().right)) - word.getBoundingClientRect().left || 1;
        word.style.fontSize = Math.min(100 * fw * 0.78 / natural, fh * 0.34) + 'px';
    }
    let at = -1, timer = 0, left = SECONDS * 1000, since = 0, seen = false, held = false, userPaused = reduced.matches;
    const paused = () => userPaused || !seen || held || document.hidden;
    function go(i) {
        i = (i + scenes.length) % scenes.length;
        if (i === at) return;
        at = i;
        const { s } = scenes[i];
        scenes.forEach((x, k) => {
            x.wrap.classList.toggle('on', k === i);
            x.seg.classList.toggle('done', k < i);
            const fill = x.seg.firstChild;
            fill.style.animation = 'none'; void x.seg.offsetWidth; fill.style.animation = '';
            x.seg.classList.toggle('now', k === i);
            if (k !== i) { const im = x.wrap.firstChild; im.style.animation = 'none'; void im.offsetWidth; im.style.animation = ''; }
        });
        word.replaceChildren();
        [...s.word].forEach((ch, k) => { const l = el('span', 'pr-letter', word, ch); l.style.setProperty('--d', k * 45 + 'ms'); });
        fit();
        kicker.textContent = s.kicker; title.textContent = s.title; line.textContent = s.line;
        open.href = s.href; open.textContent = s.open;
        pane.classList.remove('swap'); void pane.offsetWidth; pane.classList.add('swap');
        count.textContent = (i + 1) + ' / ' + scenes.length;
        left = SECONDS * 1000; schedule();
    }
    function schedule() {
        clearTimeout(timer);
        sync();
        if (paused()) return;
        since = performance.now();
        timer = setTimeout(() => go(at + 1), left);
    }
    let was = null;
    function sync() {
        const p = paused();
        frame.classList.toggle('paused', p);
        if (p === was) return;
        if (p && was === false) left = Math.max(300, left - (performance.now() - since));
        was = p;
    }
    const refresh = () => { clearTimeout(timer); sync(); if (!paused()) { since = performance.now(); timer = setTimeout(() => go(at + 1), left); } };
    play.addEventListener('click', () => {
        userPaused = !userPaused;
        play.setAttribute('aria-label', userPaused ? 'Play' : 'Pause');
        frame.classList.toggle('stopped', userPaused);
        refresh();
    });
    q('.reel-prev').addEventListener('click', () => go(at - 1));
    q('.reel-next').addEventListener('click', () => go(at + 1));
    frame.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1);
    });
    new IntersectionObserver(([e]) => { seen = e.intersectionRatio > 0.35; refresh(); }, { threshold: [0, 0.35, 0.6] }).observe(frame);
    document.addEventListener('visibilitychange', refresh);
    pane.addEventListener('pointerenter', () => { held = true; refresh(); });
    pane.addEventListener('pointerleave', () => { held = false; refresh(); });
    pane.addEventListener('focusin', () => { held = true; refresh(); });
    pane.addEventListener('focusout', () => { held = false; refresh(); });
    let touch = null;
    frame.addEventListener('touchstart', e => { touch = e.touches[0].clientX; }, { passive: true });
    frame.addEventListener('touchend', e => { if (touch === null) return; const dx = e.changedTouches[0].clientX - touch; touch = null; if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1)); }, { passive: true });
    new ResizeObserver(fit).observe(frame);
    frame.classList.toggle('stopped', userPaused);
    if (userPaused) play.setAttribute('aria-label', 'Play');
    go(0);
}

// ---------- the orbit ----------
// Five worlds stand for the site's sections (a choice of this design, not a fact about the worlds). They sit on a track in
// the hero. Choosing one flies the live camera there (the homepage's own Explore camera: drag to turn, wheel to zoom) and a
// glass card opens with the section's pages, what the world is, and the WSA missions that went there. The same track stays
// at the bottom while you are out there, to fly on to the next.

const SECTIONS = [
    { id: 'craft', name: 'Craft', world: 'kerbin', size: 1, line: 'The craft WSA builds and flies, and the station it assembled in orbit.', pages: [
        ['Vehicles & Programs', 'vehicles-programs.html', 'The craft WSA builds and flies, some of them in 3D.'],
        ['KGOSS Station', 'kgoss.html', 'The station WSA assembled in Kerbin orbit.']] },
    { id: 'missions', name: 'Missions', world: 'duna', size: 0.86, line: 'Every flight WSA has made, and where it went.', pages: [
        ['Mission archive', 'missions-archive.html', 'Every WSA mission, with a map to replay it.'],
        ['Mission map', 'mission-map.html', 'The routes of WSA missions, drawn as orbits.'],
        ['Gallery', 'gallery.html', 'Flight photos and videos.']] },
    { id: 'engineering', name: 'Engineering', world: 'mun', size: 0.8, line: 'The software and the sums behind the landings.', pages: [
        ['AutoLand', 'autoland.html', "The engineering behind WSA's landing autopilot."],
        ['Tools', 'flight-dynamics.html', 'Flight dynamics calculators, including a transfer window planner.']] },
    { id: 'play', name: 'Games', world: 'minmus', size: 0.72, line: "Games that fly WSA's craft.", pages: [
        ['Games', 'games.html', "Games that fly WSA's craft."]] },
    { id: 'agency', name: 'Agency', world: 'jool', size: 1.22, line: 'Who WSA is, what it is working towards, and how to reach it.', pages: [
        ['About', 'about.html', 'Who Woody Space Agency is.'],
        ['News', 'news.html', 'The latest from WSA.'],
        ['Goals & Achievements', 'goals-achievements.html', 'What WSA is working towards, and what it has done.'],
        ['Support', 'support.html', 'Ways to support WSA.'],
        ['Contact', 'contact.html', 'Get in touch with WSA.']] },
];
const DEF = Object.fromEntries(SYSTEM.map(b => [b.id, b]));
const rgb = a => a ? `rgb(${a.slice(0, 3).map(v => Math.round(v * 255)).join(' ')} / ${a[3] ? Math.min(1, a[3] * 0.7) : 0.5})` : 'rgb(190 205 255 / 0.4)';

function orbit(home) {
    let active = false, cur = null, opener = null, inerted = [], observer = null;
    const hero = document.querySelector('.hero-actions');

    function track(cls) {
        const nav = el('nav', 'orb-track ' + cls);
        nav.setAttribute('aria-label', 'Fly to a world');
        for (const s of SECTIONS) {
            const d = DEF[s.world];
            const b = el('button', 'orb-stop', nav); b.type = 'button'; b.dataset.id = s.id;
            b.style.setProperty('--c1', d.c1); b.style.setProperty('--c2', d.c2); b.style.setProperty('--c3', d.c3);
            b.style.setProperty('--glow', rgb(d.atmo)); b.style.setProperty('--k', s.size);
            const p = el('i', 'orb-planet' + (d.type === 'gas' ? ' gas' : ''), b); p.setAttribute('aria-hidden', 'true');
            el('span', 'orb-name', b, s.name);
            el('small', 'orb-world', b, d.name);
            b.addEventListener('click', () => select(s.id));
        }
        return nav;
    }
    const heroTrack = track('orb-hero'), dock = track('orb-dock');
    if (hero) hero.prepend(heroTrack);
    dock.hidden = true;
    document.body.append(dock);

    const card = el('article', 'orb-card pr-pane');
    card.hidden = true;
    card.setAttribute('aria-labelledby', 'orb-title');
    card.innerHTML = `
        <div class="orb-scroll" aria-live="polite">
            <p class="orb-kind"></p>
            <h2 class="orb-title" id="orb-title"></h2>
            <p class="orb-line"></p>
            <ul class="orb-pages"></ul>
            <div class="orb-world-box">
                <h3 class="orb-world-name"></h3>
                <p class="orb-world-note"></p>
                <p class="orb-facts"></p>
                <div class="orb-here"><h4>WSA missions here</h4><ul></ul></div>
            </div>
        </div>
        <div class="orb-actions">
            <button type="button" class="pr-ico orb-prev" aria-label="Previous world"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
            <button type="button" class="pr-ico orb-next" aria-label="Next world"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
            <button type="button" class="pr-btn ghost orb-back">Back to the homepage</button>
        </div>`;
    document.body.append(card);
    card.querySelector('.orb-prev').addEventListener('click', () => step(-1));
    card.querySelector('.orb-next').addEventListener('click', () => step(1));
    card.querySelector('.orb-back').addEventListener('click', () => exit());

    function fill(s) {
        const d = DEF[s.world], data = bodyData(s.world);
        const q = x => card.querySelector(x);
        q('.orb-kind').textContent = `${s.name} · ${d.name}`;
        q('.orb-title').textContent = s.name;
        q('.orb-line').textContent = s.line;
        const ul = q('.orb-pages'); ul.replaceChildren();
        for (const [name, href, about] of s.pages) {
            const a = el('a', 'orb-page', el('li', '', ul)); a.href = href;
            el('b', '', a, name); el('span', '', a, about);
        }
        q('.orb-world-name').textContent = d.name;
        q('.orb-world-note').textContent = NOTES[s.world];
        const facts = q('.orb-facts'); facts.replaceChildren();
        if (data) facts.append(el('span', '', null, 'Radius'), ` ${fmt(data.radius / 1000)} km · `, el('span', '', null, 'Surface gravity'), ` ${fmt(surfaceGravity(data) / 9.80665, 2)} g`);
        const here = q('.orb-here ul'); here.replaceChildren();
        const missions = (window.WSA?.MISSIONS || []).filter(m => (m.locations || []).includes(s.world));
        if (!missions.length) el('li', 'none', here, 'None yet.');
        missions.slice(0, 4).forEach(m => { const a = el('a', '', el('li', '', here), m.name); a.href = 'missions-archive.html#' + m.id; });
        if (missions.length > 4) { const a = el('a', '', el('li', '', here), `${missions.length - 4} more in the mission archive`); a.href = 'missions-archive.html'; }
        card.querySelector('.orb-scroll').scrollTop = 0;
        card.style.setProperty('--world', rgb(d.atmo));
        document.querySelectorAll('.orb-stop').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === s.id)));
    }

    function select(id) {
        const s = SECTIONS.find(x => x.id === id);
        if (!s) return;
        const first = !active;
        cur = s;
        if (first) enter();
        fill(s);
        const u = home.universe;
        if (u) {
            if (first) u.explorer.enter(s.world); else u.explorer.focus(s.world);
            u.setHover(s.world);
            u.syncLoop();
        }
        measure();
    }
    const step = d => select(SECTIONS[(SECTIONS.indexOf(cur) + d + SECTIONS.length) % SECTIONS.length].id);

    function enter() {
        active = true;
        opener = document.activeElement;
        root.classList.add('home-exploring', 'orbit-on');
        inerted = [...document.querySelectorAll('body > section, body > footer')];
        inerted.forEach(s => { s.inert = true; });
        card.hidden = dock.hidden = false;
        addEventListener('keydown', key);
        addEventListener('resize', measure);
        observer = new ResizeObserver(measure);
        observer.observe(card); observer.observe(dock);
    }
    function exit() {
        if (!active) return;
        active = false;
        removeEventListener('keydown', key);
        removeEventListener('resize', measure);
        observer?.disconnect();
        root.classList.remove('home-exploring', 'orbit-on', 'home-pointing-world');
        inerted.forEach(s => { s.inert = false; });
        card.hidden = dock.hidden = true;
        const u = home.universe;
        if (u) { u.explorer.exit(); u.setHover(null); u.syncLoop(); u.invalidate(); }
        document.querySelectorAll('.orb-stop').forEach(b => b.setAttribute('aria-pressed', 'false'));
        cur = null;
        if (opener?.isConnected) opener.focus({ preventScroll: true });
    }
    // the part of the view the card and the track leave free, for the camera to frame the world in
    function measure() {
        const u = home.universe;
        if (!u || !active) return;
        const W = u.host.clientWidth, H = u.host.clientHeight;
        if (!W || !H) return;
        const c = card.getBoundingClientRect(), d = dock.getBoundingClientRect();
        const wide = innerWidth >= 900;
        const r = { x0: 0, x1: wide ? c.left - 12 : W, y0: 84, y1: (wide ? d.top : Math.min(c.top, d.top)) - 10 };
        if (r.x1 - r.x0 < 80 || r.y1 - r.y0 < 80) return;
        u.setSafeArea({ x0: r.x0 / W, x1: r.x1 / W, y0: r.y0 / H, y1: r.y1 / H });
    }
    function key(e) {
        if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select')) return;
        if (e.key === 'Escape') exit();
        else if (e.key === 'ArrowRight') step(1);
        else if (e.key === 'ArrowLeft') step(-1);
    }
    // a click on a world in the sky chooses it (and never starts the homepage's own Explore mode on top)
    let down = null;
    document.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });
    document.addEventListener('click', e => {
        if (!active || !e.target.closest || !e.target.closest('.home-sky')) return;
        e.stopPropagation();
        const u = home.universe;
        if (!u || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
        const id = u.pick(e.clientX, e.clientY), s = SECTIONS.find(x => x.world === id);
        if (s && s !== cur) select(s.id);
    }, true);
    // the card is built from English strings, so it is filled again when the language changes
    addEventListener('wsa-langchange', () => { if (cur) fill(cur); });
}
