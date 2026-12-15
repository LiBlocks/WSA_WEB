// Scroll stories (Aegis, Astra-1) and the KGOSS module explorer. Put <div class="st" data-story="aegis|astra|kgoss">
// on a page, or call mount() on one (the hangar pop-up does). The captions are ordinary text: without 3D they still read.
import * as THREE from 'three';
import { createStage, plume, clamp, smooth, lerp, reduced } from './stage3d.js';
import { loadGlb } from './load-glb.js';

const UPPER = ['Stage2', 'Stage3', 'Payload', 'Fairing'], SIDES = ['SideBoosterA', 'SideBoosterB'];
const STACK = ['Core', ...SIDES, ...UPPER];
// what each caption shows. v carries over from the caption before; aim is what the camera frames.
//   sides, sep, drop2, fair, tug, lift: how far each thing has moved (0..1); b2, b3, bc: engines lit; away: upper stages out of shot
const ZERO = { sides: 0, sep: 0, drop2: 0, fair: 0, tug: 0, lift: 0, b2: 0, b3: 0, bc: 0, pad: 0, away: 0, flaps: 0, legs: 0, deploy: 0 };
const FLIGHTS = {
    aegis: {
        url: 'models/aegis-stack.glb.gz',
        credit: "Made from WSA's craft file with Kerbal Space Program parts (Squad and Take-Two Interactive), ReStock and ReStock+, Station Parts Expansion Redux, Hullcam VDS, Airplane Plus, FreeIva, kOS and the Kerbal Reusability Expansion by EmbersArc. Unofficial fan content.",
        beats: [
            { h: 'Aegis, fully loaded', p: 'WSA\'s heavy-payload test: three boosters side by side, two upper stages and a copy of the KGOSS tug on top.', aim: STACK, az: 0.5 },
            { h: 'The side boosters let go', p: 'Only the middle core is a landing stage. Recovering the side boosters is planned for Mark II.', v: { sides: 1 }, aim: ['Core', ...UPPER], az: 0.75 },
            { h: 'The top stages away', p: 'The core cuts loose and the upper stages fly on with the payload.', v: { sep: 1, b2: 1 }, aim: ['Core', ...UPPER], az: 1.0 },
            { h: 'Second stage, done', p: 'It drops away and the next engine takes over.', v: { drop2: 1, b2: 0, b3: 1 }, aim: ['Stage3', 'Fairing'], az: 1.2 },
            { h: 'The fairing opens', p: 'Out comes the test payload, a near-exact copy of the tug that brought a KGOSS-1 module home.', v: { fair: 1, b3: 0, tug: 1 }, aim: ['Stage3', 'Payload'], az: 1.5, zoom: 1.05 },
            { h: 'Meanwhile, the booster flips', p: 'At the top of its arc, eight flaps turn right over to help it fly back down.', v: { away: 1, flaps: 1 }, aim: ['Core'], az: 2.1, zoom: 0.95 },
            { h: 'Landing burn', p: 'AutoLand, WSA\'s own landing software, flies it down to the pad.', v: { lift: 1, bc: 1, pad: 1 }, aim: ['Core'], az: 2.5, el: 0.22, zoom: 1.25 },
            { h: 'Four legs out', p: 'With AutoLand V2.3, an Aegis booster has touched down on its designated pad.', v: { lift: 0, bc: 0, legs: 1 }, aim: ['Core'], az: 2.9, el: 0.2, zoom: 0.9 },
        ],
    },
    astra: {
        url: 'models/astra-1.glb.gz',
        credit: "Made from WSA's craft file with Kerbal Space Program parts (Squad and Take-Two Interactive), ReStock and ReStock+, Station Parts Expansion Redux, Hullcam VDS, Kerbal Telemetry, kOS and the Kerbal Reusability Expansion by EmbersArc. Unofficial fan content.",
        beats: [
            { h: 'Astra-1 rides an Aegis', p: 'WSA\'s space telescope leaves Kerbin, folded away inside the fairing on top of an Aegis.', aim: ['Launcher', 'Fairing'], az: 0.5 },
            { h: 'The side boosters let go', p: 'The core flies on alone.', v: { sides: 1 }, aim: ['Core', 'Stage2', 'Stage3', 'Fairing'], az: 0.75 },
            { h: 'The booster stages away', p: 'Its job is done. The upper stages carry the telescope onwards.', v: { sep: 1, b2: 1 }, aim: ['Core', 'Stage2', 'Stage3', 'Fairing'], az: 1.0 },
            { h: 'How an Aegis comes home', p: 'The booster\'s engines light again for touchdown. WSA\'s records don\'t say whether this particular one landed.', v: { away: 1, b2: 0, lift: 1, bc: 1, pad: 1 }, aim: ['Core'], az: 1.5, el: 0.22, zoom: 1.25 },
            { h: 'Six legs out', p: 'The legs unfold and the engines shut down.', v: { lift: 0, bc: 0, legs: 1 }, aim: ['Core'], az: 2.0, el: 0.2, zoom: 0.9 },
            { h: 'Upstairs, one more drop', p: 'The second stage falls away and the last one finishes the climb.', v: { away: 0, drop2: 1, b3: 1 }, aim: ['Stage3', 'Fairing'], az: 2.4 },
            { h: 'The fairing opens', p: 'The telescope sees space for the first time, still folded.', v: { fair: 1, b3: 0 }, aim: ['Payload'], az: 2.8 },
            { h: 'Unfold', p: 'Panels, dishes and doors open. Today Astra-1 orbits about 561 × 562 km above Kerbin.', v: { deploy: 1, tug: 1 }, aim: ['Payload'], az: 3.4, zoom: 1.05 },
        ],
    },
};
// Development stories: one model holds every version (merge_dev.mjs), and parts new since the version before glow.
// v: which version a caption shows; only: which of its new parts to light (all of them if not said).
const DEVELOPMENT = {
    'aegis-dev': {
        url: 'models/aegis-dev.glb.gz', az: 1.2, el: 0.12,
        credit: "Made from WSA's craft files with Kerbal Space Program parts (Squad and Take-Two Interactive), ReStock and ReStock+, Station Parts Expansion Redux, Hullcam VDS, Airplane Plus, FreeIva, kOS and the Kerbal Reusability Expansion by EmbersArc. Unofficial fan content.",
        beats: [
            { v: 'v1.0', az: 1.2, h: 'Aegis 1.0', p: 'Where this test series starts: a core with a booster on each side, and four landing legs. Scroll to see what each version added.' },
            { v: 'v1.2', az: 1.35, h: 'New legs', tag: '1.2', p: 'The four legs are swapped for a different set and booster cameras go on. Before this, 1.1 only added two fuel lines, which the model does not draw.' },
            { v: 'v1.3', az: 1.55, h: 'Six legs', tag: '1.3', p: 'Six aero landing legs take their place.' },
            { v: 'v1.4', az: 1.75, h: 'Twelve small thrusters', tag: '1.4', p: 'Twelve vernier engines join the booster.' },
            { v: 'v1.5', az: 1.95, h: 'Instruments aboard', tag: '1.5', p: 'A thermometer, an accelerometer and a gravimeter.' },
            { v: 'v1.6', az: 2.1, h: 'Flaps that turn', tag: '1.6', p: 'The fixed winglets give way to canards and flaps on rotation servos, and the landing legs go from six to four.' },
            { v: 'v1.7', az: 2.25, h: 'Hinges for the catch', tag: '1.7', p: 'Four hinges for the future booster catch, with new docking ports, panels and lights. A catch has not been demonstrated yet.' },
            { v: 'v1.8', az: 1.0, h: 'Legs on the side boosters', tag: '1.8', p: 'Small legs are going onto the side boosters, to test landing them. Mk1.8 is still under development, so they are only partly fitted. It is expected to be the last version before 2.0.' },
            { v: 'v1.8', az: 1.3, h: 'Aegis 2.0', tag: 'Concept', p: 'Aegis 2.0 has not been started, so there is nothing to show yet. This is Mk1.8.', only: /^$/ },
        ],
    },
    'skyhook-dev': {
        url: 'models/skyhook-dev.glb.gz', az: 0.7, el: 0.18,
        credit: "Made from WSA's craft files with Kerbal Space Program parts (Squad and Take-Two Interactive), ReStock and ReStock+ and Station Parts Expansion Redux. The booster in the last picture also uses Airplane Plus, FreeIva, kOS and the Kerbal Reusability Expansion by EmbersArc. Unofficial fan content.",
        beats: [
            { v: 'prototype', h: 'SkyHook Prototype', p: 'Built to test how a catch works: a booster hovering at catch height, and arms that close. It stands on wheels.' },
            { v: 'skyhook1', h: 'SkyHook-1, braced', tag: 'In development', p: 'Twelve tank sections, more trusses and 27 struts go on, and the wheels are gone.', only: /Rockomax|truss|strut/i },
            { v: 'skyhook1', h: 'A soft catch', tag: 'In development', p: 'The arm hinges are a new type. The arms are springy: they bend and let the caught booster slide slowly down toward the ground.', only: /hinge/ },
            { v: 'skyhook1', h: 'Then, a hard catch', tag: 'Concept', p: 'The final SkyHook-1 design catches the booster and holds it. A catch has not been demonstrated yet.', only: /^$/ },
            // played on its own clock (about six seconds) rather than by scrolling, so there is time to watch it
            { v: 'skyhook1', h: 'How a catch would go', tag: 'Concept', p: 'The booster glides in with a slight tilt and its engines pointing at SkyHook, levels out, and the arms close under its catch hinges so it hangs from them. This is an illustration of the idea. A catch has not been demonstrated yet.', only: /^$/, catch: true, az: -1.0, el: 0.45, frame: { mid: [0, 26, 22], size: [36, 56, 52], end: { mid: [0, 24, 10], size: [30, 42, 30] } } },
        ],
    },
};
const STATION = [
    ['Whole station', 'KGOSS-1', 'Five docked modules in Kerbin orbit, about 200 × 204 km, with 38 crew. Pick a module, or click one.'],
    ['Habitation', 'Habitation section', 'Living space for the station\'s crew.'],
    ['Core', 'Station core', 'The first piece up. The others dock to it.'],
    ['Haven', 'Seraph SPC-1 "Haven"', 'The crew rescue capsule. It stays docked, so there is always a way home.'],
    ['Centrifuge', 'Centrifuge', 'About 43 tonnes, turning at 35 degrees a second.'],
    ['Fuel', 'Fuel module', 'About 84 tonnes. A second matching tank is planned.'],
];

