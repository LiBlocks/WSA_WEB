// Rough concept mock-ups only (not part of the site): a renderer that sleeps off screen, the site's own planets and models.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGlb } from '../../load-glb.js';
import { createWorld } from '../../home/universe/system.js';
import { SYSTEM } from '../../home/universe/bodies.js';

export { THREE };
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function stage(canvas, { fov = 40, alpha = false } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 3000);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45; pm.dispose();
    const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(30, 26, 34);
    scene.add(key, new THREE.HemisphereLight(0x9db8ff, 0x141826, 0.7));
    let frame = () => {}, raf = 0, on = true, last = 0, time = 0;
    function size() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    function tick(now) {
        raf = 0;
        if (!on || document.hidden) return;
        const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
        frame(dt, time); renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
    }
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }).observe(canvas);
    document.addEventListener('visibilitychange', go);
    return { renderer, scene, camera, run(fn) { frame = fn; size(); go(); } };
}

export function stars(scene, count = 1400, radius = 900) {
    const at = new Float32Array(count * 3), v = V(0, 0, 0);
    for (let i = 0; i < count; i++) { v.randomDirection().multiplyScalar(radius); v.toArray(at, i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd9ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.75 })));
}

export const planet = (id, radius, sun = V(600, 500, 700)) => createWorld(SYSTEM.find(b => b.id === id), { radius, sun });

/** A site model scaled so its largest side is `size`, centred, or with its feet at y = 0. */
export async function model(url, size, { stand = false, hide = [] } = {}) {
    const gltf = await loadGlb(url), root = gltf.scene;
    for (const n of hide) root.getObjectByName(n)?.removeFromParent();
    root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = Math.min(m.metalness, 0.25); m.roughness = Math.max(m.roughness, 0.45); } });
    const box = new THREE.Box3().setFromObject(root), s = box.getSize(V(0, 0, 0)), mid = box.getCenter(V(0, 0, 0));
    root.position.sub(mid);
    if (stand) root.position.y += s.y / 2;
    const object = new THREE.Group(); object.add(root); object.scale.setScalar(size / Math.max(s.x, s.y, s.z));
    return { object, root, gltf };
}

export function flag(height = 1, color = 0xff8a3c) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(height * 0.025, height * 0.025, height, 6), new THREE.MeshStandardMaterial({ color: 0xdfe6f5 }));
    pole.position.y = height / 2;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(height * 0.55, height * 0.34), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25 }));
    cloth.position.set(height * 0.29, height * 0.82, 0);
    g.add(pole, cloth);
    return g;
}
