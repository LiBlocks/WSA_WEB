// Craft showcases (Aegis Mk1.7, Astra-1): lazy-loaded 3D viewers. Models are made from WSA's own craft files, see /models.
// Starts loading when the card is about a screen away (so the model is usually ready on arrival); renders only while visible and while something moves.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// One entry per showcase card (data-showcase="..."). A view poses the mechanisms (0..1 of their real clip), hides node groups and frames the camera.
const BOOSTERS = ['SideBoosterA', 'SideBoosterB'];
const CONFIGS = {
    aegis: {
        clips: { legs: 'LegsDeploy', hinges: 'HingesOut', flaps: 'FlapsFlip' },      // clip -> seconds the real mechanism takes; the pose is a 0..1 fraction of that
        groups: BOOSTERS,
        views: {
            full:   { hide: [],         legs: 0, hinges: 0, flaps: 0, play: null,     focus: 0.5,  zoom: 1.08 },
            landed: { hide: BOOSTERS, legs: 1, hinges: 0, flaps: 1, play: 'legs',   focus: 0.2,  zoom: 0.66 },
            catch:  { hide: BOOSTERS, legs: 0, hinges: 1, flaps: 1, play: 'hinges', focus: 0.82, zoom: 0.62 },
            flaps:  { hide: BOOSTERS, legs: 0, hinges: 0, flaps: 1, play: 'flaps',  focus: 0.5,  zoom: 0.95 },
        },
    },
    astra: {
        clips: { deploy: 'PayloadDeploy' },
        groups: ['Launcher', 'Fairing', 'Payload'],
        views: {
            full:     { hide: ['Payload'],              deploy: 0, play: null,     focus: 0.5,  zoom: 1.08 },     // the telescope is inside the fairing
            stowed:   { hide: ['Launcher', 'Fairing'],  deploy: 0, play: null,     focus: 0.915, zoom: 0.17 },
            deployed: { hide: ['Launcher', 'Fairing'],  deploy: 1, play: 'deploy', focus: 0.915, zoom: 0.26 },
        },
    },
};
document.querySelectorAll('[data-showcase]').forEach(root => setup(root, CONFIGS[root.dataset.showcase]));