export function element(tag, className, parent, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
}
// Reading stops: a story behaves like pages. It holds still while the reader scrolls and, once they have pushed far
// enough, turns to the next caption by itself. Before the first caption and after the last, scrolling stays free.
// groups() lists the captions of each story on the page; returns a function that takes the listeners off again.
// ms: a fixed glide time, for lists of places; stories take longer so their animation can be watched.
export function snapStops(scroller, groups, { ms } = {}) {
    const page = scroller === window ? document.scrollingElement : scroller;
    const off = new AbortController(), on = (type, fn, passive = true) => scroller.addEventListener(type, fn, { passive, signal: off.signal });
    let timer = 0, raf = 0, rest = page.scrollTop, held = false, mine = false;       // mine: the reader moved the page, not a link
    let finger = null, pushed = 0, turned = false, seen = -1e9, landed = 0;          // the touch and wheel gestures in hand

    const asleep = () => reduced.matches || window.visualViewport?.scale > 1.01      // pinch-zoomed: panning is theirs
        || (scroller === window && document.body.classList.contains('dialog-open'));
    // a list or panel with its own scrolling keeps its own input
    const nested = e => {
        for (let n = e.target; n instanceof Element && n !== page && n !== document.body; n = n.parentElement)
            if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
        return false;
    };
    // where each caption sits in the middle of the screen
    function stories() {
        const top = scroller === window ? 0 : page.getBoundingClientRect().top + page.clientTop;
        return groups().map(beats => beats.map(e => {
            const r = e.getBoundingClientRect();
            return Math.min(Math.max(r.top - top + page.scrollTop + (r.height - page.clientHeight) / 2, 0), page.scrollHeight - page.clientHeight);
        })).filter(s => s.length);
    }
    // the page a push in this direction turns to, or null to let the page scroll normally
    function aim(dir, push = 0) {
        const y = page.scrollTop;
        for (const s of stories()) {
            const first = s[0], last = s[s.length - 1];
            if (y >= first - 2 && y <= last + 2) return (dir > 0 ? s.find(v => v > y + 2) : s.findLast(v => v < y - 2)) ?? null;
            const edge = dir > 0 ? first : last, gap = (edge - y) * dir;           // coming in: it takes over half way
            if (gap > 0 && gap - push < page.clientHeight / 2) return edge;
        }
        return null;
    }
    function glide(to) {
        cancelAnimationFrame(raf);
        const from = page.scrollTop, time = ms ?? 400 + 700 * Math.min(1, Math.abs(to - from) / page.clientHeight), start = performance.now();
        const step = now => {
            const k = clamp((now - start) / time), e = k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2;
            page.scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
            if (k < 1) raf = requestAnimationFrame(step); else { raf = 0; rest = page.scrollTop; landed = performance.now(); mine = false; }
        };
        raf = requestAnimationFrame(step);
    }
    // after a scrollbar drag or a coasting swipe from outside: never rest between two captions
    function settle() {
        if (held || raf) return;
        const y = page.scrollTop, dir = Math.sign(y - rest), wanted = mine;
        rest = y; mine = false;
        if (!wanted || !dir || asleep()) return;
        for (const s of stories()) {
            const first = s[0], last = s[s.length - 1], reach = page.clientHeight / 2;
            const inside = y > first + 2 && y < last - 2, arriving = dir > 0 ? y < first && first - y < reach : y > last && y - last < reach;
            const to = inside ? (dir > 0 ? s.find(v => v > y - 2) : s.findLast(v => v < y + 2)) : arriving ? (dir > 0 ? first : last) : null;
            if (to != null) return Math.abs(to - y) > 2 ? glide(to) : undefined;
        }
    }
    const later = () => { clearTimeout(timer); timer = setTimeout(settle, 140); };
    const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; rest = page.scrollTop; } };

    on('scroll', () => {
        // coasting into a story stops at its door instead of flying through several pages
        if (!raf && mine && !held && !asleep()) {
            const y = page.scrollTop;
            for (const s of stories()) {
                const first = s[0], last = s[s.length - 1];
                if (rest < first && y > first + 2) return glide(first);
                if (rest > last && y < last - 2) return glide(last);
            }
        }
        later();
    });
    on('wheel', e => {
        if (e.ctrlKey || !e.deltaY || asleep() || nested(e)) return;
        const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? page.clientHeight : 1), dir = Math.sign(dy);
        const quiet = e.timeStamp - seen > 180;
        seen = e.timeStamp;
        // one gesture, one page: a trackpad keeps sending after the fingers lift, ever more weakly
        if (quiet || (!raf && Math.abs(dy) >= 40 && e.timeStamp - landed > 400)) { pushed = 0; turned = false; }
        if (raf || turned) return e.preventDefault();
        const to = aim(dir, Math.abs(dy));
        if (to === null) { pushed = 0; mine = true; return; }
        e.preventDefault();
        pushed = Math.sign(pushed) === dir ? pushed + dy : dy;
        if (Math.abs(pushed) >= 40) { turned = true; glide(to); }              // one click of a mouse wheel is enough
    }, false);
    on('keydown', e => {
        if (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey || asleep()) return;
        if (e.target.closest?.('input, textarea, select, button, [contenteditable]') || nested(e)) return;
        if (raf) return e.preventDefault();
        const to = aim(e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 1, 40);
        if (to === null) { mine = true; return; }
        e.preventDefault(); glide(to);
    }, false);
    on('mousedown', e => { if (e.target === page || e.target === document.documentElement) { stop(); mine = true; } });   // the scrollbar
    on('touchstart', e => {
        held = true;
        const t = e.touches[0];
        finger = e.touches.length === 1 && !asleep() && !nested(e) ? { x: t.clientX, y: t.clientY, holds: null, done: false } : null;
    });
    on('touchmove', e => {
        if (!finger || e.touches.length > 1) { mine = true; return; }
        const dx = finger.x - e.touches[0].clientX, dy = finger.y - e.touches[0].clientY;
        if (finger.holds === null) {
            if (!dx && !dy) return;
            // decided on the first movement: after that the browser no longer lets a scroll be stopped
            finger.holds = !!raf || (Math.abs(dy) >= Math.abs(dx) && aim(Math.sign(dy)) !== null);
        }
        if (!finger.holds) { stop(); mine = true; return; }
        e.preventDefault();
        if (finger.done || raf || Math.abs(dy) < 50) return;
        const to = aim(Math.sign(dy));
        if (to !== null) { finger.done = true; glide(to); }
    }, false);
    for (const type of ['touchend', 'touchcancel']) on(type, e => { held = e.touches.length > 0; finger = null; later(); });
    return () => { off.abort(); clearTimeout(timer); cancelAnimationFrame(raf); };
}

