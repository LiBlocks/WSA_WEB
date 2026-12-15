// Shared bits for the rough mock-ups: a renderer, a model, and scroll progress. Draws only when asked.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGlb } from '../load-glb.js';
export { THREE };
export const clamp = v => Math.min(1, Math.max(0, v));
/** 0 → 1 as p goes from a to b, eased */
export const ramp = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

export async function setup(stage, url) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    stage.prepend(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.5, 2000);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.6;
    const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(6, 12, 9); scene.add(sun);
    const rim = new THREE.DirectionalLight(0x8fbaff, 1.1); rim.position.set(-9, 4, -10); scene.add(rim);
    const gltf = await loadGlb(url);
    scene.add(gltf.scene);
    const mixer = new THREE.AnimationMixer(gltf.scene);
    /** poses a clip at 0..1 */
    const clip = name => {
        const c = THREE.AnimationClip.findByName(gltf.animations, name), a = mixer.clipAction(c);
        a.play(); a.paused = true;
        return f => { a.time = Math.min(clamp(f) * c.duration, c.duration - 5e-4); };
    };
    const size = () => { renderer.setSize(stage.clientWidth, stage.clientHeight, false); camera.aspect = stage.clientWidth / stage.clientHeight; camera.updateProjectionMatrix(); };
    size();
    return { renderer, scene, camera, model: gltf.scene, mixer, clip, size, draw: () => { mixer.update(0); renderer.render(scene, camera); } };
}

/** Calls frame(p) with the story's scroll progress 0..1, once per scrolled frame */
export function scrollStory(story, stage, frame) {
    let queued = false;
    const run = () => {
        queued = false;
        const box = story.getBoundingClientRect(), p = clamp(-box.top / (box.height - innerHeight));
        stage.querySelector('.meter').style.width = `${p * 100}%`;
        stage.querySelectorAll('.cap').forEach(c => {
            const [a, b] = c.dataset.at.split(',').map(Number);
            c.style.opacity = Math.min(a <= 0 ? 1 : ramp(p, a - 0.03, a + 0.03), b >= 1 ? 1 : 1 - ramp(p, b - 0.03, b + 0.03));
        });
        frame(p);
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    run();
}
