// Concept C: "Flag planets". Achievements you can spin: tiny worlds with a flag for each landing WSA records there.
import { THREE, V, stage, stars, planet, model, flag, reduced } from './kit.js';

const section = document.getElementById('fp'), canvas = section.querySelector('canvas'), view = stage(canvas, { fov: 34 }), { scene, camera } = view;
scene.background = new THREE.Color(0x0a1130);       // a see-through canvas turns the atmosphere glow black
const data = window.WSA, mission = id => data.MISSIONS.find(m => m.id === id);
const WORLDS = {
    mun: [['fammok-1', 'First WSA Mun landing'], ['silver-bridge', 'Mined and refuelled'], ['silver-connect', 'First Mun docking, then landed']],
    minmus: [['fammok-2', 'First WSA Minmus landing'], ['minmus-firework', 'Eight fireworks']],
    duna: [['fammok-2', 'First WSA Duna landing'], ['dawn-1', 'A rover on Duna']],
    kerbin: [['aegis-tests', 'First target-pad landing']],
};
const R = 4, spin = new THREE.Group(); scene.add(spin); stars(scene, 500, 200);
let world = null, pins = [], turn = 0.4, tilt = 0.35, drag = null, rest = 0;
const card = section.querySelector('.fp-card');
function pick(i) {
    const [id, line] = pins[i].what, m = mission(id);
    card.querySelector('h3').textContent = line;
    card.querySelector('p').textContent = m?.summary || '';
    card.querySelector('a').href = `missions-archive.html#${id}`;
    card.querySelector('a').textContent = `${m?.name || id}: open the record`;
    const d = pins[i].dir;
    turn = -Math.atan2(d.x, d.z) - 0.45; tilt = Math.asin(d.y) - 0.95; rest = 6;      // up on the shoulder of the world, seen side on
    section.querySelectorAll('.fp-pins button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
}
function show(id) {
    spin.clear();
    world = planet(id, R, V(300, 220, 400)); spin.add(world.group);
    const list = section.querySelector('.fp-pins'); list.textContent = '';
    pins = WORLDS[id].map((what, i) => {
        const a = i / WORLDS[id].length * Math.PI * 2 + 0.3, dir = V(Math.sin(a) * 0.8, 0.45 + (i % 2) * 0.2, Math.cos(a) * 0.8).normalize();
        const pin = new THREE.Group(); pin.position.copy(dir).multiplyScalar(R * 0.99); pin.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
        pin.add(flag(1.7)); spin.add(pin);
        const b = document.createElement('button'); b.type = 'button'; b.textContent = what[1]; b.addEventListener('click', () => pick(i)); list.append(b);
        return { dir, what, pin };
    });
    // what stands beside the flags, where the site has a model of it
    const beside = id === 'duna' ? [1, 'mockups/lab/dawn.glb.gz', 1.1] : id === 'kerbin' ? [0, 'models/aegis-mk17.glb.gz', 2.2] : null;
    if (beside) model(beside[1], beside[2], { stand: true }).then(m => { if (!pins[beside[0]]) return; m.object.position.x = 0.9; pins[beside[0]].pin.add(m.object); });
    section.querySelectorAll('[data-world]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.world === id)));
    pick(0);
}
for (const b of section.querySelectorAll('[data-world]')) b.addEventListener('click', () => show(b.dataset.world));
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    turn += (e.clientX - drag[0]) * 0.008; tilt = Math.max(-0.9, Math.min(1, tilt + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; rest = 5;
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });
show('mun');
view.run((dt, time) => {
    rest -= dt;
    if (rest < 0 && !drag && !reduced.matches) turn += dt * 0.12;
    spin.rotation.x += (tilt - spin.rotation.x) * Math.min(1, dt * 5);
    spin.rotation.y += (turn - spin.rotation.y) * Math.min(1, dt * 5);
    world.uniforms.uClouds.value = time * 0.006;
    const dist = R * 4.6 / Math.min(1, camera.aspect * 1.05);
    camera.position.set(0, 1.2, dist); camera.lookAt(0, 0.3, 0);
});