function shell(host) {
    host.replaceChildren();
    host.classList.remove('st-failed');
    const stage = element('div', 'st-stage', host);
    const status = element('p', 'st-status', stage);
    status.setAttribute('role', 'status');
    return { stage, say: t => { status.textContent = t; }, fail: () => host.classList.add('st-failed') };
}
// wide stages put the words on the left, so the model sits right of centre; tall ones put the words underneath
export function offset(camera, { w, h }, lift = 0.16) {
    if (w > 700) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * lift, w, h);
}
// the model's credit. Under a story on a page; full screen it would cover the 3D, so there it folds away in a corner
function credit(host, stage, text) {
    if (!host.closest('dialog')) return element('p', 'st-credit', host, text);
    const box = element('details', 'st-info', stage);
    element('summary', '', box, 'Model credits');
    element('p', '', box, text);
}
function distance(camera, box, { w }) {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), wide = Math.max(box.x, box.z);
    return Math.max(box.y / 2 / t, wide / 2 / (t * camera.aspect * (w > 700 ? 0.6 : 0.9))) * (w > 700 ? 1.18 : 1.45) + wide / 2;
}

function flight(host, def) {
    const { stage, say, fail } = shell(host);
    const beats = element('div', 'st-beats', host);
    let state = { ...ZERO };
    const list = def.beats.map(b => {
        state = { ...state, ...b.v };
        const card = element('div', 'st-card', element('section', 'st-beat', beats));
        element('h3', '', card, b.h); element('p', '', card, b.p);
        return { ...b, v: state, az: b.az || 0, el: b.el ?? 0.1, zoom: b.zoom || 1 };
    });
    credit(host, stage, def.credit);
    let apply, cam, at = 0, shown = -1;
    const full = !!host.closest('dialog');                           // full screen there: fill more of it on wide screens

    // where the reader is, in captions: 2.5 is half way from the third to the fourth
    function target() {
        const s = stage.getBoundingClientRect(), mid = s.top + s.height / 2;
        const c = [...beats.children].map(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; });
        let i = 0;
        while (i < c.length - 1 && mid >= c[i + 1]) i++;
        const f = i === c.length - 1 ? 0 : clamp((mid - c[i]) / (c[i + 1] - c[i]));
        return reduced.matches ? Math.round(i + f) : i + f;       // the stops do the holding (snapStops)
    }

    function setup({ gltf, model, scene, camera }) {
        const node = n => model.getObjectByName(n);
        const rest = new Map();
        for (const n of [...SIDES, ...UPPER, 'Core']) { const o = node(n); if (o) rest.set(o, o.position.clone()); }
        const panels = node('Fairing').children.map(o => ({ o, at: o.position.clone(), out: new THREE.Vector3(o.position.x, 0, o.position.z).normalize() }));
        scene.updateMatrixWorld(true);
        const boxOf = names => names.reduce((b, n) => { const o = node(n); return o ? b.expandByObject(o) : b; }, new THREE.Box3());
        const sides = SIDES.map(n => { const o = node(n); const c = boxOf([n]).getCenter(new THREE.Vector3()).setY(0).normalize(); return { o, out: c }; });

        const mixer = new THREE.AnimationMixer(model);
        const clip = name => {
            const c = THREE.AnimationClip.findByName(gltf.animations, name);
            if (!c) return () => {};
            const a = mixer.clipAction(c); a.play(); a.paused = true;
            return f => { a.time = Math.min(clamp(f) * c.duration, c.duration - 5e-4); };
        };
        const legs = clip('LegsDeploy'), flaps = clip('FlapsFlip'), deploy = clip('PayloadDeploy');

        // engines: hung under the lowest point of the stage that carries them, and carried with it
        const fire = {};
        const lit = (name, r, len) => {
            const o = node(name), b = boxOf([name]), m = plume(r, len);
            m.position.copy(o.worldToLocal(new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y + 0.4, (b.min.z + b.max.z) / 2)));
            return [o, m];
        };
        const engines = { b2: lit('Stage2', 1.5, 13), b3: lit('Stage3', 1.4, 11), bc: lit('Core', 2.2, 11) };

        legs(1); mixer.update(0); scene.updateMatrixWorld(true);
        const coreBox = boxOf(['Core']);                              // legs out: the pad goes under the feet
        legs(0); mixer.update(0);
        const pad = new THREE.Group();
        const disc = new THREE.Mesh(new THREE.CircleGeometry(11, 48), new THREE.MeshStandardMaterial({ color: 0x2a3142, roughness: 0.9, transparent: true }));
        const ring = new THREE.Mesh(new THREE.RingGeometry(7.6, 8.2, 64), new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true }));
        ring.position.z = 0.02; pad.add(disc, ring); pad.rotation.x = -Math.PI / 2; pad.position.y = coreBox.min.y - 0.1; scene.add(pad);

        apply = v => {
            for (const { o, out } of sides) {
                o.position.copy(rest.get(o)).addScaledVector(out, v.sides * 15); o.position.y -= v.sides * v.sides * 34;
                o.visible = v.sides < 0.999;
            }
            for (const n of UPPER) {
                const o = node(n); if (!o) continue;
                o.position.copy(rest.get(o)); o.position.y += v.sep * 24;
                o.visible = v.away < 0.5;
            }
            const s2 = node('Stage2'); s2.position.y -= v.drop2 * 40; s2.visible = s2.visible && v.drop2 < 0.999;
            for (const p of panels) {
                p.o.position.copy(p.at).addScaledVector(p.out, v.fair * 14); p.o.position.y -= v.fair * v.fair * 16;
                p.o.visible = v.fair < 0.999;
            }
            const payload = node('Payload');
            payload.position.y += v.tug * 9; payload.visible = payload.visible && v.fair > 0.02;      // tucked inside until the fairing opens
            const core = node('Core'); core.position.copy(rest.get(core)); core.position.y += v.lift * 13;
            for (const [k, m] of Object.entries(fire)) { m.visible = v[k] > 0.02; m.scale.y = Math.max(0.01, v[k]); }
            disc.material.opacity = ring.material.opacity = v.pad; pad.visible = v.pad > 0.01;
            legs(v.legs); flaps(v.flaps); deploy(v.deploy); mixer.update(0);
        };
        // each caption's framing, measured with everything posed as that caption has it
        for (const b of list) {
            apply(b.v); scene.updateMatrixWorld(true);
            const box = boxOf(b.aim);
            b.center = box.getCenter(new THREE.Vector3()); b.size = box.getSize(new THREE.Vector3());
        }
        for (const [k, [o, m]] of Object.entries(engines)) { o.add(m); fire[k] = m; }
        apply(list[0].v);
        cam = camera;
        at = target(); shown = -1;
    }

    const center = new THREE.Vector3(), size = new THREE.Vector3();
    function frame(dt) {
        const want = target();
        at = reduced.matches || Math.abs(want - at) < 0.002 ? want : at + (want - at) * Math.min(1, dt * 7);
        if (at !== shown) {
            shown = at;
            const i = Math.min(list.length - 2, Math.floor(at)), f = at - i, a = list[i], b = list[i + 1];
            const v = {};
            for (const k in ZERO) v[k] = lerp(a.v[k], b.v[k], f);
            apply(v);
        }
        const i = Math.min(list.length - 2, Math.floor(at)), f = at - i, a = list[i], b = list[i + 1];
        center.lerpVectors(a.center, b.center, f); size.lerpVectors(a.size, b.size, f);
        const s = three.size(), d = distance(cam, size, s) * lerp(a.zoom, b.zoom, f) * (full && s.w > 700 ? 0.96 : 1), az = lerp(a.az, b.az, f), el = lerp(a.el, b.el, f);
        cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(center);
        cam.lookAt(center); offset(cam, s, full ? 0.09 : undefined);
        return at !== want;
    }

    const three = createStage(stage, { url: def.url, setup, frame, say, fail });
    const moved = () => { if (host.closest('dialog') || !document.body.classList.contains('dialog-open')) three.kick(); };
    document.addEventListener('scroll', moved, { capture: true, passive: true });      // capture: a pop-up scrolls itself
    addEventListener('resize', moved);
    const unsnap = snapStops(host.closest('dialog') || window, () => host.classList.contains('st-failed') ? [] : [[...beats.children]]);
    return () => { unsnap(); document.removeEventListener('scroll', moved, { capture: true }); removeEventListener('resize', moved); three.dispose(); };
}

