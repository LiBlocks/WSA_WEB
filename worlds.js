// Worlds: the site's menu as a flight through the Kerbol system. Every page is a world; drag, swipe, scroll or use the
// arrows to fly to the next one, then go. Opened from the planet button in the header (navigation.js).
//
//   drag / swipe / wheel   next or previous world        arrows, Home, End   the same        Enter   go        Escape   close
//
// The worlds are the homepage's own procedural planets (createWorld in home/universe/system.js). Which page sits on which
// world is a choice of the design, not a fact about the worlds.
import * as THREE from 'three';
import { createWorld } from './home/universe/system.js';
import { SYSTEM } from './home/universe/bodies.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export const STOPS = [
    { world: 'kerbol', page: 'index.html', name: 'Home', line: 'Back to the start, where the whole system turns.', size: 1.8 },
    { world: 'moho', page: 'about.html', name: 'About', line: 'Who Woody Space Agency is.', size: 1.25 },
    { world: 'eve', page: 'gallery.html', name: 'Gallery', line: 'Flight photos and videos.', size: 1.4 },
    { world: 'kerbin', page: 'vehicles-programs.html', name: 'Vehicles & Programs', line: 'The craft WSA builds and flies, some of them in 3D.', size: 1.45 },
    { world: 'mun', page: 'missions-archive.html', name: 'Missions', line: 'Every WSA mission, with a map to replay it.', size: 1.3 },
    { world: 'minmus', page: 'goals-achievements.html', name: 'Goals & Achievements', line: 'What WSA is working towards, and what it has done.', size: 1.1 },
    { world: 'duna', page: 'autoland.html', name: 'AutoLand', line: "The engineering behind WSA's landing autopilot.", size: 1.25 },
    { world: 'dres', page: 'flight-dynamics.html', name: 'Tools', line: 'Flight dynamics calculators, including a transfer window planner.', size: 1.15 },
    { world: 'jool', page: 'games.html', name: 'Games', line: "Games that fly WSA's craft.", size: 1.75 },
    { world: 'laythe', page: 'news.html', name: 'News', line: 'The latest from WSA.', size: 1.3 },
    { world: 'sarnus', page: 'support.html', name: 'Support', line: 'Ways to support WSA.', size: 1.4 },
    { world: 'eeloo', page: 'contact.html', name: 'Contact', line: 'Get in touch with WSA.', size: 1.05 },
];
const GAP = 5.4, BASE = 8.9, FOV = 34;
const DEF = Object.fromEntries(SYSTEM.map(b => [b.id, b]));
const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
// the colour a world gives the sky around it
const tint = id => { const d = DEF[id]; if (id === 'kerbol') return [255, 170, 90]; return d.atmo ? d.atmo.slice(0, 3).map(v => Math.round(v * 255)) : hex(d.c3); };
// on the experimental copy the newer pages stand in for the ones they would replace
const NEWER = location.hostname.startsWith('experimental.') ? { 'missions-archive.html': 'mockups/lab/missions.html', 'vehicles-programs.html': 'mockups/lab/hangar.html' } : {};
const addressOf = s => NEWER[s.page] || s.page;
const here = () => { const p = location.pathname.split('/').pop() || 'index.html', q = p.endsWith('.html') ? p : p + '.html', at = location.pathname.endsWith('/lab/' + q) ? q : null;
    return Math.max(0, STOPS.findIndex(s => s.page === q || (at && NEWER[s.page]?.endsWith('/' + at)))); };

let root = null, api = null, opener = null;

function el(tag, cls, parent, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.append(e); return e; }