function setup(root, cfg) {
    const stage = root.querySelector('.av-stage'), poster = root.querySelector('.av-poster'), status = root.querySelector('.av-status');
    const tabs = [...root.querySelectorAll('[data-view]')], notes = [...root.querySelectorAll('[data-view-note]')];
    const replay = root.querySelector('[data-av-replay]'), spin = root.querySelector('[data-av-spin]'), loadBtn = root.querySelector('[data-av-load]');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const url = root.dataset.model;
    const CLIPS = cfg.clips, VIEWS = cfg.views;
    let view = 'full', booted = false, renderer, scene, camera, controls, model, mixer, actions = {}, groups = {}, height = 1, running = false, visible = false, onScreen = false, tabShown = !document.hidden, raf = 0;
    const pose = Object.fromEntries(Object.keys(CLIPS).map(k => [k, 0])), goal = { ...pose };
    const fly = { t: 1, from: { y: 0, d: 1 }, to: { y: 0, d: 1 } };
    let idleSince = 0, interacting = false;

    const say = text => { status.textContent = text; };
    const showView = name => {
        view = name; const v = VIEWS[name];
        tabs.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.view === name)));
        notes.forEach(n => { n.hidden = n.dataset.viewNote !== name; });
        root.dataset.activeView = name;
        if (!root.classList.contains('av-live')) { poster.src = `${root.dataset.posters}/${name}.webp`; poster.alt = root.querySelector(`[data-view=${name}]`).textContent; }
        replay.hidden = !v.play;
        if (!booted || !model) return;
        for (const [n, g] of Object.entries(groups)) g.visible = !v.hide.includes(n);
        const snap = reduce.matches;
        // a mechanism that is set but not the one being replayed (Aegis: flaps already flipped at apogee) starts in that state; the others glide to their pose
        for (const k of Object.keys(CLIPS)) { goal[k] = v[k]; if (snap || (v[k] && k !== v.play)) pose[k] = v[k]; }
        if (v.play && !snap) pose[v.play] = 0;                                                       // the chosen one plays from the start
        const box = new THREE.Box3().setFromObject(model);
        fly.from = { y: controls.target.y, d: camera.position.distanceTo(controls.target) };
        fly.to = { y: box.min.y + height * v.focus, d: dist(height * v.zoom) }; fly.t = 0;
        kick();
    };
    const dist = h => (h / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.12;
    tabs.forEach(t => t.addEventListener('click', () => showView(t.dataset.view)));
    replay.addEventListener('click', () => { const v = VIEWS[view]; if (!v.play) return; pose[v.play] = reduce.matches ? v[v.play] : 0; goal[v.play] = v[v.play]; kick(); });
    spin.addEventListener('click', () => { const on = spin.getAttribute('aria-pressed') !== 'true'; spin.setAttribute('aria-pressed', String(on)); if (controls) controls.autoRotate = on; kick(); });
    if (reduce.matches) spin.setAttribute('aria-pressed', 'false');

    async function boot() {
        if (booted) return; booted = true; loadBtn.hidden = true;
        say(root.dataset.loadingText || 'Loading the 3D model…');
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        } catch (e) { return fail(); }
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
        renderer.domElement.setAttribute('aria-hidden', 'true');
        stage.appendChild(renderer.domElement);
        scene = new THREE.Scene();
        const pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
        const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(6, 14, 9); scene.add(key);
        const rim = new THREE.DirectionalLight(0x9ec5ff, 1.1); rim.position.set(-9, 6, -10); scene.add(rim);
        camera = new THREE.PerspectiveCamera(28, 1, 0.5, 400);
        controls = new OrbitControls(camera, renderer.domElement);
        Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, enablePan: false, minPolarAngle: 0.15, maxPolarAngle: Math.PI * 0.62, autoRotateSpeed: 1.1 });
        controls.autoRotate = !reduce.matches && spin.getAttribute('aria-pressed') !== 'false';
        controls.addEventListener('start', () => { interacting = true; controls.autoRotate = false; spin.setAttribute('aria-pressed', 'false'); kick(); });
        controls.addEventListener('end', () => { interacting = false; kick(); });
        controls.addEventListener('change', kick);
        renderer.domElement.style.touchAction = 'pan-y';                       // vertical swipes keep scrolling the page (OrbitControls sets 'none')
        new ResizeObserver(resize).observe(stage);
        const gltf = await fetchModel().catch(() => null);
        if (!gltf) return fail();
        model = gltf.scene; scene.add(model);
        const box = new THREE.Box3().setFromObject(model); height = box.max.y - box.min.y;
        groups = Object.fromEntries(cfg.groups.map(n => [n, model.getObjectByName(n)]).filter(([, g]) => g));
        mixer = new THREE.AnimationMixer(model);
        for (const [k, name] of Object.entries(CLIPS)) {
            const clip = gltf.animations.find(c => c.name === name); if (!clip) continue;
            const a = mixer.clipAction(clip); a.play(); a.paused = true; a.time = 0; actions[k] = a;
        }
        grade(model);
        camera.position.set(height * 0.55, height * 0.42, height * 0.95); controls.target.set(0, box.min.y + height * 0.5, 0);
        resize(); say('');
        poster.hidden = true; root.classList.add('av-live');
        showView(view); fly.t = 1; camera.position.setLength(dist(height) * 1.0 + 0); controls.update();
        applyFly(1); kick();
    }
    // The file is a gzipped, meshopt-compressed GLB (Cloudflare does not compress .glb itself). If a server already
    // decoded the gzip, the bytes start with "glTF" instead of 1f 8b and are parsed as they are.
    async function fetchModel() {
        const res = await fetch(url); if (!res.ok || !res.body) throw new Error('model ' + res.status);
        const total = +res.headers.get('content-length') || 0, reader = res.body.getReader(), parts = []; let got = 0;
        for (;;) {
            const { done, value } = await reader.read(); if (done) break;
            parts.push(value); got += value.length;
            if (total) say(`${root.dataset.loadingText || 'Loading the 3D model…'} ${Math.min(100, Math.round(got / total * 100))}%`);
        }
        let buf = await new Blob(parts).arrayBuffer();
        const head = new Uint8Array(buf, 0, 2);
        if (head[0] === 0x1f && head[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
        return new Promise((ok, no) => loader.parse(buf, '', ok, no));
    }
    function grade(m) {                       // colours: lift the game's dim textures a little and keep paint from looking like bare metal
        m.traverse(o => {
            if (!o.isMesh) return; o.frustumCulled = true;
            for (const mat of [].concat(o.material)) { mat.envMapIntensity = 0.55; mat.metalness = Math.min(mat.metalness, 0.25); mat.roughness = Math.max(mat.roughness, 0.45); }
        });
    }
    function fail() { say(root.dataset.failText || 'The 3D view is not available on this device. The pictures below show the same views.'); poster.hidden = false; root.classList.add('av-failed'); if (renderer) renderer.domElement.remove(); loadBtn.hidden = true; }      // stays booted: no retry loop
    function resize() {
        const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || !renderer) return;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); kick();
    }
    function applyFly(k) {
        const e = k * k * (3 - 2 * k), y = fly.from.y + (fly.to.y - fly.from.y) * e, d = fly.from.d + (fly.to.d - fly.from.d) * e;
        controls.target.y = y;
        const dir = camera.position.clone().sub(controls.target).normalize(); camera.position.copy(controls.target).addScaledVector(dir, d);
    }
    function frame(dt) {
        let moving = false;
        if (fly.t < 1) { fly.t = Math.min(1, fly.t + dt / (reduce.matches ? 0.01 : 0.9)); applyFly(fly.t); moving = true; }
        for (const k of Object.keys(CLIPS)) {
            const a = actions[k]; if (!a) continue;
            const dur = a.getClip().duration, step = dt / (dur * 1.0);
            if (pose[k] !== goal[k]) { pose[k] = pose[k] < goal[k] ? Math.min(goal[k], pose[k] + step) : Math.max(goal[k], pose[k] - step * 2); moving = true; }
            a.time = Math.min(pose[k] * dur, dur - 0.0005);
        }
        mixer.update(0);
        const live = controls.update(dt);
        return moving || controls.autoRotate || live || interacting;
    }
    let last = 0;
    function loop(now) {
        raf = 0; if (!visible || !renderer) { running = false; return; }
        const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
        const more = frame(dt);
        renderer.render(scene, camera);
        if (more) raf = requestAnimationFrame(loop); else running = false;
    }
    function kick() { if (!running && visible && renderer && model) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } }

    // the page keeps scrolling over the stage: a plain wheel is left alone, Ctrl + wheel zooms the model (same as the Mission Map)
    stage.addEventListener('wheel', e => { if (!e.ctrlKey) e.stopPropagation(); }, { capture: true, passive: true });
    const sync = () => { visible = onScreen && tabShown; if (visible) kick(); };
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }, { rootMargin: '200px' }).observe(root);
    // start the download early; only a browser that asked to save data gets the button instead
    new IntersectionObserver(([e], io) => {
        if (!e.isIntersecting || booted) return;
        if (navigator.connection && navigator.connection.saveData) loadBtn.hidden = false; else boot();
        io.disconnect();
    }, { rootMargin: '1500px' }).observe(root);
    document.addEventListener('visibilitychange', () => { tabShown = !document.hidden; sync(); });
    loadBtn.addEventListener('click', () => { onScreen = true; visible = tabShown; boot(); });
    showView('full');
    (window.__viewers = window.__viewers || {})[root.dataset.showcase] = { showView, state: () => ({ view, pose: { ...pose }, camera: camera && camera.position.toArray() }), scene: () => scene, look: (p, t) => { fly.t = 1; camera.position.set(...p); controls.target.set(...t); controls.update(); kick(); } };
}