// A picture of how a catch might go, not a record of one: no catch has been flown. The Aegis Mk1.7 booster glides in from
// the open side of SkyHook-1's arms, engines first and tilted slightly towards the tower, levels out with its catch hinges
// just above the arms, the arms close beneath the hinges, and the booster settles onto them. Numbers are metres in the
// model's own frame (tower at x = 0, arms' tops at y = 33.25). Measured: with the booster's middle at y = 25.2 its hinge
// plates are at y = 34.52, so `at` (where it hangs) is 1.27 lower; `settle` is the last drop onto the arms.
const CATCH = { seconds: 6, pivotX: 2.8, pivotZ: 2.65, shut: 40.2, at: [0, 23.93, 10], settle: 1.3, tilt: 0.2, from: [0, 32, 40] };
function catchRig(craft, scene) {
    const side = { left: [], right: [] };
    craft.updateWorldMatrix(true, true);
    const at = new THREE.Vector3(), box = new THREE.Box3();
    for (const part of craft.children) {
        const name = part.userData.name || part.name, kind = name.split('|')[0].replace(/_\d+$/, '');
        if (!name.includes('|') || (kind !== 'restock-truss-3' && kind !== 'strutConnector')) continue;
        box.setFromObject(part); box.getCenter(at);
        if (box.min.y > 30.4 && at.z > 3 && Math.abs(at.x) > 2.7) side[at.x < 0 ? 'left' : 'right'].push(part);
    }
    const arms = Object.entries(side).map(([which, parts]) => {
        const sign = which === 'left' ? -1 : 1, pivot = new THREE.Group();
        craft.add(pivot); pivot.position.copy(craft.worldToLocal(new THREE.Vector3(sign * CATCH.pivotX, 0, CATCH.pivotZ)));
        craft.updateWorldMatrix(true, true);
        for (const p of parts) pivot.attach(p);
        return { pivot, sign };
    });
    const holder = new THREE.Group(), rig = { t: 1, index: -1, ready: false, parts: arms[0].pivot.children.length + arms[1].pivot.children.length };
    holder.visible = false; scene.add(holder);

    let hinges = () => {}, flaps = () => {}, mixer, fire;
    loadGlb('models/aegis-mk17.glb.gz').then(gltf => {
        const model = gltf.scene;
        for (const n of SIDES) model.getObjectByName(n)?.removeFromParent();
        model.traverse(o => {
            if (!o.isMesh) return;
            for (const m of [].concat(o.material)) { m.metalness = Math.min(m.metalness, 0.25); m.roughness = Math.max(m.roughness, 0.45); }
        });
        mixer = new THREE.AnimationMixer(model);
        const clip = name => {
            const c = THREE.AnimationClip.findByName(gltf.animations, name), a = mixer.clipAction(c);
            a.play(); a.paused = true;
            return f => { a.time = Math.min(clamp(f) * c.duration, c.duration - 5e-4); };
        };
        hinges = clip('HingesOut'); flaps = clip('FlapsFlip');
        flaps(1); model.position.y = -12;                         // turns about its middle
        fire = plume(2.2, 11); fire.position.set(0, 0.4, 0); model.add(fire);
        holder.add(model); rig.ready = true; rig.set(rig.t);
    }).catch(() => {});

    // t runs 0..1: glide in and level out (0-0.58), the arms close under the hinges (0.5-0.8), engines off and the booster
    // settles onto the arms (0.8-0.92), then it hangs there
    const ramp = (t, a, b) => clamp((t - a) / (b - a));
    rig.set = t => {
        rig.t = t;
        const glide = Math.sin(ramp(t, 0, 0.58) * Math.PI / 2), shut = smooth(ramp(t, 0.5, 0.8)), drop = ramp(t, 0.8, 0.92), [x, y, z] = CATCH.at;
        holder.position.set(x, lerp(CATCH.from[1], y + CATCH.settle, glide) - CATCH.settle * drop * drop, lerp(CATCH.from[2], z, glide));
        holder.rotation.x = CATCH.tilt * (1 - smooth(ramp(t, 0.05, 0.58)));
        for (const a of arms) a.pivot.rotation.y = -a.sign * THREE.MathUtils.degToRad(CATCH.shut) * shut;
        if (!rig.ready) return;
        hinges(smooth(ramp(t, 0.02, 0.35)));
        mixer.update(0);
        const burn = t < 0.8 ? 1 : 0;
        fire.visible = burn > 0; fire.scale.y = burn * (0.75 + 0.25 * Math.sin(t * 90));
    };
    rig.show = on => {
        holder.visible = on && rig.ready;
        if (!on) for (const a of arms) a.pivot.rotation.y = 0;
    };
    return rig;
}