function build() {
    const dlg = el('dialog', 'wl'); dlg.setAttribute('aria-label', 'Worlds');
    dlg.innerHTML = `
        <div class="wl-neb" aria-hidden="true"></div><div class="wl-halo" aria-hidden="true"></div>
        <p class="wl-word" aria-hidden="true"></p>
        <div class="wl-stage"><canvas class="wl-canvas" aria-hidden="true"></canvas></div>
        <p class="wl-word wl-word-front" aria-hidden="true"></p>
        <div class="wl-top">
            <button type="button" class="wl-close" aria-label="Close">
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            <p class="wl-title">Fly to a world</p>
            <p class="wl-count" aria-hidden="true"></p>
        </div>
        <button type="button" class="wl-arrow wl-prev" aria-label="Previous world"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button type="button" class="wl-arrow wl-next" aria-label="Next world"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        <div class="wl-bottom">
            <div class="wl-card" aria-live="polite">
                <p class="wl-kicker"></p>
                <p class="wl-line"></p>
                <a class="wl-go" href="index.html"></a>
            </div>
            <nav class="wl-dock" aria-label="Choose a world"></nav>
        </div>
        <p class="wl-status" role="status"></p>`;
    const dock = dlg.querySelector('.wl-dock');
    STOPS.forEach((s, i) => {
        const b = el('button', 'wl-chip', dock); b.type = 'button'; b.dataset.i = i;
        b.setAttribute('aria-label', s.name);
        const d = DEF[s.world], [r, g, bl] = tint(s.world);
        b.style.setProperty('--w1', d.c3 || '#ffd9a0'); b.style.setProperty('--w2', d.c1 || '#ff9a3c'); b.style.setProperty('--w3', d.c2 || '#c2410c');
        b.style.setProperty('--glow', `${r}, ${g}, ${bl}`);
        const orb = el('span', 'wl-orb', b); if (d.ring) el('span', 'wl-orb-ring', orb);
        el('span', 'wl-chip-name', b, s.name);
    });
    document.body.append(dlg);
    return dlg;
}

