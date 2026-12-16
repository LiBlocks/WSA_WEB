// One lazy, on-demand 3D stage: renderer, lights, stars and a model. Used by the scroll stories, the hangar pop-ups and
// the KGOSS page. It loads when the host is nearly on screen, draws only while something changes, and can be torn down.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGlb, modelSkeleton } from './load-glb.js';

export const clamp = v => Math.min(1, Math.max(0, v));
export const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function starfield() {
    const n = 1400, pos = new Float32Array(n * 3);
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
        const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
        pos.set([r * Math.cos(a) * 900, z * 900, r * Math.sin(a) * 900], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbcd0ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.75 }));
}

/**
 * host gets the canvas. setup(ctx) runs once the model is in; frame(dt) returns true while it still needs drawing.
 * say(text) shows loading and failure lines; fail() is called when there is no 3D to show.
 */
export function createStage(host, { url, setup, frame, say = () => {}, fail = () => {}, fps = 60 }) {
    const abort = new AbortController();
    let renderer, scene, camera, env, raf = 0, last = 0, onScreen = false, booted = false, ready = false, dead = false, size = { w: 1, h: 1 };
    const sk = modelSkeleton(host);                       // there from the start, so the stage is never an empty box while the model is on its way
    const failed = () => { sk.remove(); say('The 3D view is not available on this device.'); fail(); };

    async function boot() {
        if (booted || dead) return;
        booted = true;
        say('Loading the 3D model…');
        try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
        catch (e) { return failed(); }
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
        renderer.domElement.setAttribute('aria-hidden', 'true');
        host.prepend(renderer.domElement);
        scene = new THREE.Scene();
        const pm = new THREE.PMREMGenerator(renderer);
        env = pm.fromScene(new RoomEnvironment(), 0.04); scene.environment = env.texture; scene.environmentIntensity = 0.55; pm.dispose();
        const sun = new THREE.DirectionalLight(0xfff2e0, 2.0); sun.position.set(8, 10, 9); scene.add(sun);
        const rim = new THREE.DirectionalLight(0x7fb0ff, 1.5); rim.position.set(-10, 3, -9); scene.add(rim);
        scene.add(starfield());
        camera = new THREE.PerspectiveCamera(30, 1, 0.5, 3000);
        let gltf;
        try { gltf = await loadGlb(url, done => { sk.progress(done); say(`Loading the 3D model… ${Math.round(done * 100)}%`); }, abort.signal); }
        catch (e) { if (!dead) failed(); return; }
        if (dead) return;
        gltf.scene.traverse(o => {
            if (!o.isMesh) return;
            for (const m of [].concat(o.material)) { m.metalness = Math.min(m.metalness, 0.25); m.roughness = Math.max(m.roughness, 0.45); }
        });
        scene.add(gltf.scene);
        setup({ gltf, model: gltf.scene, scene, camera, renderer });
        ready = true; sk.remove(); say(''); resize();
    }
    function resize() {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h || !renderer) return;
        size = { w, h };
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        kick();
    }
    function loop(now) {
        raf = 0;
        if (dead || !onScreen || document.hidden) return;
        if (now - last < 1000 / fps - 3) { raf = requestAnimationFrame(loop); return; }      // shortcut: a plain frame cap, for stages that never stop
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        const more = frame(dt);
        renderer.render(scene, camera);
        if (more) raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf && ready && onScreen && !dead) { last = performance.now() - 16; raf = requestAnimationFrame(loop); } }

    const seen = new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting; kick(); });
    const near = new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) { near.disconnect(); boot(); } }, { rootMargin: '700px' });
    const ro = new ResizeObserver(resize);
    seen.observe(host); near.observe(host); ro.observe(host);
    document.addEventListener('visibilitychange', kick);

    return {
        kick, size: () => size, ready: () => ready,
        dispose() {
            dead = true; sk.remove(); abort.abort(); cancelAnimationFrame(raf);
            seen.disconnect(); near.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', kick);
            if (!renderer) return;
            scene?.traverse(o => {
                o.geometry?.dispose();
                for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
            });
            env?.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
        },
    };
}

/** An engine plume: a cone of light hanging under `at`, brightest at the nozzle. Set .visible and .scale.y to drive it. */
export function plume(radius, length) {
    const g = new THREE.ConeGeometry(radius, length, 28, 8, true);
    g.rotateX(Math.PI); g.translate(0, -length / 2, 0);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), hot = new THREE.Color(0xcfe4ff), far = new THREE.Color(0xff8a3c), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
        const t = clamp(-p.getY(i) / length);
        k.copy(hot).lerp(far, smooth(t * 1.6)).multiplyScalar(Math.pow(1 - t, 1.5));
        c.set([k.r, k.g, k.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false;
    return m;
}