function development(host, def) {
    const { stage, say, fail } = shell(host);
    const beats = element('div', 'st-beats', host);
    let replay = null;
    for (const b of def.beats) {
        const card = element('div', 'st-card', element('section', 'st-beat', beats));
        if (b.tag) element('span', 'st-tag', card, b.tag);
        element('h3', '', card, b.h); element('p', '', card, b.p);
        if (b.catch) { replay = element('button', 'st-replay', card, 'Replay'); replay.type = 'button'; }
    }
    credit(host, stage, def.credit);
    let cam, versions, views, rig, at = 0, shown = -1;
    const full = !!host.closest('dialog');

    function target() {
        const s = stage.getBoundingClientRect(), mid = s.top + s.height / 2;
        const c = [...beats.children].map(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; });
        let i = 0;
        while (i < c.length - 1 && mid >= c[i + 1]) i++;
        const t = i + (i === c.length - 1 ? 0 : clamp((mid - c[i]) / (c[i + 1] - c[i])));
        return reduced.matches ? Math.round(t) : t;
    }

    function setup({ model, scene, camera }) {
        cam = camera; versions = {};
        model.traverse(o => { if (o.userData.version) versions[o.userData.version] = o; });
        const looks = new Map();                        // one dimmed and one glowing copy of each material
        const look = m => {
            if (!looks.has(m)) {
                const dim = m.clone(), glow = m.clone();
                dim.color.multiplyScalar(0.32); dim.envMapIntensity = 0.25;
                glow.emissive.set(0xff9a1f); glow.emissiveIntensity = 0.6;
                looks.set(m, { plain: m, dim, glow });
            }
            return looks.get(m);
        };
        const parts = {};
        for (const [name, root] of Object.entries(versions)) {
            parts[name] = [];
            root.traverse(o => { if (o.name.includes('|') || o.userData.name?.includes('|')) parts[name].push(o); });
        }
        scene.updateMatrixWorld(true);
        const last = def.beats.findIndex(b => b.catch);
        if (last >= 0) { rig = catchRig(versions[def.beats[last].v].children[0], scene); rig.index = last; rig.set(reduced.matches ? 1 : 0); }
        const centre = new THREE.Box3().setFromObject(versions[def.beats[0].v]).getCenter(new THREE.Vector3());
        views = def.beats.map((b, i) => {
            const whole = new THREE.Box3(), news = new THREE.Box3(), moving = [], skins = [];
            whole.setFromObject(versions[b.v]);
            for (const part of parts[b.v]) {
                const kind = (part.userData.name || part.name).split('|')[0];
                const fresh = !!part.userData.new && (!b.only || b.only.test(kind));
                part.traverse(o => { if (o.isMesh) skins.push([o, o.userData.look ||= look(o.material), fresh]); });
                if (!fresh) continue;
                news.expandByObject(part);
                // new parts arrive from outside: straight out from the middle of the craft
                const p = part.getWorldPosition(new THREE.Vector3()), out = new THREE.Vector3(p.x - centre.x, 0, p.z - centre.z);
                if (out.lengthSq() < 0.5) out.set(0, p.y > centre.y ? 1 : -1, 0);
                out.normalize();
                const local = part.parent.worldToLocal(p.clone().add(out)).sub(part.parent.worldToLocal(p.clone()));
                moving.push({ part, rest: part.position.clone(), local });
            }
            // close in on what is new, but keep enough of the craft around it to see where it went
            const size = whole.getSize(new THREE.Vector3()), mid = whole.getCenter(new THREE.Vector3());
            if (!news.isEmpty()) {
                const n = news.getSize(new THREE.Vector3()), c = news.getCenter(new THREE.Vector3());
                mid.lerp(c, 0.4);
                size.set(Math.max(n.x, size.x * 0.85), Math.max(n.y * 1.25, size.y * 0.85), Math.max(n.z, size.z * 0.85));
            }
            let end = null;
            if (b.frame) { mid.fromArray(b.frame.mid); size.fromArray(b.frame.size); end = b.frame.end && { mid: new THREE.Vector3().fromArray(b.frame.end.mid), size: new THREE.Vector3().fromArray(b.frame.end.size) }; }
            return { v: b.v, mid, size, end, moving, skins, lit: !news.isEmpty(), az: b.az ?? def.az + i * 0.32, el: b.el ?? def.el };      // Aegis: never end-on, where the three boosters hide each other
        });
        at = target(); shown = -1;
    }

    // the version of the nearest caption; its new parts fly in during the second half of the turn towards it
    function pose(t) {
        const i = Math.round(t), view = views[i], out = Math.min(1, Math.abs(t - i) * 2);
        for (const [name, root] of Object.entries(versions)) root.visible = name === view.v;
        for (const other of views) for (const m of other.moving) m.part.position.copy(m.rest);      // two captions can share a version
        for (const [mesh, skin, fresh] of view.skins) mesh.material = fresh ? skin.glow : view.lit ? skin.dim : skin.plain;
        for (const m of view.moving) m.part.position.copy(m.rest).addScaledVector(m.local, out * out * 9);
    }

    const center = new THREE.Vector3(), size = new THREE.Vector3();
    let playing = false;
    function frame(dt) {
        const want = target();
        at = reduced.matches || Math.abs(want - at) < 0.002 ? want : at + (want - at) * Math.min(1, dt * 7);
        if (at !== shown) { shown = at; pose(at); }
        if (rig) {
            const on = Math.abs(at - rig.index) < 0.3;
            rig.show(on);
            if (!on) rig.set(reduced.matches ? 1 : 0);                        // ready to play again from the start
            else if (rig.t < 1 || reduced.matches) rig.set(reduced.matches ? 1 : Math.min(1, rig.t + dt / CATCH.seconds));
            playing = on && rig.t < 1;
        }
        const i = Math.min(views.length - 2, Math.floor(at)), f = at - i, a = views[i], b = views[i + 1];
        center.lerpVectors(a.mid, b.mid, f); size.lerpVectors(a.size, b.size, f);
        const end = rig && views[rig.index].end;
        if (end) {                                                          // close in as the booster arrives
            const k = clamp(1 - Math.abs(at - rig.index) * 3) * smooth((rig.t - 0.3) / 0.5);
            center.lerp(end.mid, k); size.lerp(end.size, k);
        }
        const s = three.size(), d = distance(cam, size, s) * (full && s.w > 700 ? 0.96 : 1.02), az = lerp(a.az, b.az, f), el = lerp(a.el, b.el, f);
        cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(center);
        cam.lookAt(center); offset(cam, s, full ? 0.09 : undefined);
        return at !== want || playing;
    }

    const three = createStage(stage, { url: def.url, setup, frame, say, fail });
    replay?.addEventListener('click', () => { if (rig) { rig.set(0); three.kick(); } });
    const moved = () => { if (host.closest('dialog') || !document.body.classList.contains('dialog-open')) three.kick(); };
    document.addEventListener('scroll', moved, { capture: true, passive: true });
    addEventListener('resize', moved);
    const unsnap = snapStops(host.closest('dialog') || window, () => host.classList.contains('st-failed') ? [] : [[...beats.children]]);
    return () => { unsnap(); document.removeEventListener('scroll', moved, { capture: true }); removeEventListener('resize', moved); three.dispose(); };
}