function start(dlg) {
    const $ = s => dlg.querySelector(s);
    const canvas = $('.wl-canvas'), stage = $('.wl-stage'), word = $('.wl-word'), front = $('.wl-word-front'), chips = [...dlg.querySelectorAll('.wl-chip')];
    let renderer = null, flat = false;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch { flat = true; }
    dlg.classList.toggle('wl-flat', flat);

    const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
    const sun = new THREE.Vector3(-40, 18, 70);
    const worlds = [], tickers = [];
    let spin = 0, far = null, mid = null, near = null;
    if (!flat) {
        renderer.setClearColor(0x000000, 0);
        renderer.toneMapping = THREE.NoToneMapping;
        STOPS.forEach((s, i) => {
            const d = DEF[s.world];
            const w = createWorld(d, { radius: s.size, sun, octaves: small ? 3 : 5, segments: small ? 64 : 96 });
            w.group.position.set(i * GAP, 0, i % 2 ? -1.6 : 0);
            w.group.children[0].rotation.z = 0.25 * (i % 3 - 1);
            // glows add light to the page behind the canvas; they must not paint it black where they are faint
            w.group.traverse(o => {
                if (o.isMesh && o.material.blending === THREE.AdditiveBlending) Object.assign(o.material, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
                    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
            });
            scene.add(w.group); worlds.push(w); tickers.push(w.tick);
        });
        // two shells of stars: they slide past more slowly than the worlds, which is what makes the flight read as depth
        const shell = (n, r, size, op, z) => {
            const a = new Float32Array(n * 3);
            for (let i = 0; i < n; i++) a.set([(Math.random() - 0.5) * (STOPS.length * GAP + 160), (Math.random() - 0.5) * 70, z - Math.random() * 25], i * 3);
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
            const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfdcff, size, sizeAttenuation: false, transparent: true, opacity: op, depthWrite: false }));
            p.frustumCulled = false; scene.add(p); return p;
        };
        far = shell(small ? 500 : 900, 0, 1.3, 0.75, -70); mid = shell(small ? 140 : 260, 0, 2.3, 0.9, -34); near = shell(small ? 22 : 46, 0, 3.4, 0.5, 12);
    }

    let W = 1, H = 1, phone = false;
    const resize = () => {
        W = stage.clientWidth || innerWidth; H = stage.clientHeight || innerHeight; phone = W < 700;
        if (renderer) { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.25)); renderer.setSize(W, H, false); }
        camera.aspect = W / H; camera.updateProjectionMatrix(); fitWord(); kick();
    };

    // ---- the big name behind the world: as wide as the screen allows
    let shown = -1;
    function fitWord() {
        const s = STOPS[Math.max(0, shown)]; if (!s) return;
        const parts = phone && s.name.includes(' ') ? split(s.name) : [s.name];
        for (const w of [word, front]) {
            w.replaceChildren();
            parts.forEach((line, k) => {
                const row = el('span', 'wl-wl', w);
                [...line].forEach((ch, j) => { const c = el('span', 'wl-ch', row, ch === ' ' ? '\u00a0' : ch); c.style.setProperty('--d', (j + k * 3) * 18 + 'ms'); });
            });
            w.style.fontSize = '100px';
        }
        const w100 = Math.max(...[...word.children].map(r => r.getBoundingClientRect().width)) || 1;
        const max = phone ? H * 0.1 : H * 0.32, size = Math.min(100 * (W * (phone ? 0.94 : 0.8)) / w100, max) + 'px';
        word.style.fontSize = front.style.fontSize = size;
    }
    const split = name => {                                   // two lines, as even as the words allow
        const w = name.split(' '); let best = 1, gap = 1e9;
        for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < gap) { gap = d; best = i; } }
        return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
    };

    // ---- where we are
    let pos = here(), goal = Math.round(pos), vel = 0, intro = reduced.matches ? 1 : 0, flight = null, raf = 0, last = 0, t = 0, alive = true;
    const neb = $('.wl-neb'), halo = $('.wl-halo'), colour = tint(STOPS[goal].world).slice();

    function label() {
        const i = clamp(Math.round(pos), 0, STOPS.length - 1);
        if (i === shown) return;
        const first = shown < 0; shown = i;
        const s = STOPS[i], d = DEF[s.world];
        $('.wl-kicker').replaceChildren(el('span', '', null, d.name), ' · ', el('span', '', null, d.kind));
        $('.wl-line').textContent = s.line;
        const go = $('.wl-go'); go.href = addressOf(s); go.replaceChildren(el('span', '', null, 'Go to'), ' ', el('span', '', null, s.name));
        $('.wl-count').textContent = (i + 1) + ' / ' + STOPS.length;
        chips.forEach((c, k) => { if (k === i) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
        const c = chips[i]; $('.wl-dock').scrollTo({ left: c.offsetLeft - $('.wl-dock').clientWidth / 2 + c.offsetWidth / 2, behavior: first || reduced.matches ? 'instant' : 'smooth' });
        $('.wl-prev').disabled = i === 0; $('.wl-next').disabled = i === STOPS.length - 1;
        dlg.dataset.world = s.world;
        fitWord();
        if (!first) $('.wl-status').textContent = s.name + ', ' + d.name;
        worlds.forEach((w, k) => { w.group.visible = Math.abs(k - i) <= 2; });
    }

    // how far back the camera sits for a world: far enough to hold it (and its rings) on a narrow screen
    const distFor = i => {
        const s = STOPS[clamp(i, 0, STOPS.length - 1) | 0], extent = s.size * (DEF[s.world].ring ? 1.75 : 1) * (s.world === 'kerbol' ? 1.5 : 1);
        const fitW = (2 * extent) / (phone ? 0.6 : 0.5) / (2 * Math.tan(FOV * Math.PI / 360) * camera.aspect);
        return Math.max(BASE, fitW);
    };

    const lookAt = new THREE.Vector3();
    function place() {
        const i = clamp(Math.floor(pos), 0, STOPS.length - 2), f = clamp(pos - i);
        const x = lerp(i * GAP, (i + 1) * GAP, pos < 0 ? 0 : pos > STOPS.length - 1 ? 1 : smooth(f)) + (pos < 0 ? pos * GAP : pos > STOPS.length - 1 ? (pos - STOPS.length + 1) * GAP : 0);
        const z = lerp(i % 2 ? -1.6 : 0, (i + 1) % 2 ? -1.6 : 0, smooth(f));
        // between two worlds the camera draws back, so the journey shows both
        let d = lerp(distFor(i), distFor(i + 1), smooth(f)) * (1 + Math.sin(Math.PI * f) * 0.28);
        let kick_ = 1 + (1 - smooth(intro)) ** 2 * 2.4;                          // arriving: in from far away
        if (flight) { const k = smooth(flight.t); d = lerp(d, STOPS[goal].size * 2.2, k); kick_ = 1; }
        const roll = Math.sin(t * 0.17) * 0.012;
        camera.position.set(x, 0.0, z + d * kick_);
        lookAt.set(x, 0, z);
        camera.up.set(Math.sin(roll), Math.cos(roll), 0);
        camera.lookAt(lookAt);
        // the world sits high on a phone, over the words and the dock; on a wide screen a little above the middle
        if (phone) camera.setViewOffset(W, H, 0, H * 0.035, W, H); else camera.setViewOffset(W, H, 0, H * 0.095, W, H);
        if (far) { far.position.x = x * 0.92; mid.position.x = x * 0.7; near.position.x = x * 1.25; }
        // the sky takes the colour of the nearest world
        const a = tint(STOPS[i].world), b = tint(STOPS[Math.min(STOPS.length - 1, i + 1)].world), k = smooth(f);
        for (let c = 0; c < 3; c++) colour[c] = lerp(a[c], b[c], k);
        const rgb = colour.map((v, c) => Math.round(lerp(v, [90, 120, 255][c], 0.4))).join(', ');       // never a grey sky: a little blue under every world's own colour
        dlg.style.setProperty('--tint', rgb);
        neb.style.setProperty('--wx', (-x * 22).toFixed(1) + 'px');
        halo.style.opacity = 0.55 + 0.45 * smooth(intro);
        word.style.setProperty('--wx', (-(pos - 5) * 14).toFixed(1) + 'px'); front.style.setProperty('--wx', word.style.getPropertyValue('--wx'));
    }

    function loop(now) {
        raf = 0;
        if (!alive || document.hidden) return;
        if (now - last < (moving() ? 12 : 30)) { raf = requestAnimationFrame(loop); return; }
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        if (!drag) {
            if (reduced.matches) { pos = goal; vel = 0; }
            else { const k = 64, c = 2 * Math.sqrt(k) * 0.82; vel += (k * (goal - pos) - c * vel) * dt; pos += vel * dt; if (Math.abs(goal - pos) < 0.0006 && Math.abs(vel) < 0.003) { pos = goal; vel = 0; } }
        }
        if (intro < 1) intro = Math.min(1, intro + dt / 1.7);
        if (flight) { flight.t = Math.min(1, flight.t + dt / 0.85); dlg.style.setProperty('--fade', smooth((flight.t - 0.55) / 0.45).toFixed(3)); if (flight.t >= 1) return arrive(); }
        label(); place();
        if (renderer) {
            spin += reduced.matches ? 0 : dt;
            worlds.forEach((w, k) => { if (!w.group.visible) return; w.tick(t); const m = w.group.children[0]; if (m && k) m.rotation.y = spin * 0.06 + k; w.uniforms.uClouds.value = spin * 0.006; });
            renderer.render(scene, camera);
        }
        raf = requestAnimationFrame(loop);
    }
    const moving = () => !!drag || !!flight || intro < 1 || pos !== goal;
    const kick = () => { if (!raf && alive) { last = performance.now() - 40; raf = requestAnimationFrame(loop); } };

    // ---- going: dive into the world, then the page
    function go() {
        const s = STOPS[goal], target = new URL(addressOf(s), document.baseURI).href;
        if (new URL(location.href).pathname === new URL(target).pathname && !location.search) return api.close();
        if (reduced.matches || flat) return void (location.href = addressOf(s));
        flight = { t: 0 }; dlg.classList.add('wl-going'); kick();
    }
    function arrive() { location.href = addressOf(STOPS[goal]); }
    $('.wl-go').addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); go(); });

    // ---- moving: drag, swipe, wheel, keys, buttons
    let drag = null, wheelAt = 0, wheelSum = 0;
    const to = i => { goal = clamp(i, 0, STOPS.length - 1); kick(); };
    const unit = () => Math.min(W * 0.5, 340);
    stage.addEventListener('pointerdown', e => {
        if (flight || e.button) return;
        drag = { x: e.clientX, y: e.clientY, p: pos, at: performance.now(), moved: false, id: e.pointerId, v: 0, lx: e.clientX, lt: performance.now() };
        stage.setPointerCapture(e.pointerId); dlg.classList.add('wl-drag'); kick();
    });
    stage.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 6) drag.moved = true;
        const now = performance.now(); drag.v = (e.clientX - drag.lx) / Math.max(1, now - drag.lt) * 1000 * 0.4 + drag.v * 0.6; drag.lx = e.clientX; drag.lt = now;
        pos = clamp(drag.p - dx / unit(), -0.25, STOPS.length - 0.75); vel = 0;
    });
    const release = e => {
        if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
        const d = drag; drag = null; dlg.classList.remove('wl-drag');
        if (!d.moved) {                                                   // a tap on the world itself goes there
            const r = stage.getBoundingClientRect(), cx = r.width / 2, cy = r.height * (phone ? 0.46 : 0.41);
            const near = Math.hypot(e.clientX - r.left - cx, e.clientY - r.top - cy) < Math.min(r.width, r.height) * 0.28;
            if (near && e.type === 'pointerup') { goal = Math.round(pos); return go(); }
        }
        // a drag of about a world's width or a quick flick is one world; a long, hard drag can pass two
        const moved = d.p - pos, flick = clamp(-d.v / unit() * 0.5, -0.9, 0.9);
        to(Math.round(d.p + clamp(Math.round(-moved + flick * (Math.abs(moved) > 0.12 ? 1 : 0)), -2, 2)));
    };
    stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
    dlg.addEventListener('wheel', e => {
        if (e.ctrlKey || flight) return;
        e.preventDefault();
        const dy = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const now = performance.now();
        if (now - wheelAt > 160) wheelSum = 0;
        wheelAt = now;
        if (now - (api.turned || 0) < 520) return;
        wheelSum += dy;
        if (Math.abs(wheelSum) >= 36) { api.turned = now; to(goal + Math.sign(wheelSum)); wheelSum = 0; }
    }, { passive: false });
    dlg.addEventListener('keydown', e => {
        if (flight) return;
        const k = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
        if (k && !e.target.closest('.wl-dock, .wl-go, .wl-close')) { e.preventDefault(); to(goal + k); }
        else if (k && e.target.closest('.wl-dock')) { e.preventDefault(); to(goal + k); chips[goal]?.focus(); }
        else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(STOPS.length - 1); }
        else if (e.key === 'Enter' && e.target === dlg) { e.preventDefault(); go(); }
    });
    $('.wl-prev').addEventListener('click', () => to(goal - 1)); $('.wl-next').addEventListener('click', () => to(goal + 1));
    chips.forEach(c => c.addEventListener('click', () => to(+c.dataset.i)));
    $('.wl-close').addEventListener('click', () => api.close());
    dlg.addEventListener('cancel', e => { e.preventDefault(); api.close(); });

    new ResizeObserver(resize).observe(stage);
    document.addEventListener('visibilitychange', kick);
    if (renderer) renderer.compileAsync(scene, camera).catch(() => {}).then(() => { worlds.forEach((w, k) => { w.group.visible = Math.abs(k - goal) <= 2; }); kick(); });
    resize(); label();
    return {
        open() { alive = true; flight = null; intro = reduced.matches ? 1 : 0; pos = here(); goal = Math.round(pos); vel = 0; shown = -1; dlg.classList.remove('wl-going'); dlg.style.setProperty('--fade', 0); resize(); kick(); },
        stop() { alive = false; cancelAnimationFrame(raf); raf = 0; },
        focusChip: () => chips[goal]?.focus(),
    };
}

/** Opens the worlds menu over the page. */
export function open(from) {
    if (root?.open) return;
    opener = from || document.activeElement;
    if (!root) { root = build(); api = { close, turned: 0 }; Object.assign(api, start(root)); }
    root.classList.add('wl-in');
    document.documentElement.classList.add('wl-lock');
    root.showModal();
    api.open();
    root.tabIndex = -1;
    dlg_focus();
}
function dlg_focus() { root.focus({ preventScroll: true }); }
function close() {
    if (!root?.open) return;
    api.stop(); root.close(); root.classList.remove('wl-in');
    document.documentElement.classList.remove('wl-lock');
    if (opener?.isConnected) opener.focus();
}