// The station model taken apart into its modules: framing, lighting one of them, and the centrifuge's turn.
export function stationRig({ gltf, model, scene }) {
    const groups = [0, 1, 2, 3, 4].map(i => model.getObjectByName('Module' + i));
    // modules share materials; each gets its own copy so one can be lit while the rest are dimmed
    const skins = groups.map(g => {
        const own = new Map();
        g.traverse(o => {
            if (!o.isMesh) return;
            if (!own.has(o.material)) own.set(o.material, o.material.clone());
            o.material = own.get(o.material);
        });
        return [...own.values()];
    });
    scene.updateMatrixWorld(true);
    const boxes = [model, ...groups].map(o => new THREE.Box3().setFromObject(o));
    const mixer = new THREE.AnimationMixer(model);
    const spin = THREE.AnimationClip.findByName(gltf.animations, 'Spin');
    const spinning = !!spin && !reduced.matches;
    if (spinning) mixer.clipAction(spin).play();
    return {
        groups, boxes, spinning, turn: dt => { if (spinning) mixer.update(dt); },
        light(i) { skins.forEach((list, k) => list.forEach(m => { m.color.setScalar(i && k !== i - 1 ? 0.14 : 1); m.envMapIntensity = i && k !== i - 1 ? 0.12 : 1; })); },
        // where the camera goes for chip i (0 = all of it): a module is seen from the side it sticks out on
        view(i, camera, size) {
            const at = boxes[i].getCenter(new THREE.Vector3()), out = at.clone().sub(boxes[0].getCenter(new THREE.Vector3()));
            return { at, dist: distance(camera, boxes[i].getSize(new THREE.Vector3()), size) * (i ? 1.5 : 1.05), az: i ? Math.atan2(out.x * 0.8 + 6, out.z * 0.8 + 16) : 0.3, el: 0.3 };
        },
    };
}

/** Which module a click at (x, y) of the canvas rectangle r lands on, as a chip number; 0 for empty space. */
export function moduleAt(rig, camera, r, x, y) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), camera);
    let o = ray.intersectObjects(rig.groups, true)[0]?.object;
    while (o && !rig.groups.includes(o)) o = o.parent;
    return o ? rig.groups.indexOf(o) + 1 : 0;
}

/** The card and the module buttons of the explorer, inside `parent`. */
export function moduleControls(parent, onPick) {
    const card = element('div', 'st-card', parent);
    card.setAttribute('aria-live', 'polite');
    const title = element('h3', '', card), text = element('p', '', card);
    const chips = element('div', 'st-chips', parent);
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Choose a module');
    const show = i => {
        [...chips.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
        title.textContent = STATION[i][1]; text.textContent = STATION[i][2];
    };
    STATION.forEach(([label], i) => { const b = element('button', '', chips, label); b.type = 'button'; b.addEventListener('click', () => { show(i); onPick(i); }); });
    show(0);
    return show;
}

function station(host) {
    const { stage, say, fail } = shell(host);
    host.classList.add('st-explore');
    let chosen = 0, cam, rig, goal, now, drag = null, spun = 0;
    const full = !!host.closest('dialog');
    const show = moduleControls(stage, i => { chosen = i; spun = 0; aim(); });
    function aim(jump) {
        if (!rig) return;
        rig.light(chosen);
        goal = rig.view(chosen, cam, three.size());
        if (jump) now = { ...goal, at: goal.at.clone() };
        three.kick();
    }
    function setup(ctx) {
        cam = ctx.camera; rig = stationRig(ctx);
        stage.addEventListener('pointerdown', e => { if (e.target.tagName === 'CANVAS') drag = { x: e.clientX, y: e.clientY, spun, moved: false }; });
        stage.addEventListener('pointermove', e => {
            if (!drag) return;
            if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
            if (drag.moved) { spun = drag.spun - (e.clientX - drag.x) * 0.008; three.kick(); }
        });
        stage.addEventListener('pointercancel', () => { drag = null; });
        stage.addEventListener('pointerup', e => {
            const was = drag; drag = null;
            if (!was || was.moved || Math.abs(e.clientY - was.y) > 5) return;
            chosen = moduleAt(rig, cam, e.target.getBoundingClientRect(), e.clientX, e.clientY);
            spun = 0; show(chosen); aim();
        });
        queueMicrotask(() => aim(true));                             // once the stage has its size
    }
    function frame(dt) {
        if (!now) return true;
        const k = reduced.matches ? 1 : Math.min(1, dt * 5), az = goal.az + spun;
        now.at.lerp(goal.at, k); now.dist = lerp(now.dist, goal.dist, k); now.az = lerp(now.az, az, k); now.el = lerp(now.el, goal.el, k);
        cam.position.set(Math.sin(now.az) * Math.cos(now.el), Math.sin(now.el), Math.cos(now.az) * Math.cos(now.el)).multiplyScalar(now.dist * (full ? (three.size().w > 700 ? 0.87 : 0.66) : 1)).add(now.at);
        cam.lookAt(now.at); offset(cam, three.size(), full ? 0 : undefined);
        rig.turn(dt);
        return rig.spinning || Math.abs(now.dist - goal.dist) > 0.05 || Math.abs(now.az - az) > 0.002 || now.at.distanceTo(goal.at) > 0.02;
    }
    const three = createStage(stage, { url: 'models/kgoss-1.glb.gz', setup, frame, say, fail, fps: 30 });
    credit(host, stage, "Made from WSA's save file with Kerbal Space Program parts (Squad and Take-Two Interactive), ReStock and ReStock+, Station Parts Expansion Redux, FreeIva and RasterPropMonitor. Unofficial fan content.");
    return () => three.dispose();
}

/** Builds the story named on the element (data-story) and returns a function that takes it down again. */
export function mount(host) {
    const name = host.dataset.story;
    return name === 'kgoss' ? station(host) : DEVELOPMENT[name] ? development(host, DEVELOPMENT[name]) : flight(host, FLIGHTS[name]);
}
for (const host of document.querySelectorAll('[data-story]')) if (!host.closest('dialog')) mount(host);
